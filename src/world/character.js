// The visitor's character.
import * as THREE from '../../vendor/three.js';
import { addGroup, addMesh, mergeParts, roundedBox } from './build.js';
import { painted } from './materials.js';

const STRIDE = 11; // radians per second

// [x, y, z, size, sweep]
const FRINGE = [
  [-0.12, 0.2, 0.13, 0.11, 0.45],
  [0.0, 0.225, 0.14, 0.12, 0.1],
  [0.12, 0.2, 0.13, 0.11, -0.5],
  [-0.2, 0.13, 0.06, 0.09, 0.9],
  [0.2, 0.13, 0.06, 0.09, -0.9],
];

const skin = painted('#c98f68', { roughness: 0.55, clearcoat: 0.1 });
const hair = painted('#241a17', { roughness: 0.75, clearcoat: 0 });
const shirt = painted('#a63d2c', {
  roughness: 0.95,
  clearcoat: 0,
  sheen: 1,
  sheenRoughness: 0.5,
  sheenColor: '#e08a70',
});
const denim = painted('#26364f', { roughness: 0.95, clearcoat: 0 });
const canvasBag = painted('#b98a3a', { roughness: 0.9, clearcoat: 0 });
const leather = painted('#5b3a26', { roughness: 0.5 });

function addJoint(parent, position) {
  const joint = new THREE.Group();
  joint.position.set(...position);
  joint.userData.moves = true;
  parent.add(joint);
  return joint;
}

function addHead(body) {
  const head = addGroup(body, { x: 0, y: 1.03, z: 0 });
  const noShadow = { shadow: false };
  addMesh(head, new THREE.SphereGeometry(0.27, 40, 30), skin).scale.set(0.98, 1.02, 0.96);
  addMesh(body, new THREE.CylinderGeometry(0.075, 0.085, 0.14, 20), skin, [0, 0.79, 0]);
  addMesh(head, new THREE.SphereGeometry(0.032, 16, 12), skin, [0, -0.03, 0.262]);

  // Hair: a cap at the back and a swept fringe of overlapping locks
  const cap = new THREE.SphereGeometry(0.288, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.55);
  addMesh(head, cap, hair, [0, 0.03, -0.025]).rotation.x = -0.42;
  for (const [x, y, z, size, sweep] of FRINGE) {
    const lock = addMesh(head, new THREE.SphereGeometry(1, 24, 16), hair, [x, y, z]);
    lock.scale.set(size, size * 0.62, size * 0.7);
    lock.rotation.set(0.35, 0, sweep);
  }
  for (const side of [-1, 1]) {
    addMesh(head, new THREE.SphereGeometry(0.05, 16, 12), skin, [side * 0.262, -0.01, 0]).scale.x = 0.5;
    addMesh(
      head,
      new THREE.SphereGeometry(0.03, 20, 16),
      painted('#17100e', { roughness: 0.08, clearcoat: 1 }),
      [side * 0.095, 0.02, 0.245],
      noShadow,
    ).scale.set(0.85, 1.25, 0.5);
    addMesh(
      head,
      new THREE.SphereGeometry(0.008, 10, 8),
      painted('#ffffff'),
      [side * 0.095 + 0.01, 0.036, 0.262],
      noShadow,
    );
    const brow = addMesh(
      head,
      new THREE.CapsuleGeometry(0.008, 0.05, 4, 8),
      hair,
      [side * 0.1, 0.09, 0.243],
      noShadow,
    );
    brow.rotation.z = Math.PI / 2 - side * 0.12;
  }
  const smile = addMesh(
    head,
    new THREE.TorusGeometry(0.05, 0.006, 8, 20, Math.PI * 0.7),
    painted('#7a3f30'),
    [0, -0.075, 0.243],
    noShadow,
  );
  smile.rotation.set(0.25, 0, Math.PI * 1.15);
}

function addArm(body, side) {
  const shoulder = addJoint(body, [side * 0.19, 0.72, 0]);
  shoulder.rotation.z = side * 0.2;
  addMesh(shoulder, new THREE.CapsuleGeometry(0.058, 0.17, 8, 18), shirt, [0, -0.1, 0]);
  addMesh(shoulder, new THREE.CapsuleGeometry(0.04, 0.1, 6, 16), skin, [0, -0.25, 0]);
  addMesh(shoulder, new THREE.SphereGeometry(0.05, 18, 14), skin, [0, -0.35, 0]);
  return shoulder;
}

function addLeg(body, side) {
  const hip = addJoint(body, [side * 0.085, 0.38, 0]);
  addMesh(hip, new THREE.CapsuleGeometry(0.075, 0.2, 8, 18), denim, [0, -0.13, 0]);
  addMesh(hip, new THREE.SphereGeometry(1, 24, 16), leather, [0, -0.32, 0.03]).scale.set(0.07, 0.055, 0.12);
  addMesh(hip, roundedBox(0.13, 0.03, 0.23, 0.014), painted('#e5dccb'), [0, -0.365, 0.03]);
  return hip;
}

export function addCharacter(scene) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  scene.add(root);
  root.add(body);

  const torso = [
    [0, 0],
    [0.15, 0],
    [0.175, 0.05],
    [0.17, 0.2],
    [0.185, 0.32],
    [0.16, 0.41],
    [0.08, 0.46],
    [0, 0.46],
  ];
  addMesh(
    body,
    new THREE.LatheGeometry(
      torso.map(([r, y]) => new THREE.Vector2(r, y)),
      32,
    ),
    shirt,
    [0, 0.36, 0],
  ).scale.z = 0.82;
  addMesh(body, new THREE.TorusGeometry(0.085, 0.024, 10, 28), shirt, [0, 0.81, 0]).rotation.x = Math.PI / 2;
  addMesh(body, roundedBox(0.27, 0.34, 0.15, 0.065), canvasBag, [0, 0.6, -0.21]);
  addMesh(body, roundedBox(0.2, 0.15, 0.06, 0.028), canvasBag, [0, 0.53, -0.29]);
  addHead(body);
  const [leftArm, rightArm] = [addArm(body, -1), addArm(body, 1)];
  const [leftLeg, rightLeg] = [addLeg(body, -1), addLeg(body, 1)];

  [body, leftArm, rightArm, leftLeg, rightLeg].forEach(mergeParts);

  return {
    /** `speed` runs from 0, standing, to 1, walking. */
    pose({ x, y, z, heading, speed }, seconds) {
      const step = Math.sin(seconds * STRIDE);
      const swing = step * 0.85 * speed;
      root.position.set(x, y, z);
      root.rotation.y = heading;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing;
      rightArm.rotation.x = swing;
      body.position.y = Math.abs(step) * 0.06 * speed;
      body.rotation.x = 0.1 * speed;
      body.scale.y = 1 + Math.sin(seconds * 2.4) * 0.012; // breathing
    },
  };
}
