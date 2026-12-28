// Palms, trees, bushes, flowers and stones.
import * as THREE from '../../vendor/three.js';
import { grassy, ground, noise } from './land.js';
import { addMesh, createRandom, scatter } from './build.js';
import { lampLight, mood, painted, surface, toView } from './materials.js';
import { createLeafTexture } from './textures.js';

const {
  attribute,
  dot,
  float,
  max,
  normalGeometry,
  normalize,
  positionLocal,
  pow,
  positionWorld,
  cameraPosition,
  sin,
  texture,
  time,
  uv,
  vec3,
} = THREE.tsl;

// [x, z, size, lean]
const PALMS = [
  [15.5, -1, 1.15, 0.5],
  [5.2, -6.5, 1.25, -0.6],
  [-18, 2, 1, -0.8],
  [-7.5, 12.5, 1.1, -0.7],
  [14.2, 9, 1.05, 0.8],
  [18, 5, 0.95, 1],
  [-17.5, -4, 1.1, -0.9],
  [12.2, 13, 0.9, 0.5],
  [-12.5, 13.5, 0.95, -0.4],
  [1.5, -18, 1.1, 0.3],
];
// [x, z, size, trunk height]
const TREES = [
  [15.5, -8.5, 1.5, 1.7],
  [12, -9.5, 1.7, 1.9],
  [8.5, -10.5, 1.4, 1.5],
  [17.5, -4.5, 1.3, 1.5],
  [-8.5, -15.5, 1.5, 1.7],
  [-16.5, -10.5, 1.4, 1.6],
  [2.8, -15, 1.4, 1.6],
  [-7.8, -4.8, 1.2, 1.4],
  [15, -13.5, 1.5, 1.5],
  [6, -14, 1.3, 1.6],
  [-14, -13.5, 1.6, 1.8],
  [-19, -1, 1.1, 1.3],
];
// [x, z, size]
const BUSHES = [
  [13.6, 0.6, 0.5],
  [6.4, -0.6, 0.45],
  [14.6, -4, 0.6],
  [-4.6, 5.8, 0.5],
  [4.6, 4.9, 0.4],
  [-8.8, -1.2, 0.5],
  [0.5, -7.2, 0.5],
  [-6.8, 9.6, 0.55],
  [3.2, -2.6, 0.5],
  [-9.4, -10.8, 0.5],
  [1.6, -10, 0.45],
  [11, 5.5, 0.5],
];
const LEAF_COLORS = ['#4c7029', '#5d8230', '#3d5f28', '#75923a'];
const FLOWER_COLORS = ['#c8475a', '#e0b03a', '#efe9dc', '#8f6bb5', '#d9793a'];
const FRONDS = 17;
const LEAFLETS = 30;
const UP = new THREE.Vector3(0, 1, 0);

/** Light shining through thin leaves when they stand between you and the sun. */
function glowThrough(leafColor) {
  const view = normalize(positionWorld.sub(cameraPosition));
  return leafColor.mul(mood.light).mul(
    pow(max(dot(view, mood.sun), 0), 3)
      .mul(0.5)
      .mul(mood.night.oneMinus()),
  );
}

/** A tapering tube along a curve; `width` gives the radius from 0, the root, to 1, the tip. */
function createStem(curve, width, { rings = 16, sides = 10 } = {}) {
  const stem = new THREE.TubeGeometry(curve, rings, 1, sides);
  const position = stem.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const t = Math.floor(i / (sides + 1)) / rings;
    const centre = curve.getPointAt(t);
    const radius = width(t);
    position.setXYZ(
      i,
      centre.x + (position.getX(i) - centre.x) * radius,
      centre.y + (position.getY(i) - centre.y) * radius,
      centre.z + (position.getZ(i) - centre.z) * radius,
    );
  }
  stem.computeVertexNormals();
  return stem;
}

/** A palm leaf: a drooping rib with narrow, folded leaflets on both sides. */
function createFrond() {
  const [positions, normals, uvs, indices] = [[], [], [], []];
  const rib = (t) => new THREE.Vector3(0, 0.75 * t - 1.75 * t * t, 2.9 * t * (1 - 0.18 * t));
  const addStrip = (points, widths, across, normal) => {
    const first = positions.length / 3;
    points.forEach((point, i) => {
      for (const side of [-1, 1]) {
        const edge = point.clone().addScaledVector(across, side * widths[i]);
        positions.push(...edge.toArray());
        normals.push(...normal.toArray());
        uvs.push(side * 0.5 + 0.5, Math.min(1, edge.z / 2.9));
      }
      if (i === points.length - 1) return;
      const row = first + i * 2;
      indices.push(row, row + 1, row + 2, row + 1, row + 3, row + 2);
    });
  };

  const ribSteps = Array.from({ length: 9 }, (_, i) => i / 8);
  addStrip(
    ribSteps.map(rib),
    ribSteps.map((t) => 0.028 * (1 - t * 0.8)),
    new THREE.Vector3(1, 0, 0),
    UP,
  );
  for (let i = 0; i < LEAFLETS; i++) {
    const t = 0.1 + (i / LEAFLETS) * 0.9;
    const root = rib(t);
    const along = rib(Math.min(1, t + 0.02))
      .sub(rib(t - 0.02))
      .normalize();
    const reach = 0.85 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)) ** 0.75 + 0.06;
    for (const side of [-1, 1]) {
      const out = new THREE.Vector3(side, -0.12, 0).addScaledVector(along, 0.75).normalize();
      const middle = root
        .clone()
        .addScaledVector(out, reach * 0.5)
        .add(new THREE.Vector3(0, reach * 0.03, 0));
      const tip = root
        .clone()
        .addScaledVector(out, reach)
        .add(new THREE.Vector3(0, -reach * 0.34, 0));
      const normal = new THREE.Vector3(side * 0.35, 1, 0.1).normalize();
      addStrip([root, middle, tip], [0.018, 0.036, 0.002], along, normal);
    }
  }
  const frond = new THREE.BufferGeometry();
  frond.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  frond.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  frond.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  frond.setIndex(indices);
  return frond;
}

function addPalms(scene, random) {
  const fronds = [];
  const coconuts = [];
  for (const [x, z, size, lean] of PALMS) {
    const y = ground(x, z) - 0.1;
    const crown = new THREE.Vector3(x + lean * 1.5, y + 5 * size, z + lean * 0.3);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x, y, z),
      new THREE.Vector3(x + lean * 0.2, y + 2.6 * size, z),
      crown,
    );
    const width = (t) => 0.13 + 0.16 * (1 - t) ** 6 + 0.04 * (1 - t) + 0.009 * Math.abs(Math.sin(t * 95));
    addMesh(scene, createStem(curve, width, { rings: 120, sides: 14 }), surface('bark', '#8d7a63', 'x'));
    for (let i = 0; i < FRONDS; i++) {
      const isYoung = i % 3 === 0;
      fronds.push({
        position: crown.toArray(),
        turn: [
          isYoung ? -0.55 : random.between(-0.15, 0.35),
          i * 2.4 + random.between(0, 0.3),
          random.between(-0.2, 0.2),
        ],
        size: size * (isYoung ? 0.8 : random.between(0.9, 1.08)),
        color: isYoung ? '#7f9a3c' : i % 5 === 1 ? '#8b7f3d' : '#4f7430',
      });
    }
    for (let i = 0; i < 6; i++) {
      const angle = i * 1.1;
      const position = [
        crown.x + Math.cos(angle) * 0.2,
        crown.y - 0.2 - (i % 2) * 0.1,
        crown.z + Math.sin(angle) * 0.2,
      ];
      coconuts.push({ position, size: [0.12, 0.145, 0.12], color: i % 2 ? '#6f7f36' : '#7c5a35' });
    }
  }
  const leaf = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.55 });
  const reach = float(uv().y);
  const sway = sin(time.mul(1.3).add(positionLocal.x).add(positionLocal.z)).mul(0.1).mul(reach);
  leaf.positionNode = positionLocal.add(vec3(sway.mul(0.5), sway, 0));
  leaf.emissiveNode = glowThrough(vec3(0.3, 0.4, 0.08));
  scatter(scene, createFrond(), leaf, fronds);
  scatter(scene, new THREE.SphereGeometry(1, 16, 12), painted('#ffffff', { roughness: 0.6 }), coconuts);
}

/**
 * Crowns made of thousands of small sprigs. Each is lit by the direction it faces from the middle
 * of its crown, which is what makes foliage look soft instead of papery.
 */
function createFoliage(crowns, random) {
  const [positions, normals, colors, uvs, indices] = [[], [], [], [], []];
  const [outward, right, up, corner] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const [tone, shade] = [new THREE.Color(), new THREE.Color('#1d3014')];

  for (const { centre, lobes, sprigs, sprigSize, color } of crowns) {
    for (const lobe of lobes) {
      for (let i = 0; i < sprigs; i++) {
        outward.set(random.between(-1, 1), random.between(-0.75, 1), random.between(-1, 1)).normalize();
        const middle = outward
          .clone()
          .multiplyScalar(lobe.radius * random.between(0.7, 1.05))
          .add(lobe.at);
        const normal = middle
          .clone()
          .sub(centre)
          .normalize()
          .multiplyScalar(0.7)
          .add(outward)
          .addScaledVector(UP, 0.25)
          .normalize();
        right
          .set(random.between(-1, 1), random.between(-1, 1), random.between(-1, 1))
          .cross(outward)
          .normalize();
        up.copy(outward).cross(right);
        up.addScaledVector(outward, random.between(-0.6, 0.6)).normalize();
        const size = sprigSize * random.between(0.75, 1.25);
        const exposure = Math.min(1, 0.45 + 0.35 * normal.y + random.between(0, 0.35));
        tone.set(color).lerp(shade, 1 - exposure);
        const first = positions.length / 3;
        for (const [across, along] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          corner
            .copy(middle)
            .addScaledVector(right, across * size)
            .addScaledVector(up, along * size);
          positions.push(corner.x, corner.y, corner.z);
          normals.push(normal.x, normal.y, normal.z);
          colors.push(tone.r, tone.g, tone.b);
          uvs.push(across * 0.5 + 0.5, along * 0.5 + 0.5);
        }
        indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    }
  }
  const foliage = new THREE.BufferGeometry();
  foliage.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  foliage.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  foliage.setAttribute('tone', new THREE.Float32BufferAttribute(colors, 3));
  foliage.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  foliage.setIndex(indices);
  return foliage;
}

function createFoliageMaterial() {
  const sprig = texture(createLeafTexture());
  const leafColor = attribute('tone', 'vec3').mul(sprig.r.div(max(sprig.a, 0.2)).mul(0.9).add(0.25));
  const rustle = sin(time.mul(1.7).add(positionLocal.x.mul(1.3)).add(positionLocal.y.mul(2))).mul(0.025);
  const material = new THREE.MeshStandardNodeMaterial({
    side: THREE.DoubleSide,
    roughness: 0.75,
    alphaTest: 0.45,
  });
  material.colorNode = leafColor;
  material.opacityNode = sprig.a;
  material.positionNode = positionLocal.add(vec3(rustle, 0, rustle));
  material.normalNode = toView(normalGeometry); // the foliage is modelled in world space
  material.emissiveNode = glowThrough(leafColor).add(lampLight(leafColor));
  return material;
}

/** Splits a trunk into branches that end inside the lobes of the crown. */
function addTrunk(scene, base, fork, lobes) {
  const bark = surface('bark', '#6d5843', 'y');
  const trunk = new THREE.QuadraticBezierCurve3(
    base,
    base
      .clone()
      .lerp(fork, 0.5)
      .add(new THREE.Vector3(0.08, 0, 0.05)),
    fork,
  );
  addMesh(
    scene,
    createStem(trunk, (t) => 0.13 + 0.17 * (1 - t) ** 4),
    bark,
  );
  for (const { at } of lobes) {
    const bend = fork
      .clone()
      .lerp(at, 0.5)
      .add(new THREE.Vector3(0, -0.12, 0));
    addMesh(
      scene,
      createStem(new THREE.QuadraticBezierCurve3(fork, bend, at), (t) => 0.095 * (1 - t * 0.75), {
        rings: 8,
        sides: 7,
      }),
      bark,
    );
  }
}

function addTreesAndBushes(scene, random) {
  const crowns = [];
  for (const [x, z, size, trunk = 0] of [...TREES, ...BUSHES]) {
    const base = new THREE.Vector3(x, ground(x, z) - 0.05, z);
    const centre = base.clone().add(new THREE.Vector3(0, trunk + 0.35 * size, 0));
    const lobes = Array.from({ length: trunk ? 8 : 5 }, (_, i) => {
      const isTop = i === 0;
      const angle = i * 2.4 + x;
      const reach = isTop ? 0 : size * random.between(0.5, 0.8);
      const lift = isTop ? 0.75 : random.between(-0.05, 0.55);
      const at = centre
        .clone()
        .add(new THREE.Vector3(Math.cos(angle) * reach, lift * size, Math.sin(angle) * reach));
      return { at, radius: size * random.between(0.42, 0.6) };
    });
    if (trunk) addTrunk(scene, base, base.clone().add(new THREE.Vector3(0.05, trunk * 0.8, 0)), lobes);
    crowns.push({
      centre,
      lobes,
      sprigs: trunk ? 430 : 230,
      sprigSize: trunk ? 0.135 : 0.085,
      color: LEAF_COLORS[Math.floor(random.next() * LEAF_COLORS.length)],
    });
  }
  addMesh(scene, createFoliage(crowns, random), createFoliageMaterial());
}

function addFlowers(scene, random) {
  const petals = [];
  const stalks = [];
  for (let patch = 0; patch < 34; patch++) {
    const [patchX, patchZ] = [random.between(-19, 19), random.between(-17, 17)];
    for (let i = 0; i < 9; i++) {
      const [x, z] = [patchX + random.between(-1, 1), patchZ + random.between(-1, 1)];
      if (!grassy(x, z)) continue;
      const y = ground(x, z) + random.between(0.24, 0.36);
      stalks.push({ position: [x, y - 0.2, z] });
      petals.push({ position: [x, y + 0.03, z], size: 0.026, color: '#d99a1c' });
      for (let petal = 0; petal < 5; petal++) {
        const angle = (petal / 5) * Math.PI * 2;
        petals.push({
          position: [x + Math.cos(angle) * 0.045, y, z + Math.sin(angle) * 0.045],
          turn: [0, -angle, 0.55],
          size: [0.042, 0.006, 0.03],
          color: FLOWER_COLORS[patch % FLOWER_COLORS.length],
        });
      }
    }
  }
  scatter(
    scene,
    new THREE.IcosahedronGeometry(1, 1),
    painted('#ffffff', { roughness: 0.7, clearcoat: 0 }),
    petals,
    { castShadow: false },
  );
  scatter(
    scene,
    new THREE.CylinderGeometry(0.012, 0.016, 0.4, 5),
    painted('#4d7a35', { roughness: 0.8, clearcoat: 0 }),
    stalks,
    {
      castShadow: false,
    },
  );
}

/** A boulder: a sphere worn down by noise. */
function createBoulder() {
  const boulder = new THREE.SphereGeometry(1, 36, 24);
  const position = boulder.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const wear = 0.72 + noise(x * 1.7 + y * 2.3 + 9, z * 1.7 - y + 9) * 0.45;
    position.setXYZ(i, x * wear, y * wear, z * wear);
  }
  boulder.computeVertexNormals();
  return boulder;
}

function addStones(scene, random) {
  const stones = [];
  for (let i = 0; i < 90; i++) {
    const angle = random.between(0, Math.PI * 2);
    const radius = random.between(17, 24);
    const [x, z] = [Math.cos(angle) * radius, (Math.sin(angle) * radius) / 1.1];
    const y = ground(x, z);
    if (y < -0.7 || y > 1.1) continue; // only along the shore
    const size = random.between(0.12, 0.6);
    stones.push({
      position: [x, y, z],
      turn: [0, angle * 3, 0],
      size: [size, size * random.between(0.5, 0.8), size * 0.85],
    });
  }
  scatter(scene, createBoulder(), surface('rock', '#8a8078'), stones);
}

export function addPlants(scene) {
  const random = createRandom(9617);
  addPalms(scene, random);
  addTreesAndBushes(scene, random);
  addFlowers(scene, random);
  addStones(scene, random);
}

/** Trunks block the walker; crowns block the camera. */
export const plantObstacles = [
  ...PALMS.map(([x, z, size, lean]) => ({
    x,
    z,
    solid: 0.25,
    crown: { x: x + lean * 1.5, z: z + lean * 0.3, radius: 2.9 * size },
  })),
  ...TREES.map(([x, z, size]) => ({ x, z, solid: 0.35 * size, crown: { x, z, radius: 1.4 * size } })),
];
