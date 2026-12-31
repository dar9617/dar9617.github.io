// A webcam that turns what it sees into a stream of random bits.
import { Copies, Figure, mesh } from '../figure.js';
import { COLOURS, glass, metal, plastic } from '../paints.js';
import { ball, box, disc, ring } from '../shapes.js';

const HEAD = 0.25; // height of the head's centre
const BITS = 34;
const BIT_COLOURS = [COLOURS.mint, COLOURS.amber, COLOURS.coral, COLOURS.white, COLOURS.violet];

/** Any number to a steady value between 0 and 1. */
const scramble = (value) => Math.abs(Math.sin(value * 78.233) * 43758.5453) % 1;

export class Webcam extends Figure {
  #bits;

  constructor() {
    super();
    const white = plastic(COLOURS.white);
    const along = [Math.PI / 2, 0, 0]; // a disc that faces the reader

    this.add(mesh(disc(0.5, 0.1, 0.56), white), { at: [0, -0.95, 0] });
    this.add(mesh(disc(0.075, 0.5), metal('#cfc6ff')), { at: [0, -0.68, 0] });
    this.add(mesh(ball(0.72), white), { at: [0, HEAD, 0] });
    // The lens slides on along its axis, ring by ring.
    this.add(mesh(disc(0.5, 0.3), plastic(COLOURS.ink)), {
      at: [0, HEAD, 0.6],
      turn: along,
    });
    this.add(mesh(ring(0.47, 0.07), plastic(COLOURS.coral)), {
      at: [0, HEAD, 0.75],
    });
    this.add(mesh(ring(0.31, 0.035), metal(COLOURS.gold)), {
      at: [0, HEAD, 0.76],
    });
    this.add(mesh(ball(0.27), plastic(COLOURS.blue)), {
      at: [0, HEAD, 0.62],
    });
    this.add(mesh(ball(0.42).scale(1, 1, 0.35), glass()), {
      at: [0, HEAD, 0.74],
    });

    this.#bits = new Copies(box(0.1, 0.1, 0.1, 0.022), BIT_COLOURS.map(plastic), BITS);
    this.add(this.#bits, { at: [0, HEAD, 0.8] });
  }

  animate(seconds) {
    this.#bits.arrange((bit, index) => {
      const life = (seconds * 0.16 + index / BITS) % 1;
      const angle = scramble(index + 1) * Math.PI * 2 + life * 1.5;
      const spread = 0.1 + life * (0.3 + scramble(index + 50) * 0.6);
      bit.position.set(Math.cos(angle) * spread, Math.sin(angle) * spread, life * 1.2);
      bit.rotation.set(seconds + index, seconds * 0.8 + index * 2, 0);
      bit.scale.setScalar(Math.max(0.0001, Math.sin(life * Math.PI)));
    });
  }
}
