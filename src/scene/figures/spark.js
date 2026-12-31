// A spark of thought with satellites on their orbits.
import * as THREE from '../../../vendor/three.js';
import { Figure, mesh } from '../figure.js';
import { COLOURS, fade, metal, plastic } from '../paints.js';
import { ball, ring } from '../shapes.js';

/** A sphere pulled into six points along its axes. */
function star(radius) {
  const geometry = new THREE.SphereGeometry(1, 128, 96);
  const { position } = geometry.attributes;
  for (let index = 0; index < position.count; index++) {
    const point = [position.getX(index), position.getY(index), position.getZ(index)];
    const pull = radius / point.reduce((sum, value) => sum + Math.abs(value) ** 0.62, 0) ** (1 / 0.62);
    position.setXYZ(index, ...point.map((value) => value * pull));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export class Spark extends Figure {
  #stars = [];
  #orbits = [];

  constructor() {
    super();
    const dawn = fade([COLOURS.violet, COLOURS.pink, COLOURS.coral, COLOURS.amber], -0.8, 0.8);
    this.#stars.push(
      this.add(mesh(star(1), dawn)),
      this.add(mesh(star(0.34), plastic(COLOURS.mint)), {
        at: [0.72, 0.72, 0.1],
      }),
    );
    const orbitMetal = metal('#cfc6ff');
    for (const [radius, turn, colour] of [
      [0.86, [1.25, 0.35, 0], COLOURS.amber],
      [1.02, [1.75, -0.45, 0], COLOURS.blue],
    ]) {
      const orbit = new THREE.Group();
      const satellite = mesh(ball(0.085), plastic(colour));
      satellite.position.x = radius;
      orbit.add(mesh(ring(radius, 0.018), orbitMetal), satellite);
      this.#orbits.push(this.add(orbit, { turn }));
    }
  }

  animate(seconds) {
    this.#stars.forEach((item, index) => (item.rotation.y = seconds * (index ? -0.9 : 0.35)));
    this.#orbits.forEach((orbit, index) => (orbit.rotation.z = seconds * (index ? -0.6 : 0.9)));
  }
}
