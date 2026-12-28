// The shape of the island. Pure functions, shared by the terrain, the plants and the walker.
// One unit is about a metre; the sea lies at height 0.

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a + (b - a) * t;

/** Eases from 0 to 1 as `x` goes from `from` to `to`, in either direction. */
export function smooth(from, to, x) {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
}

function hash(x, z) {
  const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Smooth value noise from 0 to 1. */
export function noise(x, z) {
  const [column, row] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [smooth(0, 1, x - column), smooth(0, 1, z - row)];
  const near = mix(hash(column, row), hash(column + 1, row), u);
  const far = mix(hash(column, row + 1), hash(column + 1, row + 1), u);
  return mix(near, far, v);
}

/**
 * Level ground for everything that is built. Radii in metres:
 * `level` is flattened, `clear` has no grass, `solid` cannot be walked through.
 */
export const SITES = {
  house: { x: 10, z: -3, y: 2, level: 5.4, clear: 4.3, solid: 3.6, tall: true },
  instrument: { x: 0, z: 1.5, y: 1.5, level: 3.4, clear: 2.3, solid: 1.5 },
  office: { x: -12.5, z: -8, y: 1.9, level: 3.6, clear: 2.5, solid: 2.3, tall: true },
  hall: { x: -3.5, z: -12, y: 2.3, level: 4.4, clear: 3.6, solid: 3.4, tall: true },
  paddy: { x: -13, z: 5, y: 1.2, level: 5.6, clear: 5.2, solid: 5 },
  letters: { x: 0, z: 14, y: 1.1, level: 5.5, clear: 0, solid: 0 },
  mailbox: { x: 6.2, z: 2.6, y: 1.6, level: 0.8, clear: 0.5, solid: 0.4 },
};
const siteList = Object.values(SITES);

/** Where the lamp posts stand, as [x, z]. */
export const LAMP_POSTS = [
  [7.4, 2.7],
  [3.4, 5],
  [-3.6, 5],
  [-7.6, 0.9],
  [-9.8, -3.2],
  [-5.6, -7.2],
  [1, -5],
  [5.4, 11.6],
  [12.6, 2.4],
];

const TRAIL = [
  [
    [-2.4, 3.8],
    [2.6, 3.6],
  ],
  [
    [2.6, 3.6],
    [6, 1.4],
  ],
  [
    [6, 1.4],
    [10, 1.2],
  ],
  [
    [2.6, 3.6],
    [6.4, 11],
  ],
  [
    [6.4, 11],
    [8.5, 15.5],
  ],
  [
    [-2.4, 3.8],
    [-6.6, 0],
  ],
  [
    [-6.6, 0],
    [-11, -4.6],
  ],
  [
    [-9.4, -4.8],
    [-3.6, -7.4],
  ],
  [
    [-3.6, -7.4],
    [3, -5],
  ],
  [
    [3, -5],
    [6, 1.4],
  ],
];

/** Distance to the middle of the nearest path, slightly ragged so its edge looks worn. */
export function trail(x, z) {
  const distances = TRAIL.map(([[ax, az], [bx, bz]]) => {
    const [dx, dz] = [bx - ax, bz - az];
    const t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  });
  return Math.min(...distances) + (noise(x * 1.3, z * 1.3) - 0.5) * 0.5;
}

/** Height of the ground, negative under water. */
export function ground(x, z) {
  const angle = Math.atan2(z, x);
  const bays = 2.2 * noise(Math.cos(angle) * 1.7 + 5, Math.sin(angle) * 1.7 + 5) + 0.8 * Math.sin(angle * 5);
  const edge = 21.5 + bays;
  const inland = smooth(edge + 3.5, edge - 4.5, Math.hypot(x, z * 1.1));
  const rolling = (noise(x * 0.16, z * 0.16) - 0.4) * 1.5;
  const hill = 5.2 * Math.exp(-((x - 12) ** 2 + (z + 14) ** 2) / 26);

  let height = -3 + inland * (4.5 + rolling + hill);
  for (const site of siteList) {
    const distance = Math.hypot(x - site.x, z - site.z);
    height = mix(height, site.y, smooth(site.level + 2.6, site.level - 0.4, distance));
  }
  return height - smooth(1, 0.5, trail(x, z)) * 0.06;
}

export const grassy = (x, z) =>
  siteList.every((site) => Math.hypot(x - site.x, z - site.z) > site.clear) &&
  trail(x, z) > 0.95 &&
  ground(x, z) > 0.95;

const BODY = 0.35;
const SHORELINE = 0.3;
const HIGHEST_STEP = 0.5;

/** Moves one step, sliding around obstacles and staying out of the sea. */
export function walk(from, dx, dz, obstacles) {
  let [x, z] = [from.x + dx, from.z + dz];
  for (const obstacle of obstacles) {
    const [awayX, awayZ] = [x - obstacle.x, z - obstacle.z];
    const distance = Math.hypot(awayX, awayZ) || 0.001;
    const reach = obstacle.solid + BODY;
    if (distance < reach) {
      x = obstacle.x + (awayX / distance) * reach;
      z = obstacle.z + (awayZ / distance) * reach;
    }
  }
  const here = ground(from.x, from.z);
  const candidates = [
    { x, z },
    { x, z: from.z },
    { x: from.x, z },
  ];
  const isReachable = (spot) => {
    const height = ground(spot.x, spot.z);
    return height > SHORELINE && Math.abs(height - here) < HIGHEST_STEP;
  };
  return candidates.find(isReachable) ?? { x: from.x, z: from.z };
}
