// The public hall: broad steps, fluted columns, a copper dome and the flag.
import * as THREE from '../../vendor/three.js';
import { SITES } from './land.js';
import { addGroup, addMesh, raised, roundedBox, roundedRect } from './build.js';
import { lampGlass, painted, surface } from './materials.js';

const { color, mix, positionLocal, sin, smoothstep, time, uv, vec3 } = THREE.tsl;

const marble = surface('marble', '#ddd5c6');
const wall = surface('plaster', '#cfc3ae');
const paving = surface('marble', '#b5aa9a');
const copper = surface('metal', '#4f8577');
const gold = painted('#d8a742', { metalness: 1, roughness: 0.28 });

const COLUMN_HEIGHT = 2.35;
const FLUTES = 18;

/** A shaft that swells slightly in the middle, with grooves running up it. */
function createColumn() {
  const sides = FLUTES * 8;
  const shaft = new THREE.CylinderGeometry(1, 1, COLUMN_HEIGHT, sides, 12, true);
  const position = shaft.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    const up = position.getY(i) / COLUMN_HEIGHT + 0.5;
    const groove = Math.abs(Math.sin((Math.atan2(z, x) * FLUTES) / 2)) ** 0.6;
    const radius = (0.185 - 0.03 * up ** 1.8) * (0.93 + 0.07 * groove);
    position.setX(i, x * radius);
    position.setZ(i, z * radius);
  }
  shaft.computeVertexNormals();
  return shaft;
}

const lathe = (points, sides = 48) =>
  new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    sides,
  );

function addColumns(hall) {
  const shaft = createColumn();
  const foot = lathe([
    [0, 0],
    [0.27, 0],
    [0.27, 0.05],
    [0.24, 0.08],
    [0.25, 0.12],
    [0.19, 0.17],
  ]);
  const capital = lathe([
    [0.16, 0],
    [0.18, 0.03],
    [0.17, 0.06],
    [0.25, 0.15],
    [0.28, 0.19],
    [0.28, 0.24],
    [0, 0.24],
  ]);
  for (let column = 0; column < 6; column++) {
    const x = -2.55 + column * 1.02;
    addMesh(hall, foot, marble, [x, 0.52, 1.65]);
    addMesh(hall, shaft, marble, [x, 1.78, 1.65]);
    addMesh(hall, capital, marble, [x, 2.8, 1.65]);
  }
}

function addPediment(hall) {
  const triangle = (width, height) => {
    const shape = new THREE.Shape();
    shape.moveTo(-width, 0);
    shape.lineTo(width, 0);
    shape.lineTo(0, height);
    return shape;
  };
  const gable = triangle(3.1, 1.15);
  gable.holes.push(
    new THREE.Path(
      [
        [-2.45, 0.14],
        [2.45, 0.14],
        [0, 1.02],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    ),
  );
  const molded = { depth: 0.36, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4 };
  addMesh(hall, new THREE.ExtrudeGeometry(gable, molded), marble, [0, 3.44, 1.7]);
  addMesh(
    hall,
    new THREE.ExtrudeGeometry(triangle(3, 1.08), { depth: 3.4, bevelEnabled: false }),
    wall,
    [0, 3.46, -1.6],
  );
  addMesh(hall, new THREE.TorusGeometry(0.22, 0.035, 12, 40), gold, [0, 3.88, 1.86]);
  addMesh(hall, new THREE.SphereGeometry(0.13, 24, 16), gold, [0, 3.88, 1.82]);

  const roof = surface('clay', '#6d5a50');
  for (const side of [-1, 1]) {
    const slope = addMesh(hall, roundedBox(3.5, 0.07, 4.1, 0.03), roof, [side * 1.6, 4.14, 0.1]);
    slope.rotation.z = -side * 0.355;
  }
}

function addDome(hall) {
  const profile = [];
  for (let i = 0; i <= 28; i++) {
    const angle = (i / 28) * (Math.PI / 2);
    profile.push([Math.cos(angle) * 1.12 + 0.0001, Math.sin(angle) * 1.2]);
  }
  addMesh(hall, new THREE.CylinderGeometry(1.14, 1.2, 0.95, 64), marble, [0, 4.35, -0.6]);
  addMesh(
    hall,
    lathe(
      [
        [1.14, 0],
        [1.26, 0.03],
        [1.26, 0.1],
        [1.14, 0.14],
      ],
      64,
    ),
    marble,
    [0, 4.75, -0.6],
  );
  addMesh(hall, lathe(profile, 64), copper, [0, 4.86, -0.6]);
  for (let rib = 0; rib < 16; rib++) {
    const line = profile.map(([r, y]) => {
      const angle = (rib / 16) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
    });
    addMesh(
      hall,
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 24, 0.025, 6),
      copper,
      [0, 4.86, -0.6],
    );
  }
  addMesh(
    hall,
    lathe(
      [
        [0.2, 0],
        [0.16, 0.1],
        [0.05, 0.16],
        [0.1, 0.28],
        [0.03, 0.36],
        [0, 0.62],
      ],
      24,
    ),
    gold,
    [0, 6.02, -0.6],
  );
}

function addFront(hall) {
  const wood = surface('wood', '#4a2d1c', 'y');
  addMesh(hall, roundedBox(1.16, 1.95, 0.1, 0.03), marble, [0, 1.48, 0.97]);
  for (const side of [-1, 1]) {
    addMesh(hall, roundedBox(0.44, 1.74, 0.08, 0.02), wood, [side * 0.23, 1.39, 1.01]);
    for (const y of [0.9, 1.42, 1.94])
      addMesh(hall, roundedBox(0.3, 0.38, 0.05, 0.02), wood, [side * 0.23, y, 1.04]);
    addMesh(hall, new THREE.CapsuleGeometry(0.07, 0.12, 6, 16), lampGlass, [side * 0.78, 1.85, 1.08], {
      shadow: false,
    });
    for (const x of [1.5, 2.15]) {
      addMesh(hall, roundedBox(0.44, 1.2, 0.07, 0.03), marble, [side * x, 1.65, 0.97]);
      addMesh(
        hall,
        roundedBox(0.32, 1.06, 0.07, 0.02),
        painted('#2c3a40', { roughness: 0.1, clearcoat: 1 }),
        [side * x, 1.65, 0.985],
      );
    }
  }
}

function addFlag(hall) {
  const cloth = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.85 });
  const along = uv().x; // still at the pole, loose at the far end
  const lift = sin(along.mul(7).sub(time.mul(3)))
    .mul(0.03)
    .mul(along);
  const wave = sin(along.mul(6).sub(time.mul(4)))
    .mul(0.13)
    .mul(along);
  cloth.colorNode = mix(vec3(0.88, 0.86, 0.82), color('#b3161f'), smoothstep(0.49, 0.51, uv().y));
  cloth.positionNode = positionLocal.add(vec3(0, lift, wave));
  addMesh(
    hall,
    new THREE.CylinderGeometry(0.03, 0.05, 5.4, 16),
    painted('#d5d2cc', { metalness: 0.6 }),
    [4, 2.6, 2.2],
  );
  addMesh(hall, new THREE.SphereGeometry(0.07, 16, 12), gold, [4, 5.34, 2.2]);
  addMesh(hall, new THREE.PlaneGeometry(1.5, 1, 40, 12), cloth, [4.78, 4.72, 2.2]);
}

export function addHall(scene) {
  const hall = addGroup(scene, SITES.hall);
  for (let step = 0; step < 4; step++) {
    const base = roundedRect(new THREE.Shape(), {
      width: 6.9 - step * 0.3,
      height: 4.9 - step * 0.3,
      radius: 0.12,
    });
    addMesh(hall, raised(base, 0.15, 0.025), paving, [0, -0.06 + step * 0.145, 0]);
  }
  addMesh(hall, roundedBox(5, 2.6, 2.7, 0.03), wall, [0, 1.8, -0.4]);
  addMesh(hall, roundedBox(6, 0.26, 4, 0.03), marble, [0, 3.16, 0]);
  addMesh(hall, roundedBox(6.24, 0.1, 4.24, 0.035), marble, [0, 3.36, 0]);
  addColumns(hall);
  addPediment(hall);
  addDome(hall);
  addFront(hall);
  addFlag(hall);
}
