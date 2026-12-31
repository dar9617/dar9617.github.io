// The parts of three.js this site uses, bundled into vendor/three.js so visitors download no more
// than that. After changing this file, with three 0.188 and rolldown installed:
//   npx rolldown tools/three-entry.js --format esm --minify --file vendor/three.js
export {
  BoxGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  ExtrudeGeometry,
  FloatType,
  Group,
  InstancedBufferGeometry,
  LatheGeometry,
  MathUtils,
  Matrix4,
  Mesh,
  Object3D,
  Path,
  PerspectiveCamera,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Triangle,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
