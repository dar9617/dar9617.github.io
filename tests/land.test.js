import test from 'node:test';
import assert from 'node:assert/strict';
import { ground, SITES, walk } from '../src/world/land.js';

const FULL_CIRCLE = Math.PI * 2;
const sites = Object.values(SITES);

test('the island is dry in the middle and ends in the sea', () => {
  assert.ok(ground(0, 1.5) > 1);
  for (let angle = 0; angle < FULL_CIRCLE; angle += 0.1) {
    assert.ok(ground(Math.cos(angle) * 30, Math.sin(angle) * 30) < -1);
  }
});

test('buildings stand on level ground', () => {
  for (const { x, z, y, solid } of sites) {
    for (let angle = 0; angle < FULL_CIRCLE; angle += 0.5) {
      const height = ground(x + Math.cos(angle) * solid, z + Math.sin(angle) * solid);
      assert.ok(Math.abs(height - y) < 0.35);
    }
  }
});

test('a walker never ends up in the sea or inside a building', () => {
  const obstacles = sites.filter((site) => site.solid);
  for (let angle = 0; angle < FULL_CIRCLE; angle += 0.13) {
    let walker = { x: 6, z: 5.5 };
    for (let step = 0; step < 600; step++) {
      walker = walk(walker, Math.cos(angle) * 0.09, Math.sin(angle) * 0.09, obstacles);
    }
    assert.ok(ground(walker.x, walker.z) > 0.3);
    for (const { x, z, solid } of obstacles) assert.ok(Math.hypot(walker.x - x, walker.z - z) > solid);
  }
});
