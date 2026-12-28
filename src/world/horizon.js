// Everything far away: the sky with its clouds, moon and stars, and the mountains.
import * as THREE from '../../vendor/three.js';
import { noise, smooth } from './land.js';
import { addMesh } from './build.js';
import { mood, relief, toView } from './materials.js';
import { grainRelief } from './textures.js';

const {
  attribute,
  dot,
  floor,
  fract,
  hash,
  length,
  max,
  mix,
  normalize,
  positionLocal,
  pow,
  sin,
  smoothstep,
  texture,
  time,
  vec2,
  vec3,
} = THREE.tsl;

const STAR_CELLS = 150;
const MOON = new THREE.Vector3(-0.1, 0.17, -1).normalize();
const VOLCANO = { x: 38, z: -128, height: 44, reach: 78 };

function createSkyMaterial() {
  const direction = normalize(positionLocal);
  const towardsSun = max(dot(direction, mood.sun), 0);
  const towardsMoon = max(dot(direction, vec3(MOON.x, MOON.y, MOON.z)), 0);
  const day = mood.night.oneMinus();

  // Clouds: noise on a flat ceiling, lit from the side the sun is on
  const ceiling = direction.xz
    .div(max(direction.y, 0).add(0.16))
    .mul(0.09)
    .add(vec2(time.mul(0.0006), 0));
  const cloudAt = (at) =>
    texture(grainRelief, at)
      .z.mul(0.62)
      .add(texture(grainRelief, at.mul(3.1)).z.mul(0.38));
  const thickness = smoothstep(0.47, 0.64, cloudAt(ceiling));
  const lit = thickness
    .sub(smoothstep(0.47, 0.64, cloudAt(ceiling.add(mood.sun.xz.mul(0.02)))))
    .mul(0.8)
    .add(0.62);
  const cover = thickness.mul(smoothstep(0.02, 0.22, direction.y)).mul(0.85);
  const cloudColor = mix(mood.horizon, mood.light, lit.clamp(0, 1)).mul(mix(1, 0.32, mood.night));

  const cell = direction.mul(STAR_CELLS);
  const chance = hash(dot(floor(cell), vec3(1, 157, 311)).add(90000));
  const point = smoothstep(0.32, 0.02, length(fract(cell).sub(0.5)));
  const twinkle = sin(time.mul(1.5).add(chance.mul(9000)))
    .mul(0.3)
    .add(0.8);
  const stars = point
    .mul(smoothstep(0.985, 0.995, chance))
    .mul(twinkle)
    .mul(mood.night);

  const craters = texture(grainRelief, direction.xy.mul(3)).z.mul(0.5).add(0.7);
  const moon = smoothstep(0.9997, 0.99978, towardsMoon).mul(craters).mul(1.9);
  const moonHaze = pow(towardsMoon, 500).mul(0.3).add(pow(towardsMoon, 24).mul(0.06));
  const sunHaze = pow(towardsSun, 90).mul(0.6).add(pow(towardsSun, 8).mul(0.22));
  const sun = smoothstep(0.9991, 0.9995, towardsSun).mul(5);

  const air = mix(mood.horizon, mood.zenith, pow(smoothstep(-0.02, 0.6, direction.y), 0.8))
    .add(mood.light.mul(sunHaze.add(sun)).mul(day))
    .add(vec3(1, 0.96, 0.88).mul(stars));
  const sky = mix(air, cloudColor, cover).add(
    vec3(0.75, 0.85, 1).mul(moon.mul(cover.oneMinus()).add(moonHaze)).mul(mood.night),
  );
  const groundBounce = mix(mood.horizon.mul(0.3), vec3(0.12, 0.14, 0.06).mul(mood.light), 0.6);

  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  material.colorNode = mix(sky, groundBounce, smoothstep(-0.02, -0.12, direction.y));
  return material;
}

/** Sharp crests and eroded gullies, from 0 to 1. */
function ridges(x, z) {
  let [sum, weight, scale, previous] = [0, 0.5, 0.03, 1];
  for (let octave = 0; octave < 6; octave++) {
    const crest = (1 - Math.abs(noise(x * scale + octave * 17, z * scale) * 2 - 1)) ** 2;
    sum += crest * weight * previous;
    previous = crest;
    weight *= 0.5;
    scale *= 2.1;
  }
  return sum;
}

function mountainHeight(x, z) {
  const rough = ridges(x, z);
  const distance = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  const slope = Math.max(0, 1 - distance / VOLCANO.reach);
  const crater = 5 * smooth(6, 0, distance);
  const cone =
    VOLCANO.height * slope ** 1.9 - crater + rough * 12 * smooth(1, 0.4, slope) * smooth(0, 0.25, slope);
  const range = rough * 17 * smooth(-88, -120, z) * smooth(0.25, 0.7, noise(x * 0.016 + 3, 2));
  return Math.max(cone, range) - 1.5;
}

function addMountains(scene) {
  const geometry = new THREE.PlaneGeometry(400, 160, 300, 130).rotateX(-Math.PI / 2).translate(0, 0, -120);
  const position = geometry.attributes.position;
  const tones = new Float32Array(position.count * 3);
  const [forest, rock, ash] = ['#33492b', '#5a5148', '#77706b'].map((hex) => new THREE.Color(hex));
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    const height = mountainHeight(x, z);
    position.setY(i, height);
    const wildness = (noise(x * 0.2, z * 0.2) - 0.5) * 12;
    forest
      .clone()
      .lerp(rock, smooth(12, 24, height + wildness))
      .lerp(ash, smooth(28, 40, height + wildness))
      .toArray(tones, i * 3);
  }
  geometry.setAttribute('tone', new THREE.BufferAttribute(tones, 3));
  geometry.computeVertexNormals();

  const { normal, height } = relief(grainRelief, 0.05, 1);
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 1 });
  material.colorNode = attribute('tone', 'vec3').mul(height.add(0.5));
  material.normalNode = toView(normal);
  addMesh(scene, geometry, material, [0, 0, 0], { shadow: false });
}

/** Returns the sky on its own as well, for the reflections. */
export function addHorizon(scene) {
  const material = createSkyMaterial();
  const geometry = new THREE.SphereGeometry(220, 48, 32);
  addMesh(scene, geometry, material, [0, 0, 0], { shadow: false }).renderOrder = -1;
  addMountains(scene);

  const skyScene = new THREE.Scene();
  addMesh(skyScene, geometry, material, [0, 0, 0], { shadow: false });
  return { skyScene };
}
