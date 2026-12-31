// Covers a figure with tiles: every shape gets a skin of small cubes on a neat grid of its own.
import * as THREE from '../../vendor/three.js';

const COVERAGE = 7; // darts thrown for each tile, so that no place is missed
const FILL = 0.86; // the share of the tiles that forms the figure; the rest floats around it
const GRID = 1024; // cells along an axis, more than any shape needs

/** Calls `visit` for the corners, the normal and the area of every triangle. */
function eachTriangle(geometry, visit) {
  const { position } = geometry.attributes;
  const { index } = geometry;
  const triangle = new THREE.Triangle();
  const normal = new THREE.Vector3();
  const corners = index?.count ?? position.count;
  const corner = (at) => (index ? index.getX(at) : at);
  for (let at = 0; at < corners; at += 3) {
    triangle.setFromAttributeAndIndices(position, corner(at), corner(at + 1), corner(at + 2));
    visit(triangle, triangle.getNormal(normal), triangle.getArea());
  }
}

function areaOf(shapes) {
  const known = new Map(); // copies share their geometry
  return shapes.reduce((sum, { geometry }) => {
    if (!known.has(geometry)) {
      let area = 0;
      eachTriangle(geometry, (_, __, size) => (area += size));
      known.set(geometry, area);
    }
    return sum + known.get(geometry);
  }, 0);
}

/** The places and normals of the tiles on one geometry. */
function skin(geometry, spacing) {
  const tiles = new Map();
  const point = new THREE.Vector3();
  eachTriangle(geometry, ({ a, b, c }, normal, area) => {
    const darts = Math.floor((area / spacing ** 2) * COVERAGE + Math.random());
    for (let dart = 0; dart < darts; dart++) {
      let [u, v] = [Math.random(), Math.random()];
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      point
        .copy(a)
        .multiplyScalar(1 - u - v)
        .addScaledVector(b, u)
        .addScaledVector(c, v);
      const [x, y, z] = point.divideScalar(spacing).round().toArray();
      const key = ((x + GRID / 2) * GRID + y + GRID / 2) * GRID + z + GRID / 2;
      if (!tiles.has(key)) {
        tiles.set(key, { place: [x * spacing, y * spacing, z * spacing], normal: normal.toArray() });
      }
    }
  });
  return [...tiles.values()];
}

function colourAt({ colours, bottom, top }, height, target) {
  const place = THREE.MathUtils.clamp((height - bottom) / (top - bottom), 0, 1) * (colours.length - 1);
  const stop = Math.min(Math.floor(place), Math.max(0, colours.length - 2));
  return target.set(colours[stop]).lerp(new THREE.Color(colours[stop + 1] ?? colours[stop]), place - stop);
}

/**
 * Covers `shapes` with at most `count` tiles, as fine as that allows. The result is ready for textures of
 * four values a tile: `places` holds x, y, z and the shape it belongs to, or -1 when it floats freely;
 * `colours` red, green, blue and glow; `normals` the direction the surface faces.
 */
export function coverWithTiles(shapes, count) {
  let spacing = Math.sqrt(areaOf(shapes) / (count * FILL));
  let skins;
  let total = Infinity;
  while (total > count * FILL) {
    skins = new Map();
    for (const { geometry } of shapes) {
      if (!skins.has(geometry)) skins.set(geometry, skin(geometry, spacing));
    }
    total = shapes.reduce((sum, { geometry }) => sum + skins.get(geometry).length, 0);
    if (total > count * FILL) spacing *= Math.sqrt(total / (count * FILL)) * 1.02;
  }

  const [places, colours, normals] = [0, 1, 2].map(() => new Float32Array(count * 4));
  const colour = new THREE.Color();
  let tile = 0;
  shapes.forEach(({ geometry, paint }, shape) => {
    for (const { place, normal } of skins.get(geometry)) {
      if (Math.random() > paint.density) continue;
      places.set([...place, shape], tile * 4);
      colours.set([...colourAt(paint, place[1], colour).toArray(), paint.glow], tile * 4);
      normals.set(normal, tile * 4);
      tile++;
    }
  });
  const used = tile;
  for (; tile < count; tile++) {
    // Loose tiles take the colour of any other.
    const twin = Math.floor(Math.random() * used) * 4;
    places[tile * 4 + 3] = -1;
    colours.set(colours.subarray(twin, twin + 4), tile * 4);
  }
  return { places, colours, normals, spacing };
}
