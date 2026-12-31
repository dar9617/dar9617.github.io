// The camera, the tiles, and which figure they form at each point of the page.
import * as THREE from '../../vendor/three.js';
import { FIGURES } from './figures/index.js';
import { fragment, vertex } from './shaders.js';
import { coverWithTiles } from './tiling.js';

const TILES_WIDE = 256; // a row in the textures
const TILES = { wide: TILES_WIDE * 144, upright: TILES_WIDE * 80 }; // phones get fewer
const FORMATIONS = 6; // see shaders.js
const LENS = 30; // degrees
const DISTANCE = 9;
const MAX_SHARPNESS = 1.75;
const SHUTTER = 0.045; // seconds, as in shaders.js
const FIGURE_HEIGHT = 2; // in the figures' own units
const UPRIGHT = { y: 0.165, tall: 0.33, wide: 0.84 }; // above the text on phones
const WIDEST = { beside: 0.43, alone: 0.8 }; // parts of the view a figure may fill

const { clamp, lerp } = THREE.MathUtils;

function floatTexture(data, width) {
  const height = data.length / 4 / width;
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return texture;
}

/** Builds a figure and everything the shader needs to know about it. */
function createMould(name, count) {
  const { Figure, place } = FIGURES[name];
  const figure = new Figure();
  figure.animate(0);
  const shapes = figure.shapes();
  const { places, colours, normals, spacing } = coverWithTiles(shapes, count);
  return {
    figure,
    place,
    uniforms: {
      places: floatTexture(places, TILES_WIDE),
      colours: floatTexture(colours, TILES_WIDE),
      normals: floatTexture(normals, TILES_WIDE),
      poses: floatTexture(new Float32Array(shapes.length * 16), 4),
      spacing,
      centre: figure.root.position,
      scale: 1,
    },
  };
}

function createTiles(count, uniforms) {
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.BoxGeometry());
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    defines: { TILES_WIDE },
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  const tiles = new THREE.Mesh(geometry, material);
  tiles.frustumCulled = false; // the shader decides where the tiles are
  return tiles;
}

/** `names` lists the figure of each chapter, in the order they are read. */
export async function createStage(canvas, names) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(LENS, 1, 0.1, 60);
  const count = innerWidth < innerHeight ? TILES.upright : TILES.wide;

  const moulds = new Map();
  for (const name of new Set(names)) {
    moulds.set(name, createMould(name, count));
    await new Promise(requestAnimationFrame); // keeps the page responsive meanwhile
  }

  const uniforms = {
    leaving: { value: null },
    coming: { value: null },
    change: { value: 0 },
    changeTrail: { value: 0 },
    formation: { value: 0 },
    seconds: { value: 0 },
    view: { value: new THREE.Vector2(1, 1) },
    pointer: { value: new THREE.Vector3() },
    shock: { value: new THREE.Vector3(0, 0, 99) },
  };
  scene.add(createTiles(count, uniforms));

  const view = uniforms.view.value;
  const last = { from: 0, change: 0, seconds: 0 };

  /** Poses a figure. `away` runs from -1, still to come, over 0, being read, to 1, gone. */
  function pose(name, { away, scrolled, seconds, pointer }) {
    const { figure, place, uniforms: mould } = moulds.get(name);
    const { x, y, tall, width, turn } = place;
    const { root } = figure;
    const isUpright = view.x < view.y;
    const room = isUpright ? UPRIGHT.wide : x ? WIDEST.beside : WIDEST.alone;
    const height = Math.min(view.y * (isUpright ? UPRIGHT.tall : tall), (view.x * room) / width);

    // Text would run over a figure that stands still above it, so there it scrolls along.
    if (isUpright) root.position.set(0, view.y * (UPRIGHT.y + scrolled), 0);
    else if (!x) root.position.set(0, view.y * (y + scrolled), 0);
    else root.position.set(x * view.x, view.y * y, 0);
    root.rotation.set(
      0.12 + pointer.y * 0.5,
      turn + pointer.x * 0.9 + Math.sin(seconds * 0.55) * 0.3 + away * 2.4,
      0,
    );
    mould.scale = height / FIGURE_HEIGHT;
    root.scale.setScalar(mould.scale);

    figure.animate(seconds);
    figure.poses(mould.poses.image.data);
    mould.poses.needsUpdate = true;
    return mould;
  }

  return {
    resize() {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_SHARPNESS));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      view.y = 2 * DISTANCE * Math.tan((LENS * Math.PI) / 360);
      view.x = view.y * camera.aspect;
    },

    /**
     * `at` runs through the chapters and `length` is the height, in screens, of the one being read.
     * `arrival` runs from 0 to 1 once, while the first figure forms. `pointer` is -0.5 to 0.5 on both
     * axes, with a `strength`; `shock` is where and when, in seconds, the reader last clicked.
     */
    draw({ at, length, arrival, seconds, pointer, shock }) {
      const from = Math.min(names.length - 1, Math.floor(at));
      const read = at - from;
      const isArriving = arrival < 1;
      // A figure stays whole while its chapter is read, and makes way as the next comes into view.
      const change = isArriving ? lerp(0.5, 1, arrival) : clamp((0.95 - (1 - read) * length) / 0.85, 0, 1);
      const next = isArriving ? from : Math.min(names.length - 1, from + 1);

      const moment = { seconds, pointer };
      uniforms.leaving.value = pose(names[from], { ...moment, away: 0, scrolled: read * length });
      uniforms.coming.value = uniforms.leaving.value;
      if (next !== from) {
        uniforms.coming.value = pose(names[next], {
          ...moment,
          away: change - 1,
          scrolled: (read - 1) * length,
        });
      }

      const elapsed = Math.max(0.001, seconds - last.seconds);
      const speed = last.from === from ? (change - last.change) / elapsed : 0;
      Object.assign(last, { from, change, seconds });
      uniforms.change.value = change;
      uniforms.changeTrail.value = clamp(speed, -3, 3) * SHUTTER;
      uniforms.formation.value = isArriving ? 2 : from % FORMATIONS;
      uniforms.seconds.value = seconds;
      uniforms.pointer.value.set(pointer.x * view.x, -pointer.y * view.y, pointer.strength);
      uniforms.shock.value.set(shock.x * view.x, -shock.y * view.y, seconds - shock.seconds);

      // In the middle of a change the lens widens and the camera banks, as if pulled along.
      const pull = Math.sin(change * Math.PI) ** 2;
      camera.fov = LENS + pull * 26;
      camera.position.set(pointer.x * pull * 2, 0, DISTANCE - pull * 1.5);
      camera.rotation.z = pull * (from % 2 ? -0.35 : 0.35);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
  };
}
