// A processor: pins plug in from four sides, and signals run outwards over its traces.
import * as THREE from '../../../vendor/three.js';
import { Copies, Figure, mesh } from '../figure.js';
import { COLOURS, lamp, metal, plastic } from '../paints.js';
import { ball, box, disc } from '../shapes.js';

const SIDE = 1.44;
const PINS = 7;
const LANES = 5;
const SIDES = [0, 1, 2, 3].map((index) => (index * Math.PI) / 2);

export class Chip extends Figure {
  #signals;

  constructor() {
    super();
    this.add(mesh(box(SIDE, SIDE, 0.2, 0.08), plastic(COLOURS.ink)));

    const gold = metal(COLOURS.gold);
    for (const angle of SIDES) {
      const pins = new Copies(box(0.09, 0.32, 0.07, 0.02), gold, PINS);
      pins.arrange((pin, index) => pin.position.set((index - (PINS - 1) / 2) * 0.185, 0, 0));
      const [x, y] = [-Math.sin(angle), Math.cos(angle)];
      const reach = SIDE / 2 + 0.12;
      this.add(pins, {
        at: [x * reach, y * reach, -0.02],
        turn: [0, 0, angle],
      });
    }

    for (const angle of SIDES) {
      const traces = new Copies(box(0.022, 0.3, 0.02, 0.008), gold, LANES);
      traces.arrange((trace, index) => trace.position.set((index - 2) * 0.13, 0, 0));
      const [x, y] = [-Math.sin(angle), Math.cos(angle)];
      this.add(traces, {
        at: [x * 0.52, y * 0.52, 0.105],
        turn: [0, 0, angle],
      });
    }

    this.add(mesh(box(0.74, 0.74, 0.14, 0.05), metal('#cfc6ff')), {
      at: [0, 0, 0.15],
    });
    this.add(mesh(box(0.5, 0.5, 0.1, 0.05), plastic(COLOURS.mint)), {
      at: [0, 0, 0.22],
    });
    for (const [x, y] of [
      [-0.56, 0.56],
      [0.56, 0.56],
      [0.56, -0.56],
      [-0.56, -0.56],
    ]) {
      const cap = mesh(disc(0.075, 0.18), plastic(COLOURS.coral));
      cap.rotation.x = Math.PI / 2;
      this.add(cap, { at: [x, y, 0.17] });
    }

    this.#signals = new Copies(ball(0.032), lamp(COLOURS.mint, 1.8), SIDES.length * LANES);
    this.add(this.#signals, { at: [0, 0, 0.125] });
  }

  animate(seconds) {
    this.#signals.arrange((signal, index) => {
      const angle = SIDES[index % SIDES.length];
      const lane = (Math.floor(index / SIDES.length) - 2) * 0.13;
      const travelled = 0.38 + ((seconds * 0.55 + index * 0.37) % 1) * 0.32;
      signal.position.set(
        lane * Math.cos(angle) - travelled * Math.sin(angle),
        lane * Math.sin(angle) + travelled * Math.cos(angle),
        0,
      );
    });
  }
}
