import * as THREE from '../../vendor/three.js';
import { grassy, ground, noise } from './land.js';
import { createRandom, scatter } from './build.js';
import { lampLight, mood, toView } from './materials.js';
import { grainRelief } from './textures.js';

const {
  color,
  length,
  mix,
  normalize,
  positionLocal,
  positionWorld,
  pow,
  sin,
  smoothstep,
  texture,
  time,
  uv,
  vec2,
  vec3,
} = THREE.tsl;

const BLADE_SEGMENTS = 3;

/** A tuft of curved blades that taper to a point. `uv.y` runs from root to tip. */
export function createTuft({ blades, spread, width, bend, seed }) {
  const random = createRandom(seed);
  const [positions, uvs, indices] = [[], [], []];
  for (let blade = 0; blade < blades; blade++) {
    const facing = random.between(0, Math.PI * 2);
    const [rootX, rootZ] = [random.between(-spread, spread), random.between(-spread, spread)];
    const height = random.between(0.6, 1);
    const lean = random.between(0.4, 1) * bend;
    const [leanX, leanZ] = [Math.cos(facing), Math.sin(facing)];
    const first = positions.length / 3;
    for (let segment = 0; segment <= BLADE_SEGMENTS; segment++) {
      const t = segment / BLADE_SEGMENTS;
      const half = width * (1 - t ** 1.6) * 0.5;
      const [centreX, centreZ] = [rootX + leanX * lean * t * t, rootZ + leanZ * lean * t * t];
      for (const side of [-1, 1]) {
        positions.push(
          centreX - leanZ * half * side,
          height * (t - 0.18 * lean * t * t),
          centreZ + leanX * half * side,
        );
        uvs.push(side * 0.5 + 0.5, t);
      }
      if (segment === BLADE_SEGMENTS) continue;
      const row = first + segment * 2;
      indices.push(row, row + 1, row + 2, row + 1, row + 3, row + 2);
    }
  }
  const tuft = new THREE.BufferGeometry();
  tuft.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  tuft.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  tuft.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      positions.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  tuft.setIndex(indices);
  return tuft;
}

/** Blades sway together in the gusts and part around the walker. */
export function createBladeMaterial({ root, tips }) {
  const tip = uv().y;
  const here = positionLocal;
  const gust = texture(grainRelief, here.xz.mul(0.02).add(vec2(time.mul(0.018), time.mul(0.007)))).z.sub(
    0.42,
  );
  const flutter = sin(time.mul(2.4).add(here.x.mul(3)).add(here.z.mul(2))).mul(0.018);
  const away = here.xz.sub(mood.walker.xz);
  const parting = smoothstep(0.8, 0.1, length(away)).mul(tip).mul(0.3);
  const push = vec2(gust.mul(0.55).add(flutter))
    .mul(pow(tip, 1.7))
    .add(normalize(away.add(0.001)).mul(parting));

  const patch = texture(grainRelief, positionWorld.xz.mul(0.035)).z;
  const [lush, dry] = tips;
  const top = mix(color(lush), color(dry), smoothstep(0.42, 0.66, patch));

  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  material.positionNode = vec3(here.x.add(push.x), here.y.sub(parting.mul(0.4)), here.z.add(push.y.mul(0.6)));
  const albedo = mix(color(root), top, pow(tip, 1.2)).mul(patch.mul(0.7).add(0.65));
  material.colorNode = albedo;
  material.emissiveNode = lampLight(albedo);
  // Every blade is lit like the ground it stands on; anything else shimmers.
  material.normalNode = toView(normalize(vec3(push.x, 1, push.y)));
  return material;
}

export function addGrass(scene, count) {
  const random = createRandom(2018);
  const places = [];
  for (let attempt = 0; places.length < count && attempt < count * 6; attempt++) {
    const [x, z] = [random.between(-24, 24), random.between(-23, 23)];
    if (!grassy(x, z)) continue;
    const density = noise(x * 0.3 + 40, z * 0.3);
    if (random.next() > 0.45 + density) continue;
    places.push({
      position: [x, ground(x, z) - 0.03, z],
      turn: [0, random.between(0, Math.PI * 2), 0],
      size: [1, random.between(0.16, 0.3) * (0.6 + density * 0.9), 1],
    });
  }
  const tuft = createTuft({ blades: 7, spread: 0.13, width: 0.022, bend: 0.16, seed: 5 });
  scatter(scene, tuft, createBladeMaterial({ root: '#22380f', tips: ['#6f9636', '#b0a855'] }), places, {
    castShadow: false,
  });
}
