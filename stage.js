// Camera, light and the scroll choreography.
import * as T from './vendor/three.js';
import { createInstrument } from './device.js';

const DISTANCE = 9, TAN = Math.tan(14 * Math.PI / 180); // 28° lens
// One pose per chapter: x and y as a share of the visible half-width and half-height.
const WIDE = [
  { x: .30, y: -.16, size: 1.06, rx: -.30, ry: -.55, rz: .10, apart: 0 },
  { x: .40, y: -.02, size: .78, rx: .42, ry: -.92, rz: .06, apart: 1 },
  { x: -.42, y: .0, size: 1.0, rx: -.10, ry: .32, rz: -.03, apart: 0 },
  { x: .44, y: .0, size: .98, rx: .22, ry: 2.75, rz: .10, apart: .16 },
  { x: 0, y: 0, size: 1, rx: 0, ry: Math.PI * 2, rz: 0, apart: 0 },
];
const TALL = WIDE.map((p, i) => i === 4 ? p : { ...p, x: [.02, .05, 0, .05][i], y: [-.08, .42, .46, .46][i], size: [.62, .40, .56, .54][i] });
const ease = t => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

export async function createStage(canvas, screenCanvas) {
  const renderer = new T.WebGPURenderer({ canvas, antialias: true, alpha: true });
  await renderer.init();
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;

  const scene = new T.Scene();
  scene.environment = new T.PMREMGenerator(renderer).fromScene(new T.RoomEnvironment(), .03).texture;
  scene.environmentIntensity = .75;
  const camera = new T.PerspectiveCamera(28, 1, .05, 40);
  camera.position.z = DISTANCE;
  const key = new T.DirectionalLight('#fff4e8', 2.6);
  key.position.set(-3, 5, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 });
  key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .02;
  const rim = new T.DirectionalLight('#8f86ff', 2.2);
  rim.position.set(5, 1, -4);
  scene.add(key, rim);

  const instrument = createInstrument(screenCanvas);
  const { root, screen } = instrument;
  scene.add(root);
  let aspect = 1;

  return {
    resize() {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      camera.aspect = aspect = w / h;
      camera.updateProjectionMatrix();
    },
    /** at: 0 to 4 through the chapters; dive: 0 to 1 into the screen */
    draw({ at, dive, seconds, look, frequency, amplitude }) {
      const poses = aspect > 1 ? WIDE : TALL;
      const i = Math.min(3, Math.floor(at)), t = ease(at - i), [a, b] = [poses[i], poses[i + 1]];
      const p = k => mix(a[k], b[k], t);
      instrument.pose(p('apart'), frequency, amplitude);
      instrument.picture.needsUpdate = true;

      const halfH = DISTANCE * TAN, halfW = halfH * aspect;
      const fit = at > 3 ? Math.min(1, halfW * 2 / 3.9) : 1;
      const size = p('size') * mix(1, fit, at > 3 ? t : 0) * (aspect > 1 ? Math.min(1, aspect / 1.5) : 1);
      const calm = 1 - Math.max(0, at - 3);
      root.scale.setScalar(size);
      root.rotation.set(p('rx') + (Math.sin(seconds * .7) * .02 + look.y * .10) * calm, p('ry') + (Math.sin(seconds * .5) * .035 + look.x * .16) * calm, p('rz'));
      root.position.set(p('x') * halfW, p('y') * halfH + Math.sin(seconds * .9) * .03 * calm, 0);

      if (at >= 4 || dive > 0) {
        // Close in geometrically, so the speed feels even, until the screen covers the view.
        const near = Math.min(screen.h, screen.w / aspect) * size / (2 * TAN) * .985;
        const start = DISTANCE - instrument.screenZ() * size;
        const away = start * (near / start) ** ease(dive);
        const centred = Math.min(1, ease(Math.min(1, dive * 1.6)));
        root.position.set(-screen.x * size * centred, -screen.y * size * centred, DISTANCE - away - instrument.screenZ() * size);
      }
      renderer.render(scene, camera);
    },
  };
}
