// The instrument: modelled in code, no model files. One unit is roughly 5 cm.
import * as T from './vendor/three.js';

const W = 3.3, H = 2.06, SCREEN = { x: -.42, y: 0, w: 2.0, h: 1.28 };
const KNOBS = [[1.14, .5], [1.14, -.22]];

function roundedRect(target, x, y, w, h, r) {
  const [l, b, rr, t] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
  target.moveTo(l + r, b);
  target.lineTo(rr - r, b); target.quadraticCurveTo(rr, b, rr, b + r);
  target.lineTo(rr, t - r); target.quadraticCurveTo(rr, t, rr - r, t);
  target.lineTo(l + r, t); target.quadraticCurveTo(l, t, l, t - r);
  target.lineTo(l, b + r); target.quadraticCurveTo(l, b, l + r, b);
  return target;
}
const circle = (x, y, r) => new T.Path().absarc(x, y, r, 0, Math.PI * 2, true);
const extrude = (shape, depth, bevel) => new T.ExtrudeGeometry(shape, {
  depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 20,
});

// Seeded, so the board looks the same on every visit.
let seed = 9617;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

/** Traces, pads and vias for the circuit board. */
function boardTextures() {
  const make = () => Object.assign(document.createElement('canvas'), { width: 2048, height: 1280 });
  const [color, metal] = [make(), make()];
  const [c, m] = [color.getContext('2d'), metal.getContext('2d')];
  c.fillStyle = '#2b22c4'; c.fillRect(0, 0, 2048, 1280);
  m.fillStyle = 'rgb(0,120,0)'; m.fillRect(0, 0, 2048, 1280); // green is roughness, blue is metalness
  const both = (tone, shine, paint) => {
    for (const [ctx, style] of [[c, tone], [m, shine]]) { ctx.strokeStyle = ctx.fillStyle = style; paint(ctx); }
  };
  for (let i = 0; i < 46; i++) { // buses with 45° bends
    let x = 80 + random() * 1880, y = 80 + random() * 1100;
    const lanes = 1 + Math.floor(random() * 6), points = [[x, y]];
    let across = random() > .5;
    for (let k = 0; k < 4; k++) {
      const step = (random() - .5) * 760, bend = 26 + random() * 70;
      across ? x += step : y += step; points.push([x, y]);
      x += bend * Math.sign(random() - .5); y += bend * Math.sign(random() - .5); points.push([x, y]);
      across = !across;
    }
    for (let l = 0; l < lanes; l++) both('#4d45ec', 'rgb(0,90,40)', ctx => {
      ctx.lineWidth = 5; ctx.beginPath();
      points.forEach(([px, py]) => ctx.lineTo(px + l * 13, py + l * 13));
      ctx.stroke();
    });
    const [ex, ey] = points.at(-1);
    both('#f0b545', 'rgb(0,60,255)', ctx => { ctx.beginPath(); ctx.arc(ex, ey, 11, 0, 7); ctx.fill(); });
  }
  for (let i = 0; i < 170; i++) {
    const x = random() * 2048, y = random() * 1280;
    both('#f0b545', 'rgb(0,60,255)', ctx => { ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); });
  }
  both('#f0b545', 'rgb(0,60,255)', ctx => { for (let i = 0; i < 30; i++) ctx.fillRect(360 + i * 44, 1196, 26, 62); });
  c.fillStyle = '#e9e6ff'; c.font = '800 92px Gantari, sans-serif'; c.fillText('dar', 1130, 128);
  return [color, metal].map((canvas, i) => {
    const t = new T.CanvasTexture(canvas);
    if (i === 0) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    t.repeat.set(1 / (W - .16), 1 / (H - .16)); t.offset.set(.5, .5); // extrude UVs are in world units
    return t;
  });
}

function instances(parent, geometry, material, places) {
  const mesh = new T.InstancedMesh(geometry, material, places.length), o = new T.Object3D();
  places.forEach(([x, y, z, turn = 0, sx = 1, sy = 1], i) => {
    o.position.set(x, y, z); o.rotation.set(0, 0, turn); o.scale.set(sx, sy, 1); o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
}

export function createInstrument(screenCanvas) {
  const root = new T.Group();
  const layer = (z, travel) => { const g = new T.Group(); g.userData = { z, travel }; root.add(g); return g; };
  const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const clear = new T.MeshPhysicalMaterial({ color: '#a9a4f5', transparent: true, opacity: .15, roughness: .06, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 2.2, depthWrite: false });
  const tinted = clear.clone(); tinted.color.set('#6f66ee'); tinted.opacity = .24;
  const steel = new T.MeshStandardMaterial({ color: '#e4e6ee', metalness: 1, roughness: .22 });
  const gold = new T.MeshStandardMaterial({ color: '#f0b545', metalness: 1, roughness: .28 });
  const chip = new T.MeshPhysicalMaterial({ color: '#15122b', roughness: .5, clearcoat: .3 });
  const coral = new T.MeshPhysicalMaterial({ color: '#ff5437', roughness: .34, clearcoat: .7, clearcoatRoughness: .2 });
  const ivory = new T.MeshPhysicalMaterial({ color: '#f6f2ff', roughness: .36, clearcoat: .6, clearcoatRoughness: .2 });

  // Back shell: a tray, with the battery in it
  const back = layer(-.3, -1.25);
  const wall = roundedRect(new T.Shape(), 0, 0, W, H, .3);
  wall.holes.push(roundedRect(new T.Path(), 0, 0, W - .13, H - .13, .24));
  add(back, extrude(wall, .46, .018), tinted, 0, 0, .02);
  add(back, extrude(roundedRect(new T.Shape(), 0, 0, W, H, .3), .035, .018), tinted, 0, 0, -.04);
  const cell = layer(-.17, -.72);
  add(cell, new T.RoundedBoxGeometry(1.75, 1.15, .16, 5, .06), ivory, -.35, 0);
  add(cell, new T.BoxGeometry(.2, 1.152, .162), coral, -1.0, 0);

  const sticker = Object.assign(document.createElement('canvas'), { width: 768, height: 640 }), s = sticker.getContext('2d');
  s.fillStyle = '#f6f2ff'; s.fillRect(0, 0, 768, 640);
  s.fillStyle = '#2b22c4'; s.font = '800 430px Gantari, sans-serif'; s.letterSpacing = '-28px'; s.textAlign = 'center'; s.fillText('dar', 372, 460);
  const label = new T.CanvasTexture(sticker); label.colorSpace = T.SRGBColorSpace; label.anisotropy = 8;
  add(cell, new T.PlaneGeometry(1.2, 1.0), new T.MeshStandardMaterial({ map: label, roughness: .5 }), -.18, 0, -.0815).rotation.y = Math.PI;

  // Circuit board
  const board = layer(-.03, 0);
  const outline = roundedRect(new T.Shape(), 0, 0, W - .18, H - .18, .2);
  const corners = [[-1.42, .8], [1.42, .8], [-1.42, -.8], [1.42, -.8]];
  corners.forEach(([x, y]) => outline.holes.push(circle(x, y, .055)));
  const [map, shine] = boardTextures();
  add(board, extrude(outline, .05, 0), new T.MeshPhysicalMaterial({ map, metalnessMap: shine, roughnessMap: shine, metalness: 1, roughness: 1, clearcoat: .5, clearcoatRoughness: .25 }));
  const under = map.clone(), underShine = shine.clone(); // mirrored, so the back reads the right way round
  under.repeat.x = underShine.repeat.x = -map.repeat.x;
  add(board, extrude(outline, .004, 0), new T.MeshPhysicalMaterial({ map: under, metalnessMap: underShine, roughnessMap: underShine, metalness: 1, roughness: 1, clearcoat: .5 }), 0, 0, -.006);
  const top = .05;
  const chips = [[-.5, .12, .62, .62], [.35, .42, .36, .3], [.38, -.12, .42, .26], [-1.08, -.38, .3, .44], [-1.08, .42, .26, .26]];
  for (const [x, y, w, h] of chips) {
    add(board, new T.RoundedBoxGeometry(w, h, .07, 3, .012), chip, x, y, top + .045);
    add(board, new T.CylinderGeometry(.018, .018, .002, 20), ivory, x - w / 2 + .05, y + h / 2 - .05, top + .081).rotation.x = Math.PI / 2;
  }
  instances(board, new T.BoxGeometry(.05, .018, .022), steel, chips.flatMap(([x, y, w, h]) => {
    const legs = [];
    for (let v = -h / 2 + .045; v < h / 2 - .03; v += .045) legs.push([x - w / 2 - .02, y + v, top + .015], [x + w / 2 + .02, y + v, top + .015]);
    for (let u = -w / 2 + .045; u < w / 2 - .03; u += .045) legs.push([x + u, y - h / 2 - .02, top + .015, Math.PI / 2], [x + u, y + h / 2 + .02, top + .015, Math.PI / 2]);
    return legs;
  }));
  const free = (x, y) => Math.abs(x) < 1.42 && Math.abs(y) < .72 && chips.every(([cx, cy, w, h]) => Math.abs(x - cx) > w / 2 + .1 || Math.abs(y - cy) > h / 2 + .09);
  const small = [];
  while (small.length < 90) { // resistors and small capacitors sit on a grid, as they do on real boards
    const x = Math.round((random() - .5) * 28) / 10, y = Math.round((random() - .5) * 18) / 12.5;
    if (free(x, y) && !small.some(p => p[0] === x && p[1] === y)) small.push([x, y, top + .018, random() > .5 ? 0 : Math.PI / 2]);
  }
  instances(board, new T.BoxGeometry(.062, .034, .03), steel, small);
  instances(board, new T.BoxGeometry(.036, .036, .034), chip, small.filter((_, i) => i % 3));
  instances(board, new T.BoxGeometry(.036, .036, .034), new T.MeshStandardMaterial({ color: '#c99a6b', roughness: .6 }), small.filter((_, i) => i % 3 === 0));
  for (const [x, y] of [[.86, .74], [1.06, .74], [1.26, .74]]) {
    const can = add(board, new T.CylinderGeometry(.075, .075, .17, 36), steel, x, y, top + .085); can.rotation.x = Math.PI / 2;
    const band = add(board, new T.CylinderGeometry(.077, .077, .04, 36), coral, x, y, top + .03); band.rotation.x = Math.PI / 2;
  }
  add(board, new T.TorusGeometry(.1, .042, 16, 40), gold, .82, -.66, top + .045);
  add(board, new T.RoundedBoxGeometry(.3, .12, .09, 4, .045), steel, .34, -.6, top + .05);
  instances(board, new T.CylinderGeometry(.014, .014, .2, 10).rotateX(Math.PI / 2), gold, Array.from({ length: 10 }, (_, i) => [-.95 + i * .075, .78, top + .09]));

  // Probe sockets on the top edge
  for (const [x, mat] of [[-1.0, coral], [-.55, ivory]]) {
    add(board, new T.CylinderGeometry(.115, .115, .13, 6), steel, x, H / 2 + .02, .03);
    add(board, new T.CylinderGeometry(.085, .085, .34, 40), steel, x, H / 2 + .14, .03);
    add(board, new T.TorusGeometry(.086, .018, 12, 40), mat, x, H / 2 + .1, .03).rotation.x = Math.PI / 2;
    add(board, new T.CylinderGeometry(.05, .05, .345, 30), chip, x, H / 2 + .141, .03);
  }

  // Display module
  const display = layer(.13, .72);
  add(display, new T.RoundedBoxGeometry(SCREEN.w + .14, SCREEN.h + .14, .09, 4, .035), chip, SCREEN.x, SCREEN.y);
  const picture = new T.CanvasTexture(screenCanvas);
  picture.colorSpace = T.SRGBColorSpace; picture.anisotropy = 8;
  const panel = add(display, new T.PlaneGeometry(SCREEN.w, SCREEN.h), new T.MeshBasicMaterial({ map: picture, toneMapped: false }), SCREEN.x, SCREEN.y, .047);
  panel.castShadow = panel.receiveShadow = false;

  // Clear front shell
  const front = layer(.21, 1.35);
  const face = roundedRect(new T.Shape(), 0, 0, W, H, .3);
  face.holes.push(roundedRect(new T.Path(), SCREEN.x, SCREEN.y, SCREEN.w + .03, SCREEN.h + .03, .05));
  KNOBS.forEach(([x, y]) => face.holes.push(circle(x, y, .1)));
  add(front, extrude(face, .05, .022), clear);
  for (const [x, y] of corners) {
    add(front, new T.CylinderGeometry(.052, .052, .03, 30), steel, x, y, .075).rotation.x = Math.PI / 2;
    const slot = add(front, new T.BoxGeometry(.07, .013, .006), chip, x, y, .091); slot.rotation.z = x * 3 + y;
  }

  // Knobs and buttons
  const controls = layer(.29, 1.95);
  const knobs = KNOBS.map(([x, y], i) => {
    const knob = new T.Group(); knob.position.set(x, y, .06); controls.add(knob);
    const grip = new T.Shape();
    for (let k = 0; k <= 240; k++) { // knurled edge
      const a = k / 240 * Math.PI * 2, r = .245 + .008 * Math.cos(a * 36);
      grip[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    add(knob, extrude(grip, .16, .016), i ? ivory : coral);
    add(knob, new T.BoxGeometry(.022, .13, .012), i ? coral : ivory, 0, .15, .18);
    const stem = add(knob, new T.CylinderGeometry(.06, .06, .16, 24), steel, 0, 0, -.09); stem.rotation.x = Math.PI / 2;
    return knob;
  });
  [coral, ivory, ivory].forEach((mat, i) => add(controls, new T.RoundedBoxGeometry(.15, .1, .07, 4, .034), mat, .95 + i * .19, -.74, .03));

  const layers = root.children;
  return {
    root, picture, screen: SCREEN,
    /** apart: 0 closed, 1 fully exploded */
    pose(apart, frequency, amplitude) {
      for (const g of layers) g.position.z = g.userData.z + g.userData.travel * apart;
      knobs[0].rotation.z = 2.3 - frequency * 4.6;
      knobs[1].rotation.z = 2.3 - amplitude * 4.6;
    },
    screenZ: () => display.position.z + .047,
  };
}
