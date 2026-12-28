// "dar", standing on the beach.
import * as THREE from '../../vendor/three.js';
import { SITES } from './land.js';
import { addGroup, addMesh, scatter } from './build.js';
import { lampGlass, painted } from './materials.js';

const OUTER = 1.5;
const INNER = 0.68;
const STROKE = 0.84;
const X_HEIGHT = 3;
const ASCENDER = 4.5;

function bowl() {
  const shape = new THREE.Shape().absarc(0, OUTER, OUTER, 0, Math.PI * 2);
  shape.holes.push(new THREE.Path().absarc(0, OUTER, INNER, 0, Math.PI * 2, true));
  return shape;
}

function stem(height) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(STROKE, 0);
  shape.lineTo(STROKE, height);
  shape.lineTo(0, height);
  return shape;
}

function arm() {
  const end = Math.PI * 0.36;
  return new THREE.Shape()
    .absarc(OUTER, OUTER + 0.02, OUTER, Math.PI, end, true)
    .absarc(OUTER, OUTER + 0.02, INNER, end, Math.PI, false);
}

const solid = (shape) =>
  new THREE.ExtrudeGeometry(shape, {
    depth: 0.8,
    bevelEnabled: true,
    bevelSize: 0.14,
    bevelThickness: 0.16,
    bevelSegments: 10,
    curveSegments: 64,
  });

/** Bulbs along the middle of a stroke, like the sign of an old theatre. */
const bulbsOnCircle = (centreX, from, to, count) =>
  Array.from({ length: count }, (_, i) => {
    const angle = from + ((to - from) * i) / count;
    const radius = (OUTER + INNER) / 2;
    return {
      position: [centreX + Math.cos(angle) * radius, OUTER + Math.sin(angle) * radius, 0.99],
      size: 0.065,
    };
  });
const bulbsOnStem = (left, from, to) => {
  const count = Math.round((to - from) / 0.36);
  return Array.from({ length: count + 1 }, (_, i) => ({
    position: [left + STROKE / 2, from + ((to - from) * i) / count, 0.99],
    size: 0.065,
  }));
};

export function addLetters(scene) {
  const { x, y, z } = SITES.letters;
  const word = addGroup(scene, { x: x - 0.3, y: y - 0.15, z });
  const enamel = (color) => painted(color, { roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.18 });
  // Stems sit a hair further back, so faces that overlap do not flicker.
  const stemAt = (offset) => [offset, 0, -0.01];

  const d = enamel('#b8392c');
  addMesh(word, solid(bowl()), d, [-3.55, 0, 0]);
  addMesh(word, solid(stem(ASCENDER)), d, stemAt(-2.83));

  const a = enamel('#d79a2b');
  addMesh(word, solid(bowl()), a, [0.15, 0, 0]);
  addMesh(word, solid(stem(X_HEIGHT)), a, stemAt(0.87));

  const r = enamel('#22557f');
  addMesh(word, solid(arm()), r, [2.75, 0, 0]);
  addMesh(word, solid(stem(X_HEIGHT)), r, stemAt(2.75));

  const [quarter, turn] = [Math.PI / 4, Math.PI * 2];
  const bulbs = [
    ...bulbsOnCircle(-3.55, quarter, turn - quarter * 0.9, 14),
    ...bulbsOnStem(-2.83, 0.3, ASCENDER - 0.3),
    ...bulbsOnCircle(0.15, quarter, turn - quarter * 0.9, 14),
    ...bulbsOnStem(0.87, 0.3, X_HEIGHT - 0.3),
    ...bulbsOnCircle(2.75 + OUTER, Math.PI * 0.42, Math.PI * 0.72, 3),
    ...bulbsOnStem(2.75, 0.3, X_HEIGHT - 0.3),
  ];
  scatter(word, new THREE.SphereGeometry(1, 14, 10), lampGlass, bulbs, { castShadow: false });
}

export const letterObstacles = [-3.2, 0.5, 3.7].map((x) => ({
  x,
  z: SITES.letters.z + 0.4,
  solid: 1.6,
  crown: { x, z: SITES.letters.z + 0.4, radius: 2.4 },
}));
