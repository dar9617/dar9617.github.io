// Small helpers for modelling in code.
import * as THREE from '../../vendor/three.js';

/** A seeded generator, so the island looks the same on every visit. */
export function createRandom(seed) {
  let state = seed;
  const next = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  return { next, between: (min, max) => min + next() * (max - min) };
}

export function addMesh(parent, geometry, material, [x, y, z] = [0, 0, 0], { shadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

export function addGroup(parent, { x, y, z }, turn = 0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = turn;
  parent.add(group);
  return group;
}

export const roundedBox = (width, height, depth, radius = 0.08) =>
  new THREE.RoundedBoxGeometry(width, height, depth, 3, radius);

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

/**
 * Draws many copies of one geometry in a single call.
 * Each place holds a position and, optionally, `turn` ([x, y, z] in radians),
 * `size` (a number or [x, y, z]) and `color`; or a ready-made `matrix`.
 */
export function scatter(
  parent,
  geometry,
  material,
  places,
  { castShadow = true, receiveShadow = true } = {},
) {
  const mesh = new THREE.InstancedMesh(geometry, material, places.length);
  dummy.rotation.order = 'YXZ';
  places.forEach(({ matrix, position, turn = [0, 0, 0], size = 1, color }, index) => {
    if (!matrix) {
      dummy.position.set(...position);
      dummy.rotation.set(...turn);
      if (Array.isArray(size)) dummy.scale.set(...size);
      else dummy.scale.setScalar(size);
      dummy.updateMatrix();
    }
    mesh.setMatrixAt(index, matrix ?? dummy.matrix);
    if (color) mesh.setColorAt(index, tint.set(color));
  });
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

/** A rounded rectangle, centred on x and y, drawn into a shape or a hole. */
export function roundedRect(path, { x = 0, y = 0, width, height, radius }) {
  const [left, right] = [x - width / 2, x + width / 2];
  const [bottom, top] = [y - height / 2, y + height / 2];
  path.moveTo(left + radius, bottom);
  path.lineTo(right - radius, bottom).quadraticCurveTo(right, bottom, right, bottom + radius);
  path.lineTo(right, top - radius).quadraticCurveTo(right, top, right - radius, top);
  path.lineTo(left + radius, top).quadraticCurveTo(left, top, left, top - radius);
  path.lineTo(left, bottom + radius).quadraticCurveTo(left, bottom, left + radius, bottom);
  return path;
}

/** A shape on the ground, raised by `height`, with soft edges. */
export const raised = (shape, height, bevel = 0.04) =>
  new THREE.ExtrudeGeometry(shape, {
    depth: height - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 24,
  })
    .translate(0, 0, bevel)
    .rotateX(-Math.PI / 2);

/** A texture painted on a 2D canvas. */
export function paintTexture(width, height, paint) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  paint(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const MERGEABLE = 'normal,position,uv';

/**
 * Joins every mesh under `root` that shares a material into one, so a house made of hundreds of
 * parts costs a handful of draw calls. Only for parts that never move relative to `root`;
 * groups marked `userData.moves` are left alone.
 */
export function mergeParts(root) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const batches = new Map();

  const collect = (object) => {
    if (object !== root && object.userData.moves) return;
    const attributes = Object.keys(object.geometry?.attributes ?? {})
      .sort()
      .join();
    if (object.isMesh && !object.isInstancedMesh && !object.renderOrder && attributes === MERGEABLE) {
      const key = `${object.material.uuid} ${object.castShadow}`;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(object);
    }
    object.children.forEach(collect);
  };
  collect(root);

  for (const parts of batches.values()) {
    if (parts.length < 2) continue;
    const geometries = parts.map(({ geometry, matrixWorld }) => {
      const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      return flat.applyMatrix4(matrixWorld).applyMatrix4(toRoot);
    });
    const [{ material, castShadow }] = parts;
    parts.forEach((part) => part.removeFromParent());
    addMesh(root, THREE.mergeGeometries(geometries), material, [0, 0, 0], { shadow: castShadow });
  }
}
