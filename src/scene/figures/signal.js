// A field of pins on which a signal spreads from its source.
import * as THREE from '../../../vendor/three.js';
import { Copies, Figure } from '../figure.js';
import { COLOURS, fade } from '../paints.js';

const RADIUS = 1.5;
const SPACING = 0.12;
const LEAN = 0.62;

/** Pins in a honeycomb, within a circle. */
function honeycomb() {
  const places = [];
  const rows = Math.ceil(RADIUS / (SPACING * 0.866));
  for (let row = -rows; row <= rows; row++) {
    for (let column = -rows * 2; column <= rows * 2; column++) {
      const x = (column + (row % 2) / 2) * SPACING;
      const z = row * SPACING * 0.866;
      const reach = Math.hypot(x, z);
      if (reach <= RADIUS) places.push({ x, z, reach });
    }
  }
  return places;
}

export class Signal extends Figure {
  #places = honeycomb();
  #pins;

  constructor() {
    super();
    const paint = fade([COLOURS.violet, COLOURS.pink, COLOURS.amber], -0.25, 0.25);
    this.#pins = this.add(
      new Copies(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), paint, this.#places.length),
      { turn: [LEAN, 0, 0] },
    );
  }

  animate(seconds) {
    this.#pins.arrange((pin, index) => {
      const { x, z, reach } = this.#places[index];
      const wave = Math.sin(reach * 8.5 - seconds * 2.8) * Math.exp(-reach * 0.7);
      pin.position.set(x, wave * 0.42, z);
      pin.scale.y = 1 + wave * 0.6;
    });
  }
}
