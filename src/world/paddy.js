// Terraced rice fields: stacked, slightly offset pads, each holding water and rice.
import * as THREE from '../../vendor/three.js';
import { SITES } from './land.js';
import { addMesh, createRandom, scatter } from './build.js';
import { createBladeMaterial, createTuft } from './grass.js';
import { surface, toView } from './materials.js';
import { grainRelief } from './textures.js';

const { normalize, positionWorld, texture, time, vec2, vec3 } = THREE.tsl;

const TERRACES = [4.7, 3.7, 2.7, 1.65]; // radius of each level, from the bottom up
const STEP = 0.62;

/** A wobbly circle, different at every level. */
function outline(radius, level, inset = 0) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 60; i++) {
    const angle = (i / 60) * Math.PI * 2;
    const wobble = 1 + 0.1 * Math.sin(angle * 2 + level) + 0.05 * Math.sin(angle * 3 + level * 2);
    const reach = radius * wobble - inset;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * reach, Math.sin(angle) * reach);
  }
  return shape;
}

const slab = (shape, depth, bevel = 0) =>
  new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
  }).rotateX(-Math.PI / 2);

/** Still water, barely stirred by the wind. */
function createPaddyWater() {
  const stir = texture(grainRelief, positionWorld.xz.mul(0.12).add(vec2(time.mul(0.006), 0))).xy.sub(0.5);
  const water = new THREE.MeshStandardNodeMaterial({ color: '#2f3d2c', roughness: 0.06, metalness: 0.25 });
  water.normalNode = toView(normalize(vec3(stir.x.mul(0.12), 1, stir.y.mul(0.12))));
  return water;
}

/** Tufts in a sunflower pattern, skipping the area under the next terrace. */
function riceTufts({ centre, radius, innerRadius, random }) {
  const [x, y, z] = centre;
  const count = Math.floor(75 * radius);
  const tufts = [];
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4;
    const reach = radius * Math.sqrt((i + 0.5) / count) * 0.9;
    const [offsetX, offsetZ] = [Math.cos(angle) * reach, -Math.sin(angle) * reach];
    const isUnderNext = innerRadius && Math.hypot(offsetX + 0.25, offsetZ + 0.3) < innerRadius * 1.17 + 0.1;
    if (isUnderNext) continue;
    tufts.push({
      position: [x + offsetX, y, z + offsetZ],
      turn: [0, angle, 0],
      size: [1, random.between(0.38, 0.55), 1],
    });
  }
  return tufts;
}

export function addPaddy(scene) {
  const { x, y, z } = SITES.paddy;
  const random = createRandom(31);
  const water = createPaddyWater();
  const rice = TERRACES.flatMap((radius, level) => {
    const top = y + 0.05 + level * STEP;
    const [centreX, centreZ] = [x - level * 0.25, z - level * 0.3];
    const rim = outline(radius + 0.06, level);
    rim.holes.push(outline(radius, level, 0.22));

    addMesh(scene, slab(outline(radius, level), 0.75, 0.07), surface('masonry', '#85694c'), [
      centreX,
      top - 0.72,
      centreZ,
    ]);
    addMesh(scene, slab(rim, 0.1, 0.05), surface('rock', '#6b8038'), [centreX, top + 0.1, centreZ]);
    addMesh(scene, slab(outline(radius, level, 0.2), 0.02), water, [centreX, top + 0.1, centreZ], {
      shadow: false,
    });
    return riceTufts({
      centre: [centreX, top + 0.1, centreZ],
      radius,
      innerRadius: TERRACES[level + 1],
      random,
    });
  });
  const tuft = createTuft({ blades: 9, spread: 0.05, width: 0.018, bend: 0.2, seed: 9 });
  scatter(scene, tuft, createBladeMaterial({ root: '#3d5a1c', tips: ['#8fae3e', '#c2b04a'] }), rice, {
    castShadow: false,
  });
}
