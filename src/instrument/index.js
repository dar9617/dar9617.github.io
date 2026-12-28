// A clear handheld oscilloscope that comes apart in layers.
import * as THREE from '../../vendor/three.js';
import { addMesh, mergeParts, roundedRect } from '../world/build.js';
import { addBoard } from './board.js';

const BODY = { width: 3.3, height: 2.06, radius: 0.3 };
const BOARD = { width: BODY.width - 0.16, height: BODY.height - 0.16 };
const DISPLAY = { x: -0.42, width: 2, height: 1.28 };
const KNOBS = [
  [1.14, 0.5],
  [1.14, -0.22],
];
const SCREWS = [
  [-1.42, 0.8],
  [1.42, 0.8],
  [-1.42, -0.8],
  [1.42, -0.8],
];
const KNOB_TRAVEL = 4.6; // radians from one end stop to the other

const standard = (options) => new THREE.MeshStandardMaterial(options);
const physical = (options) => new THREE.MeshPhysicalMaterial(options);
const plastic = (color) => physical({ color, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 });
const clearPlastic = (color, opacity) =>
  physical({
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    roughness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.2,
  });

const hole = (x, y, radius) => new THREE.Path().absarc(x, y, radius, 0, Math.PI * 2, true);

const extrude = (shape, depth, bevel) =>
  new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 5,
    curveSegments: 20,
  });

function addBackShell(layer) {
  const tinted = clearPlastic('#6f66ee', 0.34);
  const wall = roundedRect(new THREE.Shape(), BODY);
  wall.holes.push(
    roundedRect(new THREE.Path(), { width: BODY.width - 0.13, height: BODY.height - 0.13, radius: 0.24 }),
  );
  addMesh(layer, extrude(wall, 0.46, 0.018), tinted, [0, 0, 0.02]);
  addMesh(layer, extrude(roundedRect(new THREE.Shape(), BODY), 0.035, 0.018), tinted, [0, 0, -0.04]);
}

function addBattery(layer, { ivory, coral }) {
  addMesh(layer, new THREE.RoundedBoxGeometry(1.75, 1.15, 0.16, 5, 0.06), ivory, [-0.35, 0, 0]);
  addMesh(layer, new THREE.BoxGeometry(0.2, 1.152, 0.162), coral, [-1, 0, 0]);
}

/** Two probe sockets on the top edge. */
function addSockets(layer, { steel, black, coral, ivory }) {
  const edge = BODY.height / 2;
  for (const [x, ring] of [
    [-1, coral],
    [-0.55, ivory],
  ]) {
    addMesh(layer, new THREE.CylinderGeometry(0.115, 0.115, 0.13, 6), steel, [x, edge + 0.02, 0.03]);
    addMesh(layer, new THREE.CylinderGeometry(0.085, 0.085, 0.34, 40), steel, [x, edge + 0.14, 0.03]);
    addMesh(layer, new THREE.TorusGeometry(0.086, 0.018, 12, 40).rotateX(Math.PI / 2), ring, [
      x,
      edge + 0.1,
      0.03,
    ]);
    addMesh(layer, new THREE.CylinderGeometry(0.05, 0.05, 0.345, 30), black, [x, edge + 0.141, 0.03]);
  }
}

/** Returns the live texture behind the glass. */
function addDisplay(layer, canvas, { black }) {
  const { x, width, height } = DISPLAY;
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  const glowing = new THREE.MeshBasicMaterial({ map: picture, toneMapped: false });
  addMesh(layer, new THREE.RoundedBoxGeometry(width + 0.14, height + 0.14, 0.09, 4, 0.035), black, [x, 0, 0]);
  addMesh(layer, new THREE.PlaneGeometry(width, height), glowing, [x, 0, 0.047], { shadow: false });
  return picture;
}

function addFrontShell(layer, { steel, black }) {
  const face = roundedRect(new THREE.Shape(), BODY);
  const { x, width, height } = DISPLAY;
  face.holes.push(
    roundedRect(new THREE.Path(), { x, width: width + 0.03, height: height + 0.03, radius: 0.05 }),
  );
  face.holes.push(...KNOBS.map(([knobX, knobY]) => hole(knobX, knobY, 0.1)));
  addMesh(layer, extrude(face, 0.05, 0.022), clearPlastic('#a9a4f5', 0.24));
  SCREWS.forEach(([screwX, screwY], index) => {
    addMesh(layer, new THREE.CylinderGeometry(0.052, 0.052, 0.03, 30).rotateX(Math.PI / 2), steel, [
      screwX,
      screwY,
      0.075,
    ]);
    addMesh(layer, new THREE.BoxGeometry(0.07, 0.013, 0.006), black, [screwX, screwY, 0.091]).rotation.z =
      index * 1.3;
  });
}

function addKnob(layer, [x, y], cap, pointer, steel) {
  const knob = new THREE.Group();
  knob.position.set(x, y, 0.06);
  knob.userData.moves = true;
  layer.add(knob);
  const grip = new THREE.Shape();
  for (let i = 0; i <= 240; i++) {
    const angle = (i / 240) * Math.PI * 2;
    const radius = 0.245 + 0.008 * Math.cos(angle * 36); // knurling
    grip[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  addMesh(knob, extrude(grip, 0.16, 0.016), cap);
  addMesh(knob, new THREE.BoxGeometry(0.022, 0.13, 0.012), pointer, [0, 0.15, 0.18]);
  addMesh(knob, new THREE.CylinderGeometry(0.06, 0.06, 0.16, 24).rotateX(Math.PI / 2), steel, [0, 0, -0.09]);
  return knob;
}

export function createInstrument(displayCanvas) {
  const materials = {
    steel: standard({ color: '#e4e6ee', metalness: 1, roughness: 0.22 }),
    gold: standard({ color: '#f0b545', metalness: 1, roughness: 0.28 }),
    black: physical({ color: '#15122b', roughness: 0.5, clearcoat: 0.3 }),
    coral: plastic('#ff5437'),
    ivory: plastic('#f6f2ff'),
  };
  const root = new THREE.Group();
  const layers = [];
  /** `rest` is the layer's depth when closed, `travel` how far it moves when apart. */
  const addLayer = (rest, travel) => {
    const group = new THREE.Group();
    layers.push({ group, rest, travel });
    root.add(group);
    return group;
  };

  addBackShell(addLayer(-0.3, -1.25));
  addBattery(addLayer(-0.17, -0.72), materials);

  const board = addLayer(-0.03, 0);
  const outline = roundedRect(new THREE.Shape(), {
    width: BODY.width - 0.18,
    height: BODY.height - 0.18,
    radius: 0.2,
  });
  outline.holes.push(...SCREWS.map(([x, y]) => hole(x, y, 0.055)));
  addBoard(board, outline, BOARD, materials);
  addSockets(board, materials);

  const picture = addDisplay(addLayer(0.13, 0.72), displayCanvas, materials);
  addFrontShell(addLayer(0.21, 1.35), materials);

  const controls = addLayer(0.29, 1.95);
  const { coral, ivory, steel } = materials;
  const frequencyKnob = addKnob(controls, KNOBS[0], coral, ivory, steel);
  const amplitudeKnob = addKnob(controls, KNOBS[1], ivory, coral, steel);
  [coral, ivory, ivory].forEach((material, index) => {
    addMesh(controls, new THREE.RoundedBoxGeometry(0.15, 0.1, 0.07, 4, 0.034), material, [
      0.95 + index * 0.19,
      -0.74,
      0.03,
    ]);
  });

  [...layers.map(({ group }) => group), frequencyKnob, amplitudeKnob].forEach(mergeParts);

  return {
    root,
    /** `apart` runs from 0, closed, to 1, fully exploded. Knobs run from 0 to 1. */
    update({ apart, frequency, amplitude }) {
      for (const { group, rest, travel } of layers) group.position.z = rest + travel * apart;
      frequencyKnob.rotation.z = (0.5 - frequency) * KNOB_TRAVEL;
      amplitudeKnob.rotation.z = (0.5 - amplitude) * KNOB_TRAVEL;
      picture.needsUpdate = true;
    },
  };
}
