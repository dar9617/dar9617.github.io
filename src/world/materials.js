// Surfaces with depth: every material carries relief, wear and a little variation in tone.
import * as THREE from '../../vendor/three.js';
import { LAMP_POSTS, SITES } from './land.js';
import { cobbleRelief, grainRelief } from './textures.js';

const {
  abs,
  cameraViewMatrix,
  dot,
  normalize,
  normalWorldGeometry,
  positionWorld,
  pow,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} = THREE.tsl;

/** Shader inputs that follow the clock and the walker. The stage updates them every frame. */
export const mood = {
  zenith: uniform(new THREE.Color()),
  horizon: uniform(new THREE.Color()),
  light: uniform(new THREE.Color('#ffffff')),
  sun: uniform(new THREE.Vector3(0, 1, 0)),
  night: uniform(0),
  lamp: uniform(0),
  walker: uniform(new THREE.Vector3()),
};

/**
 * Projects a relief texture from three sides, so any shape can wear it without UVs.
 * Returns the bent normal, in world space, and the height from 0 to 1.
 */
export function relief(map, scale, bump) {
  const at = positionWorld.mul(scale);
  const normal = normalWorldGeometry;
  const weight = pow(abs(normal), vec3(4));
  const share = weight.div(dot(weight, vec3(1)));
  const [alongX, alongY, alongZ] = [texture(map, at.zy), texture(map, at.xz), texture(map, at.xy)];
  const slope = (sample) => sample.xy.mul(2).sub(1).mul(bump);
  const [x, y, z] = [slope(alongX), slope(alongY), slope(alongZ)];
  const bend = vec3(0, x.y, x.x)
    .mul(share.x)
    .add(vec3(y.x, 0, y.y).mul(share.y))
    .add(vec3(z.x, z.y, 0).mul(share.z));
  return {
    normal: normalize(normal.add(bend)),
    height: dot(vec3(alongX.z, alongY.z, alongZ.z), share),
  };
}

const POOLS = {
  size: 64, // metres
  cells: 128,
  reach: 2.1,
  spots: [
    ...LAMP_POSTS.map(([x, z]) => ({ x: x + 0.42, z, strength: 1 })),
    ...[-3, 0.5, 3.4].map((x) => ({ x, z: SITES.letters.z + 1.6, strength: 0.7 })),
    { x: SITES.house.x, z: SITES.house.z + 3.4, strength: 0.9 },
  ],
};

/**
 * The pools of light under the lamps, seen from above. One lookup per pixel instead of a dozen
 * real lights, which is what keeps the night smooth.
 */
function createPools() {
  const { size, cells, reach, spots } = POOLS;
  const bytes = new Uint8Array(cells * cells);
  for (let row = 0; row < cells; row++) {
    for (let column = 0; column < cells; column++) {
      const [x, z] = [column, row].map((cell) => ((cell + 0.5) / cells - 0.5) * size);
      const glow = spots.reduce((sum, spot) => {
        const distance = Math.hypot(x - spot.x, z - spot.z) / reach;
        return sum + spot.strength / (1 + distance * distance) ** 2;
      }, 0);
      bytes[row * cells + column] = Math.min(1, glow) * 255;
    }
  }
  const map = new THREE.DataTexture(bytes, cells, cells, THREE.RedFormat);
  map.minFilter = THREE.LinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}
const pools = createPools();

/** Lamp light falling on something of the given colour; add it to `emissiveNode`. */
export function lampLight(albedo) {
  const pool = texture(pools, positionWorld.xz.div(POOLS.size).add(0.5)).r;
  const height = smoothstep(6, 2.5, positionWorld.y);
  return albedo.mul(vec3(1, 0.5, 0.17)).mul(pool.mul(height).mul(mood.lamp).mul(1.5));
}

export const toView = (worldNormal) => normalize(cameraViewMatrix.transformDirection(worldNormal));

/** `scale` is repeats per metre, `vary` how far the tone drifts, `bump` the depth of the relief. */
const FINISHES = {
  plaster: { map: grainRelief, scale: 0.7, bump: 0.3, vary: 0.22, roughness: 0.92 },
  marble: { map: grainRelief, scale: 0.35, bump: 0.12, vary: 0.2, roughness: 0.55 },
  wood: { map: grainRelief, scale: 1.1, bump: 0.55, vary: 0.75, roughness: 0.68 },
  bark: { map: grainRelief, scale: 1.4, bump: 0.95, vary: 0.8, roughness: 0.95 },
  masonry: { map: cobbleRelief, scale: 0.62, bump: 0.6, vary: 0.42, roughness: 0.9 },
  rock: { map: grainRelief, scale: 0.45, bump: 0.9, vary: 0.6, roughness: 0.9 },
  clay: { map: grainRelief, scale: 1.3, bump: 0.35, vary: 0.55, roughness: 0.78 },
  metal: { map: grainRelief, scale: 1, bump: 0.08, vary: 0.25, roughness: 0.42, metalness: 0.85 },
};
const GRAIN_STRETCH = 0.09;
const GRAINS = {
  x: new THREE.Vector3(GRAIN_STRETCH, 1, 1),
  y: new THREE.Vector3(1, GRAIN_STRETCH, 1),
  z: new THREE.Vector3(1, 1, GRAIN_STRETCH),
};

const cache = new Map();
const remember = (key, create) => {
  if (!cache.has(key)) cache.set(key, create());
  return cache.get(key);
};

/**
 * A textured material for things that stand still. `grain` is the axis wood fibres run along.
 * Everything that differs is a uniform, so all surfaces share one shader and load quickly.
 */
export function surface(finish, color, grain) {
  return remember(`${finish} ${color} ${grain}`, () => {
    const { map, scale, bump, vary, roughness, metalness = 0 } = FINISHES[finish];
    const stretch = GRAINS[grain] ?? new THREE.Vector3(1, 1, 1);
    const [depth, drift, rough] = [bump, vary, roughness].map((value) => uniform(value));
    const { normal, height } = relief(map, uniform(stretch.clone().multiplyScalar(scale)), depth);
    const stains = texture(grainRelief, positionWorld.xz.add(vec2(positionWorld.y)).mul(0.11)).z;
    const tone = height.sub(0.5).mul(2).add(stains.sub(0.5)).mul(drift).add(1).clamp(0.25, 1.6);
    const albedo = uniform(new THREE.Color(color)).mul(tone);

    const material = new THREE.MeshStandardNodeMaterial({ metalness });
    material.colorNode = albedo;
    material.emissiveNode = lampLight(albedo);
    material.roughnessNode = rough.add(0.08).sub(height.mul(0.2));
    material.normalNode = toView(normal);
    return material;
  });
}

/** An even, slightly glossy material for things that move. */
export function painted(color, options = {}) {
  return remember(`painted ${color} ${JSON.stringify(options)}`, () => {
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.5,
      clearcoat: 0.3,
      clearcoatRoughness: 0.4,
      ...options,
    });
  });
}

/** Lamps: dark by day, lit by night through `emissiveIntensity`. */
export const lampGlass = new THREE.MeshStandardMaterial({
  color: '#fff1d6',
  roughness: 0.3,
  emissive: '#ffa850',
  emissiveIntensity: 0,
});
