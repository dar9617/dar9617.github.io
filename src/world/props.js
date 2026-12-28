// The small things: lamp posts, the mailbox, the plinth, a sailing boat and fireflies.
import * as THREE from '../../vendor/three.js';
import { LAMP_POSTS, grassy, ground, SITES } from './land.js';
import { addGroup, addMesh, createRandom, roundedBox, scatter } from './build.js';
import { lampGlass, mood, painted, surface } from './materials.js';

const { float, instanceIndex, max, positionLocal, pow, sin, time, vec3 } = THREE.tsl;

/** Where string lights hang: pairs of [x, height, z]. */
const STRINGS = [
  [
    [7.4, 4.4, 2.7],
    [6.2, 4.6, -0.2],
  ],
  [
    [7.4, 4.4, 2.7],
    [12.6, 4.2, 2.4],
  ],
  [
    [12.6, 4.2, 2.4],
    [13.8, 4.6, -0.2],
  ],
  [
    [7.4, 4.4, 2.7],
    [3.4, 4.1, 5],
  ],
];
const FIREFLIES = 70;

/** Iron posts with a goose neck and an enamel shade. */
export function addLampPosts(scene) {
  const iron = surface('metal', '#2e2b29');
  const neck = new THREE.CatmullRomCurve3(
    [
      [0, 0],
      [0, 1.4],
      [0, 2.1],
      [0.1, 2.38],
      [0.28, 2.42],
      [0.4, 2.3],
      [0.42, 2.16],
    ].map(([x, y]) => new THREE.Vector3(x, y, 0)),
  );
  const pole = new THREE.TubeGeometry(neck, 60, 0.032, 12);
  const base = [
    [0, 0],
    [0.12, 0],
    [0.12, 0.06],
    [0.07, 0.12],
    [0.06, 0.42],
    [0.075, 0.45],
    [0.035, 0.52],
  ];
  const shade = [
    [0.025, 0.2],
    [0.05, 0.17],
    [0.07, 0.1],
    [0.2, 0.01],
    [0.21, 0],
    [0.19, 0.005],
    [0.06, 0.09],
  ];
  const lathe = (points) =>
    new THREE.LatheGeometry(
      points.map(([r, y]) => new THREE.Vector2(r, y)),
      28,
    );
  const enamel = painted('#34403c', { side: THREE.DoubleSide, roughness: 0.4 });
  for (const [x, z] of LAMP_POSTS) {
    const post = addGroup(scene, { x, y: ground(x, z), z });
    addMesh(post, lathe(base), iron);
    addMesh(post, pole, iron);
    addMesh(post, lathe(shade), enamel, [0.42, 1.98, 0]);
    addMesh(post, new THREE.SphereGeometry(0.075, 18, 14), lampGlass, [0.42, 1.98, 0], { shadow: false });
  }
}

/** Bulbs on sagging wires around the garden. */
export function addStringLights(scene) {
  const wire = painted('#1f1c1a');
  const bulbs = [];
  for (const [from, to] of STRINGS) {
    const [start, end] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const length = start.distanceTo(end);
    const pointAt = (t) => {
      const point = start.clone().lerp(end, t);
      point.y -= Math.sin(Math.PI * t) * length * 0.09;
      return point;
    };
    const line = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => pointAt(i / 8)));
    addMesh(scene, new THREE.TubeGeometry(line, 32, 0.009, 5), wire, [0, 0, 0], { shadow: false });
    const count = Math.round(length / 0.42);
    for (let i = 1; i < count; i++) {
      const { x, y, z } = pointAt(i / count);
      bulbs.push({ position: [x, y - 0.05, z], size: [0.036, 0.046, 0.036] });
    }
    for (const { x, y, z } of [start, end]) {
      const height = y - ground(x, z);
      addMesh(scene, new THREE.CylinderGeometry(0.025, 0.035, height, 10), surface('wood', '#4b3524', 'y'), [
        x,
        y - height / 2,
        z,
      ]);
    }
  }
  scatter(scene, new THREE.SphereGeometry(1, 12, 10), lampGlass, bulbs, { castShadow: false });
}

export function addMailbox(scene) {
  const mailbox = addGroup(scene, SITES.mailbox, 0.5);
  const [blue, red] = [painted('#2a5a80', { clearcoat: 0.6 }), painted('#b8392c')];
  const brass = painted('#c49a4a', { metalness: 1, roughness: 0.3 });
  const arch = new THREE.Shape();
  arch.moveTo(-0.2, 0);
  arch.lineTo(0.2, 0);
  arch.lineTo(0.2, 0.2);
  arch.absarc(0, 0.2, 0.2, 0, Math.PI);
  const body = {
    depth: 0.56,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 4,
    curveSegments: 24,
  };
  addMesh(mailbox, roundedBox(0.11, 0.9, 0.11, 0.02), surface('wood', '#5d4029', 'y'), [0, 0.42, 0]);
  addMesh(mailbox, new THREE.ExtrudeGeometry(arch, body), blue, [0, 0.86, -0.28]);
  addMesh(mailbox, new THREE.ExtrudeGeometry(arch, { ...body, depth: 0.02 }), blue, [0, 0.86, 0.33]);
  addMesh(mailbox, new THREE.TorusGeometry(0.035, 0.009, 8, 20), brass, [0, 1.18, 0.38]);
  addMesh(mailbox, roundedBox(0.02, 0.3, 0.035, 0.008), red, [0.24, 1.18, 0.05]);
  addMesh(mailbox, roundedBox(0.02, 0.11, 0.15, 0.008), red, [0.24, 1.29, 0.1]);
}

export function addPlinth(scene) {
  const plinth = addGroup(scene, SITES.instrument);
  const profile = [
    [0, 0],
    [1.6, 0],
    [1.6, 0.12],
    [1.5, 0.17],
    [1.42, 0.2],
    [1.42, 0.34],
    [1.5, 0.38],
    [1.5, 0.43],
    [1.46, 0.46],
    [0, 0.46],
  ];
  const stone = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    72,
  );
  addMesh(plinth, stone, surface('masonry', '#8f857a'), [0, -0.05, 0]);
}

export function addBoat(scene) {
  const boat = new THREE.Group();
  scene.add(boat);
  const hull = painted('#a8412f', { side: THREE.DoubleSide });
  const halfSphere = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const noShadow = { shadow: false };
  addMesh(boat, halfSphere, hull, [0, 0.35, 0], noShadow).scale.set(2.3, 0.75, 0.8);
  const rail = new THREE.TorusGeometry(1, 0.05, 8, 40).rotateX(Math.PI / 2);
  addMesh(boat, rail, painted('#d8c9a8'), [0, 0.35, 0], noShadow).scale.set(2.3, 1, 0.8);
  addMesh(boat, new THREE.CylinderGeometry(0.05, 0.06, 3.6, 8), painted('#6b4a30'), [0.1, 1.9, 0], noShadow);

  const sail = new THREE.Shape();
  sail.quadraticCurveTo(1.5, 0.6, 1.9, 0.1);
  sail.quadraticCurveTo(1.1, 1.8, 0, 3);
  const cloth = new THREE.ExtrudeGeometry(sail, { depth: 0.03, bevelEnabled: false });
  addMesh(boat, cloth, painted('#e8dfcb', { roughness: 0.9, clearcoat: 0 }), [0.16, 0.7, 0], noShadow);

  return {
    sail(seconds) {
      const angle = seconds * 0.035 + 1.1;
      boat.position.set(Math.cos(angle) * 33, Math.sin(seconds * 1.3) * 0.08 - 0.1, Math.sin(angle) * 31);
      boat.rotation.set(Math.sin(seconds) * 0.05, Math.PI / 2 - angle, Math.sin(seconds * 0.8) * 0.04);
    },
  };
}

export function addFireflies(scene) {
  const random = createRandom(404);
  const places = [];
  while (places.length < FIREFLIES) {
    const [x, z] = [random.between(-17, 17), random.between(-14, 13)];
    if (grassy(x, z)) places.push({ position: [x, ground(x, z) + random.between(0.5, 1.8), z], size: 0.022 });
  }
  const id = float(instanceIndex);
  const wander = (speed, phase, reach) => sin(time.mul(speed).add(id.mul(phase))).mul(reach);
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  material.positionNode = positionLocal.add(
    vec3(wander(0.4, 1, 0.8), wander(0.7, 1.7, 0.35), wander(0.33, 2.1, 0.8)),
  );
  material.colorNode = vec3(1.6, 2, 0.6);
  material.opacityNode = pow(max(wander(1.3, 2.4, 1), 0), 3).mul(mood.night);
  scatter(scene, new THREE.IcosahedronGeometry(1, 1), material, places, {
    castShadow: false,
    receiveShadow: false,
  });
}
