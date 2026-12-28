// Tiling textures made at start-up, so the repository carries no image files for them.
import * as THREE from '../../vendor/three.js';

const SIZE = 512;

const wrap = (value, period) => ((value % period) + period) % period;
const fade = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function hash(x, y, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Value noise that repeats after `period` cells. */
function tilingNoise(x, y, period, seed) {
  const [column, row] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [fade(x - column), fade(y - row)];
  const corner = (dx, dy) => hash(wrap(column + dx, period), wrap(row + dy, period), seed);
  return lerp(lerp(corner(0, 0), corner(1, 0), u), lerp(corner(0, 1), corner(1, 1), u), v);
}

function fractalNoise(u, v, { period, octaves, seed = 1, gain = 0.55 }) {
  let [sum, total, weight, cells] = [0, 0, 1, period];
  for (let octave = 0; octave < octaves; octave++) {
    sum += tilingNoise(u * cells, v * cells, cells, seed + octave) * weight;
    total += weight;
    weight *= gain;
    cells *= 2;
  }
  return sum / total;
}

/** Rounded stones with mortar between them: distance to the edge of the nearest cell. */
function cobbles(u, v, period) {
  const [x, y] = [u * period, v * period];
  let [nearest, second] = [9, 9];
  let tone = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const [column, row] = [Math.floor(x) + dx, Math.floor(y) + dy];
      const [cellX, cellY] = [wrap(column, period), wrap(row, period)];
      const distance = Math.hypot(
        column + 0.15 + hash(cellX, cellY, 5) * 0.7 - x,
        row + 0.15 + hash(cellX, cellY, 6) * 0.7 - y,
      );
      if (distance < nearest) {
        [second, nearest] = [nearest, distance];
        tone = hash(cellX, cellY, 7);
      } else if (distance < second) {
        second = distance;
      }
    }
  }
  const edge = fade(Math.min(1, (second - nearest) / 0.32));
  return edge * (0.55 + tone * 0.35) + fractalNoise(u, v, { period: 16, octaves: 4 }) * 0.1;
}

/** Packs a height field as red and green for the slope, blue for the height. */
function createReliefTexture(heightAt, strength) {
  const heights = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) heights[y * SIZE + x] = heightAt(x / SIZE, y / SIZE);
  }
  const height = (x, y) => heights[wrap(y, SIZE) * SIZE + wrap(x, SIZE)];
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  const pack = (slope) => Math.max(0, Math.min(255, 127.5 - slope * strength * 127.5));
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const slopes = [height(x + 1, y) - height(x - 1, y), height(x, y + 1) - height(x, y - 1)];
      pixels.set([pack(slopes[0]), pack(slopes[1]), height(x, y) * 255, 255], (y * SIZE + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(pixels, SIZE, SIZE);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export const grainRelief = createReliefTexture((u, v) => fractalNoise(u, v, { period: 6, octaves: 7 }), 9);
export const cobbleRelief = createReliefTexture((u, v) => cobbles(u, v, 9), 5);

/** A sprig of leaves: brightness in the colour, shape in the alpha. */
export function createLeafTexture() {
  const size = 256;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const context = canvas.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const angle = hash(i, 1, 3) * Math.PI * 2;
    const reach = Math.sqrt(hash(i, 2, 3)) * size * 0.34;
    const length = size * (0.13 + hash(i, 3, 3) * 0.06);
    const shade = 150 + Math.floor((i / 26) * 105);
    context.save();
    context.translate(size / 2 + Math.cos(angle) * reach, size / 2 + Math.sin(angle) * reach);
    context.rotate(angle + (hash(i, 4, 3) - 0.5) * 1.6);
    context.fillStyle = `rgb(${shade} ${shade} ${shade})`;
    context.beginPath();
    context.moveTo(-length, 0);
    context.quadraticCurveTo(-length * 0.1, -length * 0.62, length, 0);
    context.quadraticCurveTo(-length * 0.1, length * 0.62, -length, 0);
    context.fill();
    context.strokeStyle = `rgb(${shade - 45} ${shade - 45} ${shade - 45})`;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(-length, 0);
    context.lineTo(length * 0.8, 0);
    context.stroke();
    context.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}
