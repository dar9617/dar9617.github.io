// The circuit board: painted copper, chips and small components.
import * as THREE from '../../vendor/three.js';
import { addMesh, createRandom, scatter } from '../world/build.js';

const TEXTURE = { width: 2048, height: 1280 };
const COPPER = '#f0b545';
// Packed the way three.js reads them: green is roughness, blue is metalness.
const FINISH = { mask: 'rgb(0,120,0)', trace: 'rgb(0,90,40)', copper: 'rgb(0,60,255)' };

const TOP = 0.05; // the face components sit on
const CHIPS = [
  { x: -0.5, y: 0.12, width: 0.62, height: 0.62 },
  { x: 0.35, y: 0.42, width: 0.36, height: 0.3 },
  { x: 0.38, y: -0.12, width: 0.42, height: 0.26 },
  { x: -1.08, y: -0.38, width: 0.3, height: 0.44 },
  { x: -1.08, y: 0.42, width: 0.26, height: 0.26 },
];
const LEG_PITCH = 0.045;
const SMALL_PARTS = 90;

function createCanvas() {
  const canvas = Object.assign(document.createElement('canvas'), TEXTURE);
  return { canvas, context: canvas.getContext('2d') };
}

/** Paints the same shapes twice: once as colour, once as surface finish. */
function paintBoard(random) {
  const color = createCanvas();
  const finish = createCanvas();
  const paint = (tone, surface, draw) => {
    for (const [{ context }, style] of [
      [color, tone],
      [finish, surface],
    ]) {
      context.fillStyle = style;
      context.strokeStyle = style;
      draw(context);
    }
  };
  const dot = (x, y, radius) =>
    paint(COPPER, FINISH.copper, (context) => {
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    });

  paint('#2b22c4', FINISH.mask, (context) => context.fillRect(0, 0, TEXTURE.width, TEXTURE.height));
  for (let bus = 0; bus < 46; bus++) {
    const points = routeTrace(random);
    const lanes = 1 + Math.floor(random.next() * 6);
    for (let lane = 0; lane < lanes; lane++) {
      paint('#4d45ec', FINISH.trace, (context) => {
        context.lineWidth = 5;
        context.beginPath();
        for (const [x, y] of points) context.lineTo(x + lane * 13, y + lane * 13);
        context.stroke();
      });
    }
    dot(...points.at(-1), 11);
  }
  for (let via = 0; via < 170; via++)
    dot(random.between(0, TEXTURE.width), random.between(0, TEXTURE.height), 7);
  paint(COPPER, FINISH.copper, (context) => {
    for (let finger = 0; finger < 30; finger++) context.fillRect(360 + finger * 44, 1196, 26, 62);
  });
  color.context.fillStyle = '#e9e6ff';
  color.context.font = '900 92px "M PLUS Rounded 1c", sans-serif';
  color.context.fillText('dar', 1130, 128);
  return [color.canvas, finish.canvas];
}

/** A path that runs straight, then turns at 45 degrees. */
function routeTrace(random) {
  let [x, y] = [random.between(80, 1960), random.between(80, 1180)];
  let isHorizontal = random.next() > 0.5;
  const points = [[x, y]];
  for (let leg = 0; leg < 4; leg++) {
    const straight = random.between(-380, 380);
    if (isHorizontal) x += straight;
    else y += straight;
    points.push([x, y]);
    const bend = random.between(26, 96);
    x += bend * Math.sign(random.next() - 0.5);
    y += bend * Math.sign(random.next() - 0.5);
    points.push([x, y]);
    isHorizontal = !isHorizontal;
  }
  return points;
}

/** `side` is 1 for the front and -1 for the back, which mirrors the picture so it still reads. */
function createBoardMaterial([colorCanvas, finishCanvas], { width, height }, side) {
  const load = (canvas) => {
    const map = new THREE.CanvasTexture(canvas);
    map.anisotropy = 8;
    map.repeat.set(side / width, 1 / height); // extruded shapes have UVs in world units
    map.offset.set(0.5, 0.5);
    return map;
  };
  const map = load(colorCanvas);
  const finish = load(finishCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshPhysicalMaterial({
    map,
    metalnessMap: finish,
    roughnessMap: finish,
    metalness: 1,
    roughness: 1,
    clearcoat: 0.5,
    clearcoatRoughness: 0.25,
  });
}

function chipLegs({ x, y, width, height }) {
  const legs = [];
  const z = TOP + 0.015;
  for (let along = -height / 2 + LEG_PITCH; along < height / 2 - 0.03; along += LEG_PITCH) {
    for (const side of [-1, 1]) legs.push({ position: [x + side * (width / 2 + 0.02), y + along, z] });
  }
  for (let along = -width / 2 + LEG_PITCH; along < width / 2 - 0.03; along += LEG_PITCH) {
    for (const side of [-1, 1]) {
      legs.push({ position: [x + along, y + side * (height / 2 + 0.02), z], turn: [0, 0, Math.PI / 2] });
    }
  }
  return legs;
}

/** Free spots on a grid, the way parts are placed on a real board. */
function placeSmallParts(random) {
  const taken = new Set();
  const places = [];
  while (places.length < SMALL_PARTS) {
    const [column, row] = [Math.round(random.between(-14, 14)), Math.round(random.between(-9, 9))];
    const [x, y] = [column / 10, row / 12.5];
    const isOnChip = CHIPS.some(
      (chip) => Math.abs(x - chip.x) < chip.width / 2 + 0.1 && Math.abs(y - chip.y) < chip.height / 2 + 0.09,
    );
    const key = `${column},${row}`;
    if (isOnChip || taken.has(key)) continue;
    taken.add(key);
    places.push({ position: [x, y, TOP + 0.018], turn: [0, 0, random.next() > 0.5 ? 0 : Math.PI / 2] });
  }
  return places;
}

export function addBoard(parent, outline, size, { steel, gold, black, coral, ivory }) {
  const random = createRandom(9617);
  const canvases = paintBoard(random);
  const slab = (depth) =>
    new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false, curveSegments: 20 });
  addMesh(parent, slab(TOP), createBoardMaterial(canvases, size, 1));
  addMesh(parent, slab(0.004), createBoardMaterial(canvases, size, -1), [0, 0, -0.006]);

  for (const { x, y, width, height } of CHIPS) {
    addMesh(parent, new THREE.RoundedBoxGeometry(width, height, 0.07, 3, 0.012), black, [x, y, TOP + 0.045]);
    const pinOne = new THREE.CylinderGeometry(0.018, 0.018, 0.002, 20).rotateX(Math.PI / 2);
    addMesh(parent, pinOne, ivory, [x - width / 2 + 0.05, y + height / 2 - 0.05, TOP + 0.081]);
  }
  scatter(parent, new THREE.BoxGeometry(0.05, 0.018, 0.022), steel, CHIPS.flatMap(chipLegs));

  const parts = placeSmallParts(random);
  const tan = new THREE.MeshStandardMaterial({ color: '#c99a6b', roughness: 0.6 });
  const core = new THREE.BoxGeometry(0.036, 0.036, 0.034);
  scatter(parent, new THREE.BoxGeometry(0.062, 0.034, 0.03), steel, parts);
  scatter(
    parent,
    core,
    black,
    parts.filter((_, index) => index % 3),
  );
  scatter(
    parent,
    core,
    tan,
    parts.filter((_, index) => index % 3 === 0),
  );

  for (const x of [0.86, 1.06, 1.26]) {
    addMesh(parent, new THREE.CylinderGeometry(0.075, 0.075, 0.17, 36).rotateX(Math.PI / 2), steel, [
      x,
      0.74,
      TOP + 0.085,
    ]);
    addMesh(parent, new THREE.CylinderGeometry(0.077, 0.077, 0.04, 36).rotateX(Math.PI / 2), coral, [
      x,
      0.74,
      TOP + 0.03,
    ]);
  }
  addMesh(parent, new THREE.TorusGeometry(0.1, 0.042, 16, 40), gold, [0.82, -0.66, TOP + 0.045]);
  addMesh(parent, new THREE.RoundedBoxGeometry(0.3, 0.12, 0.09, 4, 0.045), steel, [0.34, -0.6, TOP + 0.05]);
  const header = Array.from({ length: 10 }, (_, pin) => ({
    position: [-0.95 + pin * 0.075, 0.78, TOP + 0.09],
  }));
  scatter(parent, new THREE.CylinderGeometry(0.014, 0.014, 0.2, 10).rotateX(Math.PI / 2), gold, header);
}
