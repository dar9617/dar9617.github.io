// Only what the site uses, bundled into vendor/three.js:
// npx esbuild tools/three-entry.js --bundle --minify --format=esm --outfile=vendor/three.js --alias:three=three/webgpu
export {
  WebGPURenderer, PMREMGenerator, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, Color, Vector3,
  Shape, Path, ExtrudeGeometry, PlaneGeometry, CylinderGeometry, BoxGeometry, TorusGeometry, SphereGeometry,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, SRGBColorSpace, NeutralToneMapping,
  DirectionalLight, PCFShadowMap, FrontSide,
} from 'three/webgpu';
export { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
