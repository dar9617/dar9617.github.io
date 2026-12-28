// The office: two glass towers with rounded corners, some rooms still lit at night.
import * as THREE from '../../vendor/three.js';
import { SITES } from './land.js';
import { addGroup, addMesh, raised, roundedBox, roundedRect, scatter } from './build.js';
import { lampGlass, mood, painted, surface } from './materials.js';

const { float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } = THREE.tsl;

const FLOOR_HEIGHT = 0.92;
const BAY = 0.42; // metres between fins
const TOWERS = [
  { x: 0, z: 0, y: 0.3, width: 3.4, radius: 0.85, floors: 4 },
  { x: 0.25, z: -0.2, y: 4.15, width: 2.6, radius: 0.75, floors: 4 },
];

/** Glass with rooms behind it. `uv` counts bays across and floors up. */
function createGlass() {
  const room = floor(uv());
  const inside = fract(uv());
  const chance = hash(room.x.add(room.y.mul(131)).add(7));
  const isLit = step(0.45, chance).mul(mood.lamp);
  const warmth = mix(vec3(1, 0.62, 0.28), vec3(1, 0.83, 0.58), fract(chance.mul(17)));
  const ceilingGlow = smoothstep(0, 1, inside.y).mul(0.7).add(0.3);
  const desks = smoothstep(0.24, 0.27, inside.y.add(hash(room.x.mul(3).add(room.y)).mul(0.12)))
    .mul(0.75)
    .add(0.25);

  const material = new THREE.MeshStandardNodeMaterial({ metalness: 0.75, side: THREE.DoubleSide });
  material.colorNode = mix(vec3(0.2, 0.33, 0.38), vec3(0.28, 0.42, 0.46), chance);
  material.roughnessNode = float(0.08).add(chance.mul(0.06));
  material.emissiveNode = warmth.mul(ceilingGlow).mul(desks).mul(isLit).mul(0.75);
  return material;
}

const outlineOf = ({ width, radius }) => roundedRect(new THREE.Shape(), { width, height: width, radius });

/** Points around the tower, one per bay, with the direction each one faces. */
function bays(tower) {
  const outline = outlineOf(tower);
  const count = Math.round(outline.getLength() / BAY);
  return Array.from({ length: count + 1 }, (_, i) => {
    const at = outline.getPointAt((i / count) % 1);
    const along = outline.getTangentAt((i / count) % 1);
    return { x: at.x, z: -at.y, turn: Math.atan2(along.y, along.x) };
  });
}

function createCurtainWall(tower) {
  const outline = outlineOf(tower);
  const count = Math.round(outline.getLength() / BAY);
  const steps = count * 4;
  const height = tower.floors * FLOOR_HEIGHT;
  const wall = new THREE.PlaneGeometry(1, height, steps, 1).translate(0, height / 2, 0);
  const position = wall.attributes.position;
  const coordinates = wall.attributes.uv;
  for (let i = 0; i < position.count; i++) {
    const share = (i % (steps + 1)) / steps;
    const at = outline.getPointAt(share % 1);
    position.setX(i, at.x);
    position.setZ(i, -at.y);
    coordinates.setXY(i, share * count, (position.getY(i) / height) * tower.floors);
  }
  wall.computeVertexNormals();
  return wall;
}

function addTower(office, tower, glass) {
  const group = addGroup(office, tower);
  const concrete = surface('plaster', '#cfc8bd');
  const aluminium = painted('#b9b4aa', { metalness: 0.7, roughness: 0.4 });
  const height = tower.floors * FLOOR_HEIGHT;

  addMesh(group, createCurtainWall(tower), glass);
  for (let level = 0; level <= tower.floors; level++) {
    const isRoof = level === tower.floors;
    const slab = { width: tower.width + (isRoof ? 0.3 : 0.14), radius: tower.radius + 0.07 };
    addMesh(group, raised(outlineOf(slab), isRoof ? 0.18 : 0.11, 0.03), concrete, [
      0,
      level * FLOOR_HEIGHT - 0.05,
      0,
    ]);
  }
  const fins = bays(tower).map(({ x, z, turn }) => ({ position: [x, height / 2, z], turn: [0, turn, 0] }));
  scatter(group, new THREE.BoxGeometry(0.035, height, 0.13), aluminium, fins);
}

function addRoofGarden(office) {
  const leaves = [];
  for (let i = 0; i < 420; i++) {
    const angle = i * 2.4;
    const along = ((i % 60) / 60 - 0.5) * 2.5;
    leaves.push({
      position: [-1.32 + Math.cos(angle) * 0.13, 4.2 + (i % 7) * 0.035, along],
      turn: [angle, angle * 1.7, 0],
      size: [0.07, 0.012, 0.045],
      color: i % 3 ? '#4d7a35' : '#79964a',
    });
  }
  scatter(office, new THREE.SphereGeometry(1, 8, 6), painted('#ffffff', { roughness: 0.6 }), leaves);
}

export function addOffice(scene) {
  const office = addGroup(scene, SITES.office, 0.35);
  const metal = surface('metal', '#4a4744');
  const glass = createGlass();

  addMesh(
    office,
    raised(outlineOf({ width: 4.5, radius: 1 }), 0.3, 0.05),
    surface('plaster', '#a59c90'),
    [0, 0, 0],
  );
  for (const tower of TOWERS) addTower(office, tower, glass);
  addRoofGarden(office);

  // Entrance, with a curved canopy and downlights
  const door = painted('#1d2a30', { roughness: 0.1, clearcoat: 1 });
  addMesh(office, roundedBox(1.2, 1.35, 0.12, 0.04), door, [0, 0.98, 1.72]);
  for (const x of [-0.6, 0, 0.6]) addMesh(office, roundedBox(0.04, 1.4, 0.16, 0.015), metal, [x, 0.98, 1.73]);
  addMesh(
    office,
    raised(roundedRect(new THREE.Shape(), { width: 1.9, height: 1.1, radius: 0.35 }), 0.1, 0.03),
    metal,
    [0, 1.72, 2.1],
  );
  for (const x of [-0.55, 0, 0.55])
    addMesh(office, new THREE.SphereGeometry(0.05, 14, 10), lampGlass, [x, 1.72, 2.35], { shadow: false });

  addMesh(office, new THREE.CylinderGeometry(0.015, 0.035, 1.6, 10), metal, [0.7, 8.7, -0.6]);
  const beacon = new THREE.MeshStandardMaterial({
    color: '#ff5437',
    emissive: '#ff3a1f',
    emissiveIntensity: 3,
  });
  addMesh(office, new THREE.SphereGeometry(0.06, 12, 10), beacon, [0.7, 9.5, -0.6], { shadow: false });
}
