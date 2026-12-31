// A thermometer whose column rises and falls.
import { Figure, mesh } from '../figure.js';
import { COLOURS, glass, metal, plastic } from '../paints.js';
import { ball, disc, ring, rod } from '../shapes.js';

const BULB = -0.62;
const COLUMN = 1.15; // length at its hottest

export class Thermometer extends Figure {
  #column;

  constructor() {
    super();
    const red = plastic(COLOURS.coral);
    this.add(mesh(ball(0.29), red), { at: [0, BULB, 0] });
    this.#column = mesh(disc(0.085, 1).translate(0, 0.5, 0), red);
    this.add(this.#column, { at: [0, BULB, 0] });
    this.add(mesh(rod(0.19, 1.3), glass('#dfe4ff', 0.18)), {
      at: [0, 0.18, 0],
    });
    this.add(mesh(ball(0.39), glass('#dfe4ff', 0.18)), {
      at: [0, BULB, 0],
    });
    this.add(mesh(ring(0.225, 0.05), metal(COLOURS.gold)), {
      at: [0, -0.28, 0],
      turn: [Math.PI / 2, 0, 0],
    });
    const white = plastic(COLOURS.white);
    for (let mark = 0; mark < 5; mark++) {
      const line = mesh(rod(0.024, mark % 2 ? 0.1 : 0.2), white);
      line.rotation.z = Math.PI / 2;
      line.position.x = mark % 2 ? 0.05 : 0.1;
      this.add(line, { at: [0.26, -0.02 + mark * 0.19, 0] });
    }
  }

  animate(seconds) {
    this.#column.scale.y = COLUMN * (0.76 + Math.sin(seconds * 0.9) * 0.24);
  }
}
