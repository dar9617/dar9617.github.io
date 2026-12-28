import * as THREE from '../../vendor/three.js';
import { ground, noise, smooth, trail } from './land.js';
import { addMesh } from './build.js';
import { lampLight, relief, toView } from './materials.js';
import { cobbleRelief, grainRelief } from './textures.js';

const { attribute, mix } = THREE.tsl;

const SIZE = 72;
const CELLS = 260;
const SLOPE_PROBE = 0.3;

const [SAND, WET_SAND, TURF, MOSS, DIRT, ROCK] = [
  '#e2c89a',
  '#9a7d58',
  '#6d8a3a',
  '#3f6428',
  '#a07a52',
  '#7d6d5f',
].map((hex) => new THREE.Color(hex));

function steepness(x, z, height) {
  const [alongX, alongZ] = [ground(x + SLOPE_PROBE, z) - height, ground(x, z + SLOPE_PROBE) - height];
  return Math.hypot(alongX, alongZ) / SLOPE_PROBE;
}

const pathAt = (x, z, height) => smooth(1.05, 0.55, trail(x, z)) * smooth(0.8, 1, height);

function colorAt(x, z, height) {
  const meadow = TURF.clone().lerp(MOSS, noise(x * 0.28 + 9, z * 0.28));
  const raggedEdge = (noise(x * 2, z * 2) - 0.5) * 0.3;
  return WET_SAND.clone()
    .lerp(SAND, smooth(-0.1, 0.45, height))
    .lerp(meadow, smooth(0.66, 1.02, height + raggedEdge))
    .lerp(DIRT, pathAt(x, z, height))
    .lerp(ROCK, smooth(0.95, 1.3, steepness(x, z, height)) * smooth(0.9, 1.4, height));
}

export function addTerrain(scene) {
  const geometry = new THREE.PlaneGeometry(SIZE, SIZE, CELLS, CELLS).rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const paths = new Float32Array(position.count);

  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    const height = ground(x, z);
    position.setY(i, height);
    colorAt(x, z, height).toArray(colors, i * 3);
    paths[i] = pathAt(x, z, height);
  }
  geometry.setAttribute('tone', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('path', new THREE.BufferAttribute(paths, 1));
  geometry.computeVertexNormals();

  const soil = relief(grainRelief, 0.5, 0.9);
  const gravel = relief(cobbleRelief, 0.85, 0.4);
  const path = attribute('path', 'float');
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.96 });
  const detail = mix(soil.height.mul(1.3).add(0.35), gravel.height.mul(0.6).add(0.68), path);
  const albedo = attribute('tone', 'vec3').mul(detail);
  material.colorNode = albedo;
  material.emissiveNode = lampLight(albedo);
  material.normalNode = toView(mix(soil.normal, gravel.normal, path));
  addMesh(scene, geometry, material);
}
