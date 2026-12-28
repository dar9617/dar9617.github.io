// Renderer, lights and camera. Knows where to look; main.js decides when.
import * as THREE from '../vendor/three.js';
import { createInstrument } from './instrument/index.js';
import { createIsland, obstacles } from './world/index.js';
import { SITES } from './world/land.js';
import { mood } from './world/materials.js';

const {
  cameraPosition,
  dot,
  exp,
  fog,
  length,
  max,
  mix,
  normalize,
  pass,
  positionWorld,
  pow,
  saturation,
  screenUV,
  smoothstep,
} = THREE.tsl;

const LENS = { wide: 32, tall: 50 }; // degrees; tall screens need a wider view
const INSTRUMENT = new THREE.Vector3(SITES.instrument.x, SITES.instrument.y + 1.75, SITES.instrument.z);

/**
 * One shot per chapter. `shift` slides the subject aside for the text:
 * horizontally on wide screens, upwards on tall ones, as a share of the view.
 * `room` is the aspect ratio the shot was composed for, `tall` how far to step back on tall screens.
 */
const SHOTS = [
  {
    from: [0, 8.5, 42],
    to: [0, 4.2, 0],
    shift: [0, 0.12],
    turn: [0, -0.35, 0],
    apart: 0,
    room: 1.1,
    tall: 1.5,
  },
  {
    from: [-0.6, 4.3, 9.6],
    to: INSTRUMENT.toArray(),
    shift: [0.2, 0.2],
    turn: [0.36, -0.9, 0.05],
    apart: 1,
    room: 1.35,
    tall: 1.38,
  },
  {
    from: [0.2, 3.7, 7.0],
    to: INSTRUMENT.toArray(),
    shift: [-0.22, 0.24],
    turn: [-0.06, 0.24, -0.02],
    apart: 0,
    room: 1.2,
    tall: 1.3,
  },
  {
    from: [-4.2, 7.8, 11.5],
    to: [-8, 4.6, -10],
    shift: [0.17, 0.2],
    turn: [0, 0, 0],
    apart: 0,
    room: 1.25,
    tall: 1.06,
  },
];
const FOLLOW = { offset: new THREE.Vector3(0, 2.3, 9.6), lookAbove: 2.1 };

const LAMP_COLOR = '#ffa04d';

const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

/** Haze that thickens with distance, thins with height and glows around the sun. */
function createHaze() {
  const ray = positionWorld.sub(cameraPosition);
  const amount = exp(pow(length(ray).mul(0.0068), 2).negate()).oneMinus();
  const thinning = exp(max(positionWorld.y, 0).mul(-0.022));
  const towardsSun = pow(max(dot(normalize(ray), mood.sun), 0), 6).mul(mood.night.oneMinus());
  return fog(mix(mood.horizon, mood.light, towardsSun.mul(0.5)), amount.mul(thinning));
}

/** Contact shadows, glow and a gentle vignette over the rendered scene. */
function createGrade(renderer, scene, camera, { hasOcclusion }) {
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const beauty = scenePass.getTextureNode('output');
  let picture = beauty;
  if (hasOcclusion) {
    const occlusion = THREE.ao(scenePass.getTextureNode('depth'), null, camera);
    occlusion.resolutionScale = 0.5;
    occlusion.radius.value = 0.4;
    picture = beauty.mul(occlusion.getTextureNode().r.mul(0.55).add(0.45));
  }
  const glow = THREE.bloom(beauty, 0.2, 0.7, 1);
  const vignette = smoothstep(0.95, 0.25, length(screenUV.sub(0.5)))
    .mul(0.4)
    .add(0.6);
  pipeline.outputNode = saturation(picture.rgb.add(glow.rgb), 1.14).mul(vignette);
  return { pipeline, glow };
}

export async function createStage(canvas, screenCanvas) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true });
  await renderer.init();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Phones, and browsers without WebGPU, get fewer blades and no contact shadows.
  const isLight = Math.min(innerWidth, innerHeight) < 600 || Boolean(renderer.backend.isWebGLBackend);
  const scene = new THREE.Scene();
  scene.fogNode = createHaze();
  const camera = new THREE.PerspectiveCamera(LENS.wide, 1, 0.1, 400);

  const key = new THREE.DirectionalLight('#ffffff', 3);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(isLight ? 2048 : 4096);
  Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
  key.shadow.normalBias = 0.05;
  key.shadow.bias = -0.0004;
  scene.add(key);

  const island = createIsland(scene, { grassBlades: isLight ? 9000 : 34000 });
  const instrument = createInstrument(screenCanvas);
  instrument.root.scale.setScalar(0.78);
  scene.add(instrument.root);

  const porch = new THREE.PointLight(LAMP_COLOR, 0, 12, 1.8);
  porch.position.set(SITES.house.x, SITES.house.y + 1.9, SITES.house.z + 2.6);
  const lantern = new THREE.PointLight(LAMP_COLOR, 0, 5, 1.6); // keeps the walker readable at night
  scene.add(porch, lantern);

  const { pipeline, glow } = createGrade(renderer, scene, camera, { hasOcclusion: !isLight });
  const reflections = new THREE.PMREMGenerator(renderer);
  let reflected;
  let reflectedSun;

  /** The sky lights the scene and shows in glass and water; redrawn when the hour has moved on. */
  function reflectSky(sun) {
    if (
      reflectedSun &&
      Math.abs(sun.across - reflectedSun.across) + Math.abs(sun.up - reflectedSun.up) < 0.02
    )
      return;
    reflectedSun = sun;
    reflected = reflections.fromScene(island.skyScene, 0, 1, 400, { renderTarget: reflected });
    scene.environment = reflected.texture;
  }

  const eye = new THREE.Vector3();
  const target = new THREE.Vector3();
  const nextEye = new THREE.Vector3();
  const nextTarget = new THREE.Vector3();
  const projected = new THREE.Vector3();
  let width = 1;
  let height = 1;
  let sharpness = isLight ? 1.75 : 1.25;
  let slowFrames = 0;
  let previousSeconds = 0;

  /** Gives up some sharpness when frames keep arriving late, so weaker machines stay smooth. */
  function keepUp(seconds) {
    const elapsed = seconds - previousSeconds;
    previousSeconds = seconds;
    if (elapsed > 1) return; // the tab was away
    slowFrames = Math.max(0, slowFrames + (elapsed > 1 / 48 ? 1 : -1));
    if (slowFrames < 60 || sharpness <= 0.75) return;
    slowFrames = 0;
    sharpness -= 0.25;
    renderer.setPixelRatio(Math.min(devicePixelRatio, sharpness));
  }

  /** How far the camera can back away before it enters a crown or a building; eased, so it never jumps. */
  let clearance = 1;
  function reach(from, offset) {
    let share = 1;
    const isBlocked = () =>
      obstacles.some(({ crown }) => {
        const [x, z] = [from.x + offset.x * share, from.z + offset.z * share];
        return crown && Math.hypot(x - crown.x, z - crown.z) < crown.radius;
      });
    while (share > 0.4 && isBlocked()) share -= 0.05;
    clearance += (share - clearance) * 0.08;
    return clearance;
  }

  /** Fills `outEye` and `outTarget` for a chapter, stepping back on narrow screens. */
  function frameShot(index, walker, yaw, outEye, outTarget) {
    const aspect = width / height;
    if (index < SHOTS.length) {
      const { from, to, room, tall } = SHOTS[index];
      const stepBack = aspect < 1 ? tall : Math.max(1, room / aspect);
      outTarget.fromArray(to);
      outEye.fromArray(from);
      outEye.sub(outTarget).multiplyScalar(stepBack).add(outTarget);
      return;
    }
    outTarget.set(walker.x, walker.y + FOLLOW.lookAbove, walker.z);
    outEye.copy(FOLLOW.offset).applyAxisAngle(camera.up, yaw).multiplyScalar(reach(outTarget, outEye));
    outEye.add(outTarget);
  }

  function light(sky) {
    const day = 1 - sky.night;
    mood.zenith.value.setRGB(...sky.zenith, THREE.SRGBColorSpace);
    mood.horizon.value.setRGB(...sky.horizon, THREE.SRGBColorSpace);
    mood.light.value.setRGB(...sky.light, THREE.SRGBColorSpace);
    mood.night.value = sky.night;
    mood.sun.value.set(sky.sun.across, sky.sun.up, -0.9).normalize();
    reflectSky(sky.sun);

    // The light comes from the camera's side, so faces stay readable even at sunset.
    key.position.set(lerp(sky.sun.across * 34, -20, sky.night), Math.max(0.3, sky.sun.up) * 30 + 7, 32);
    key.color.copy(mood.light.value);
    key.intensity = lerp(1.3, 5.4, day);
    porch.intensity = sky.lamp * 14;
    lantern.intensity = sky.lamp * 5;
    scene.environmentIntensity = lerp(2.1, 1, day);
    renderer.toneMappingExposure = lerp(1.45, 0.98, day);
    glow.strength.value = lerp(0.12, 0.4, sky.night);
  }

  return {
    resize() {
      width = canvas.clientWidth || 1;
      height = canvas.clientHeight || 1;
      renderer.setPixelRatio(Math.min(devicePixelRatio, sharpness));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov = camera.aspect < 1 ? LENS.tall : LENS.wide;
    },

    /** Where a point in the world lands on the page, in CSS pixels. */
    project({ x, y, z }) {
      projected.set(x, y, z).project(camera);
      return { x: ((projected.x + 1) / 2) * width, y: ((1 - projected.y) / 2) * height };
    },

    /** The point on the ground under the pointer, or undefined. */
    pick(clientX, clientY, groundAt) {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((clientX / width) * 2 - 1, 1 - (clientY / height) * 2), camera);
      const { origin, direction } = ray.ray;
      for (let distance = 1; distance < 90; distance += 0.1) {
        const x = origin.x + direction.x * distance;
        const z = origin.z + direction.z * distance;
        if (origin.y + direction.y * distance < groundAt(x, z)) return { x, z };
      }
    },

    /** `at` runs from 0 to 4 through the chapters; at 4 the camera follows the walker. */
    draw({ at, seconds, look, sky, frequency, amplitude, walker, yaw }) {
      keepUp(seconds);
      const index = Math.min(3, Math.floor(at));
      const t = ease(at - index);
      const a = SHOTS[index];
      const b = SHOTS[index + 1] ?? { ...a, shift: [0, 0] };

      frameShot(index, walker, yaw, eye, target);
      frameShot(index + 1, walker, yaw, nextEye, nextTarget);
      eye.lerp(nextEye, t);
      target.lerp(nextTarget, t);
      const parallax = eye.distanceTo(target) * 0.05;
      camera.position.set(eye.x + look.x * parallax, eye.y - look.y * parallax * 0.6, eye.z);
      camera.lookAt(target);

      const isWide = width > height;
      const shift = lerp(a.shift[isWide ? 0 : 1], b.shift[isWide ? 0 : 1], t);
      camera.setViewOffset(
        width,
        height,
        isWide ? -shift * width : 0,
        isWide ? 0 : shift * height,
        width,
        height,
      );

      const pose = (key, i) => lerp(a[key][i], b[key][i], t);
      const { root } = instrument;
      root.position.copy(INSTRUMENT);
      root.position.y += Math.sin(seconds * 0.9) * 0.06;
      root.rotation.set(pose('turn', 0), pose('turn', 1) + Math.sin(seconds * 0.5) * 0.05, pose('turn', 2));
      instrument.update({ apart: lerp(a.apart, b.apart, t), frequency, amplitude });
      island.character.pose(walker, seconds);
      mood.walker.value.set(walker.x, walker.y, walker.z);
      lantern.position.set(walker.x + 0.9, walker.y + 2.1, walker.z + 1.5);

      light(sky);
      island.update(seconds, sky);
      pipeline.render();
    },
  };
}
