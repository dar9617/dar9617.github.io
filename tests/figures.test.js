import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { FIGURES } from '../src/scene/figures/index.js';
import { coverWithTiles } from '../src/scene/tiling.js';

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8');

test('every chapter has a figure and a sky', async () => {
  const [page, styles] = await Promise.all([read('index.html'), read('style.css')]);
  const names = [...page.matchAll(/data-figure="(\w+)"/g)].map(([, name]) => name);
  assert.ok(names.length > 0);
  for (const name of names) {
    assert.ok(FIGURES[name], `no figure called ${name}`);
    // The opening keeps the default sky.
    if (name !== 'letters') assert.ok(styles.includes(`[data-sky='${name}']`), `no sky for ${name}`);
  }
});

test('tiles cover every figure and never outnumber the budget', () => {
  const count = 4096;
  for (const [name, { Figure }] of Object.entries(FIGURES)) {
    const figure = new Figure();
    figure.animate(0);
    const shapes = figure.shapes();
    const { places, colours, normals, spacing } = coverWithTiles(shapes, count);
    assert.ok([places, colours, normals].every((data) => data.length === count * 4));
    assert.ok(
      [...places, ...colours, ...normals, spacing].every(Number.isFinite),
      `${name} has a broken tile`,
    );

    const owners = new Set(places.filter((_, index) => index % 4 === 3));
    assert.ok(owners.has(-1), `${name} leaves no loose tiles`);
    assert.ok(Math.max(...owners) < shapes.length);
  }
});

test('a figure writes one pose for each of its shapes, at any moment', () => {
  for (const [name, { Figure }] of Object.entries(FIGURES)) {
    const figure = new Figure();
    const poses = new Float32Array(figure.shapes().length * 16);
    for (const seconds of [0, 1.7, 60]) {
      figure.animate(seconds);
      figure.poses(poses.fill(NaN));
      assert.ok(poses.every(Number.isFinite), `${name} has a shape without a place`);
    }
  }
});
