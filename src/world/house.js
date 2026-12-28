// A joglo-style house: tiled roof, plastered walls, carved wood and a lantern-lit veranda.
import * as THREE from '../../vendor/three.js';
import { SITES } from './land.js';
import { addGroup, addMesh, createRandom, paintTexture, roundedBox, scatter } from './build.js';
import { lampGlass, painted, surface } from './materials.js';

const wall = surface('plaster', '#d9c6a0');
const post = surface('wood', '#6b4027', 'y');
const beam = surface('wood', '#6b4027', 'x');
const dark = surface('wood', '#43281a', 'y');
const masonry = surface('masonry', '#9a8d80');
const paving = surface('plaster', '#a8998a');

const TILE = { width: 0.2, length: 0.33, pitch: 0.25 };
const TILE_COLORS = ['#a4492c', '#8f3d27', '#b55a37', '#7d3725', '#9c4f38'];
const LOWER_ROOF = { y: 2.42, eave: [4.05, 3.3], ridge: [2.05, 1.35], height: 1.05, sag: 1.25 };
const UPPER_ROOF = { y: 3.4, eave: [2.12, 1.42], ridge: [1.15, 0.1], height: 1.75, sag: 1.7 };

/** Half the length and depth of a roof side, `up` the slope from eave to ridge. */
function roofSpan({ eave, ridge, sag }, side, up) {
  const rise = 1 - (1 - up) ** sag;
  const halves = [0, 1].map((axis) => eave[axis] + (ridge[axis] - eave[axis]) * rise);
  return side % 2 ? { length: halves[1], depth: halves[0] } : { length: halves[0], depth: halves[1] };
}

/** A point on one of the four sides, `offset` metres from its middle; corners sweep upwards. */
function roofPoint(tier, side, offset, up) {
  const { length, depth } = roofSpan(tier, side, up);
  const lift = Math.min(1, Math.abs(offset) / length) ** 5 * (1 - up) ** 3 * 0.2;
  const point = new THREE.Vector3(offset, tier.y + up * tier.height + lift, depth);
  return point.applyAxisAngle(new THREE.Vector3(0, 1, 0), (side * Math.PI) / 2);
}

/** A curved clay tile, thick enough to throw a shadow on the next row. */
function createTile() {
  const arc = (thickness) =>
    Array.from({ length: 9 }, (_, i) => {
      const t = i / 8 - 0.5;
      return new THREE.Vector2(t * TILE.width, 0.055 * Math.cos(Math.PI * t) + thickness);
    });
  const profile = new THREE.Shape([...arc(0.018), ...arc(0).reverse()]);
  const tile = new THREE.ExtrudeGeometry(profile, { depth: TILE.length, bevelEnabled: false });
  return tile.rotateX(Math.PI / 2 - 0.07); // the lower end rests on the row below
}

/** Heights of the tile rows, evenly spaced along the curved slope. */
function tileRows(tier) {
  const rows = [];
  let travelled = TILE.pitch;
  for (let up = 0; up < 1; up += 0.004) {
    travelled += roofPoint(tier, 0, 0, up).distanceTo(roofPoint(tier, 0, 0, up + 0.004));
    if (travelled < TILE.pitch) continue;
    rows.push(up);
    travelled = 0;
  }
  return rows;
}

function layTiles(tier, random) {
  const tiles = [];
  for (const up of tileRows(tier)) {
    for (let side = 0; side < 4; side++) {
      const { length } = roofSpan(tier, side, up);
      const count = Math.floor(length / TILE.width);
      for (let column = -count; column <= count; column++) {
        const offset = column * TILE.width;
        const at = roofPoint(tier, side, offset, up);
        const across = roofPoint(tier, side, offset + 0.05, up)
          .sub(at)
          .normalize();
        const slope = roofPoint(tier, side, offset, up + 0.02)
          .sub(at)
          .normalize();
        const normal = across.clone().cross(slope).normalize();
        const matrix = new THREE.Matrix4().makeBasis(across, across.clone().cross(normal).negate(), normal);
        matrix.setPosition(at.addScaledVector(slope, TILE.length * 0.8).addScaledVector(normal, 0.015));
        tiles.push({ matrix, color: TILE_COLORS[Math.floor(random.next() * TILE_COLORS.length)] });
      }
    }
  }
  return tiles;
}

/** The boards under the tiles, and round caps along the hips. */
function addRoofFrame(house, tier) {
  const [columns, rows] = [48, 10];
  const boards = new THREE.PlaneGeometry(1, 1, columns, rows);
  const position = boards.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const around = Math.min(3.9999, (position.getX(i) + 0.5) * 4);
    const side = Math.floor(around);
    const up = position.getY(i) + 0.5;
    const { length } = roofSpan(tier, side, up);
    position.setXYZ(i, ...roofPoint(tier, side, (around - side - 0.5) * 2 * length, up).toArray());
  }
  boards.computeVertexNormals();
  const underside = dark.clone();
  underside.side = THREE.DoubleSide;
  addMesh(house, boards, underside);

  const cap = surface('clay', '#7d3725');
  for (let side = 0; side < 4; side++) {
    const hip = Array.from({ length: 14 }, (_, i) =>
      roofPoint(tier, side, roofSpan(tier, side, i / 13).length, i / 13),
    );
    for (const point of hip) point.y += 0.06;
    addMesh(house, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hip), 40, 0.085, 10), cap);
    addMesh(house, new THREE.SphereGeometry(0.1, 14, 10), cap, hip[0].toArray());
  }
}

function addRoof(house) {
  const random = createRandom(11);
  const tiles = [LOWER_ROOF, UPPER_ROOF].flatMap((tier) => {
    addRoofFrame(house, tier);
    return layTiles(tier, random);
  });
  scatter(house, createTile(), surface('clay', '#ffffff'), tiles);

  const ridge = [-1.45, -1.2, -0.5, 0, 0.5, 1.2, 1.45].map(
    (x) => new THREE.Vector3(x, 5.24 + Math.abs(x) ** 5 * 0.055, 0),
  );
  addMesh(
    house,
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ridge), 48, 0.12, 14),
    surface('clay', '#7d3725'),
  );
}

/** A turned post on a stone foot, with a carved capital. */
function addPillars(house) {
  const front = [-3.1, -1.25, 1.25, 3.1].map((x) => [x, 2.4]);
  const back = [-3.1, 3.1].map((x) => [x, -2.4]);
  const profile = [
    [0.13, 0],
    [0.13, 0.12],
    [0.1, 0.16],
    [0.115, 0.3],
    [0.1, 0.46],
    [0.088, 1],
    [0.082, 1.6],
    [0.1, 1.7],
    [0.088, 1.78],
    [0.13, 1.92],
    [0.15, 2],
  ].map(([radius, height]) => new THREE.Vector2(radius, height));
  const foot = [
    [0, 0],
    [0.22, 0],
    [0.22, 0.08],
    [0.15, 0.22],
    [0, 0.22],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  for (const [x, z] of [...front, ...back]) {
    addMesh(house, new THREE.LatheGeometry(foot, 24), masonry, [x, 0.3, z]);
    addMesh(house, new THREE.LatheGeometry(profile, 24), post, [x, 0.5, z]);
  }
  addMesh(house, roundedBox(6.5, 0.16, 0.14, 0.03), beam, [0, 2.52, 2.4]);
  addMesh(house, roundedBox(6.5, 0.16, 0.14, 0.03), beam, [0, 2.52, -2.4]);
}

/** Warm rooms seen through thin curtains. */
function createWindowGlass() {
  const picture = paintTexture(256, 256, (context, width, height) => {
    const glow = context.createRadialGradient(
      width / 2,
      height * 0.4,
      10,
      width / 2,
      height * 0.5,
      width * 0.75,
    );
    glow.addColorStop(0, '#ffe2a6');
    glow.addColorStop(1, '#b8692a');
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
    for (const side of [0, 1]) {
      for (let fold = 0; fold < 9; fold++) {
        const reach = fold * 9;
        context.fillStyle = fold % 2 ? 'rgb(120 62 24 / 0.5)' : 'rgb(255 214 150 / 0.45)';
        context.fillRect(side ? width - reach - 9 : reach, 0, 9, height);
      }
    }
  });
  return new THREE.MeshPhysicalMaterial({
    color: '#54646b',
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    emissive: '#ffffff',
    emissiveMap: picture,
    emissiveIntensity: 0,
  });
}

function addWindow(house, glass, { x, z, turn }) {
  const window = addGroup(house, { x, y: 1.62, z }, turn);
  addMesh(window, new THREE.PlaneGeometry(0.9, 1.06), glass, [0, 0, 0.03], { shadow: false });
  for (const side of [-1, 1]) {
    addMesh(window, roundedBox(0.09, 1.28, 0.12, 0.02), post, [side * 0.49, 0, 0.05]);
    addMesh(window, roundedBox(1.16, 0.09, 0.14, 0.02), beam, [0, side * 0.58, 0.05]);
    addShutter(window, side);
  }
  addMesh(window, roundedBox(0.035, 1.06, 0.05, 0.01), post, [0, 0, 0.05]);
  for (const y of [-0.18, 0.18]) addMesh(window, roundedBox(0.9, 0.035, 0.05, 0.01), beam, [0, y, 0.05]);
  addMesh(window, roundedBox(1.24, 0.07, 0.24, 0.02), beam, [0, -0.66, 0.1]);
}

/** A louvred shutter, folded back against the wall. */
function addShutter(window, side) {
  const paint = surface('wood', '#3f5b52', 'x');
  const x = side * 0.79;
  for (const edge of [-1, 1])
    addMesh(window, roundedBox(0.05, 1.18, 0.05, 0.012), paint, [x + edge * 0.2, 0, 0.05]);
  for (const y of [-0.57, 0, 0.57]) addMesh(window, roundedBox(0.4, 0.06, 0.05, 0.012), paint, [x, y, 0.05]);
  const slats = Array.from({ length: 16 }, (_, i) => ({
    position: [x, -0.5 + i * 0.0665, 0.045],
    turn: [0.6, 0, 0],
  }));
  scatter(window, new THREE.BoxGeometry(0.36, 0.055, 0.01), paint, slats);
}

function addDoor(house) {
  addMesh(house, roundedBox(1.3, 0.12, 0.16, 0.03), beam, [0, 2.2, 1.55]);
  for (const side of [-1, 1]) {
    addMesh(house, roundedBox(0.12, 1.85, 0.16, 0.03), post, [side * 0.59, 1.3, 1.55]);
    addMesh(house, roundedBox(0.51, 1.74, 0.07, 0.02), dark, [side * 0.265, 1.26, 1.54]);
    for (const [y, height] of [
      [0.78, 0.5],
      [1.38, 0.5],
      [1.88, 0.28],
    ]) {
      addMesh(house, roundedBox(0.35, height, 0.05, 0.022), post, [side * 0.265, y, 1.565]);
    }
    const brass = painted('#c49a4a', { metalness: 1, roughness: 0.3 });
    addMesh(house, new THREE.TorusGeometry(0.045, 0.011, 10, 24), brass, [side * 0.07, 1.22, 1.6]);
  }
}

/** Glazed pots with leafy plants. */
function addPottedPlants(house) {
  const profile = [
    [0, 0],
    [0.13, 0],
    [0.19, 0.12],
    [0.2, 0.24],
    [0.17, 0.33],
    [0.2, 0.37],
    [0.17, 0.37],
    [0.15, 0.3],
    [0, 0.3],
  ];
  const pot = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    32,
  );
  const leaf = new THREE.SphereGeometry(1, 10, 8).translate(0, 1, 0);
  const leaves = [];
  for (const [x, z, size, color] of [
    [2.45, 2, 1, '#3f6f78'],
    [2.95, 1.75, 0.75, '#b06a42'],
    [-1.05, 2.75, 0.8, '#b06a42'],
    [1.05, 2.75, 0.8, '#3f6f78'],
  ]) {
    addMesh(house, pot, painted(color, { roughness: 0.35, clearcoat: 0.8 }), [x, 0.33, z]).scale.setScalar(
      size,
    );
    for (let i = 0; i < 34; i++) {
      leaves.push({
        position: [x, 0.33 + 0.3 * size, z],
        turn: [0.15 + (i / 34) * 1.05, i * 2.4, 0],
        size: [0.035 * size, (0.2 + (i % 5) * 0.03) * size, 0.008],
        color: i % 3 ? '#4d7a35' : '#7a9a45',
      });
    }
  }
  scatter(house, leaf, painted('#ffffff', { roughness: 0.5 }), leaves);
}

function addVeranda(house) {
  // A slatted bench
  for (const z of [1.86, 1.98, 2.1])
    addMesh(house, roundedBox(1.5, 0.045, 0.1, 0.015), beam, [-2.2, 0.78, z]);
  for (const y of [1, 1.14]) addMesh(house, roundedBox(1.5, 0.09, 0.035, 0.012), beam, [-2.2, y, 1.79]);
  for (const x of [-2.85, -1.55]) {
    addMesh(house, roundedBox(0.06, 0.86, 0.06, 0.015), post, [x, 0.76, 1.8]);
    addMesh(house, roundedBox(0.06, 0.46, 0.06, 0.015), post, [x, 0.55, 2.1]);
  }
  addPottedPlants(house);

  const metal = surface('metal', '#3a332c');
  for (const x of [-1.9, 1.9]) {
    addMesh(house, new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), metal, [x, 2.32, 2.4]);
    addMesh(house, new THREE.CylinderGeometry(0.03, 0.12, 0.08, 18), metal, [x, 2.15, 2.4]);
    addMesh(house, new THREE.CapsuleGeometry(0.075, 0.09, 6, 16), lampGlass, [x, 2.03, 2.4], {
      shadow: false,
    });
    addMesh(house, new THREE.CylinderGeometry(0.09, 0.07, 0.035, 18), metal, [x, 1.92, 2.4]);
  }
}

/** Returns the window glass, which lights up at night. */
export function addHouse(scene) {
  const house = addGroup(scene, SITES.house);
  const glass = createWindowGlass();
  addMesh(house, roundedBox(7, 0.5, 5.6, 0.07), masonry, [0, 0.04, 0]);
  addMesh(house, roundedBox(7.1, 0.07, 5.7, 0.025), paving, [0, 0.3, 0]);
  for (const step of [0, 1])
    addMesh(house, roundedBox(2.2 - step * 0.2, 0.15, 0.4, 0.04), paving, [
      0,
      0.03 + step * 0.13,
      3.25 - step * 0.28,
    ]);
  addMesh(house, roundedBox(5, 2.5, 3.5, 0.05), wall, [0, 1.5, -0.25]);
  addMesh(house, roundedBox(5.08, 0.34, 3.58, 0.04), masonry, [0, 0.48, -0.25]);
  addPillars(house);
  addRoof(house);
  addDoor(house);
  for (const side of [-1, 1]) {
    addWindow(house, glass, { x: side * 1.65, z: 1.5, turn: 0 });
    addWindow(house, glass, { x: side * 2.5, z: -0.25, turn: (side * Math.PI) / 2 });
  }
  addVeranda(house);
  return glass;
}
