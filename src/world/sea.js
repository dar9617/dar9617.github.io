import * as THREE from '../../vendor/three.js';
import { ground } from './land.js';
import { addMesh } from './build.js';
import { mood, toView } from './materials.js';
import { grainRelief } from './textures.js';

const { clamp, color, max, mix, normalize, positionWorld, sin, smoothstep, texture, time, vec2, vec3 } =
  THREE.tsl;

const MAP_SIZE = 72; // metres covered by the depth map
const MAP_CELLS = 256;
const DEEPEST = 3;
const HIGHEST = 1;

/** The sea bed as a texture, so the water knows where it is shallow and where to foam. */
function createDepthMap() {
  const bytes = new Uint8Array(MAP_CELLS * MAP_CELLS);
  const toMetres = (cell) => (cell / (MAP_CELLS - 1) - 0.5) * MAP_SIZE;
  for (let row = 0; row < MAP_CELLS; row++) {
    for (let column = 0; column < MAP_CELLS; column++) {
      const share = (ground(toMetres(column), toMetres(row)) + DEEPEST) / (DEEPEST + HIGHEST);
      bytes[row * MAP_CELLS + column] = Math.max(0, Math.min(1, share)) * 255;
    }
  }
  const map = new THREE.DataTexture(bytes, MAP_CELLS, MAP_CELLS, THREE.RedFormat);
  map.minFilter = THREE.LinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** Two layers of ripples sliding over each other. */
function ripples(at) {
  const layer = (scale, x, z) => texture(grainRelief, at.mul(scale).add(vec2(time.mul(x), time.mul(z))));
  const [broad, fine] = [layer(0.035, 0.006, 0.004), layer(0.11, -0.012, 0.009)];
  const slope = broad.xy.add(fine.xy).sub(1);
  return {
    normal: normalize(vec3(slope.x.mul(0.22), 1, slope.y.mul(0.22))),
    height: broad.z.add(fine.z).mul(0.5),
  };
}

export function addSea(scene) {
  const at = positionWorld.xz;
  const bed = texture(createDepthMap(), clamp(at.div(MAP_SIZE).add(0.5), 0, 1)).r;
  const depth = bed
    .mul(DEEPEST + HIGHEST)
    .sub(DEEPEST)
    .negate();
  const { normal, height } = ripples(at);

  // Foam: a torn edge at the beach, and thinner lines rolling in
  const lace = texture(grainRelief, at.mul(0.22).add(vec2(time.mul(0.01), 0))).z;
  const swash = sin(time.mul(0.7).add(height.mul(9))).mul(0.1);
  const shore = depth.add(swash).add(lace.sub(0.5).mul(0.7));
  const line = smoothstep(0.75, 1, sin(shore.mul(5).add(time.mul(0.8)))).mul(smoothstep(1.7, 0.4, shore));
  const foam = max(smoothstep(0.26, 0.02, shore), line.mul(0.6)).mul(smoothstep(0.32, 0.6, lace));

  const shallow = mix(color('#5fb9a6'), color('#1f7f8f'), smoothstep(0.1, 1.5, depth));
  const body = mix(shallow, color('#0b3f5e'), smoothstep(1.3, 2.9, depth));

  const material = new THREE.MeshStandardNodeMaterial({ transparent: true });
  material.colorNode = mix(body, vec3(0.92, 0.95, 0.95), foam);
  material.roughnessNode = mix(0.13, 0.9, foam);
  material.normalNode = toView(normal);
  material.opacityNode = max(smoothstep(-0.05, 0.7, depth).mul(0.55).add(0.42), foam);
  material.emissiveNode = body.mul(mood.light).mul(0.05);
  const sea = addMesh(scene, new THREE.CircleGeometry(230, 64).rotateX(-Math.PI / 2), material, [0, 0, 0]);
  sea.castShadow = false;
}
