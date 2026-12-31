// Steps that rise one after the other, and a ball that climbs them.
import { Figure, mesh } from '../figure.js';
import { COLOURS, metal, plastic } from '../paints.js';
import { ball, box } from '../shapes.js';

const FLOOR = -1;
const WIDTH = 0.56;
const STEPS = [
  { height: 0.45, colour: COLOURS.blue },
  { height: 0.85, colour: COLOURS.violet },
  { height: 1.25, colour: COLOURS.pink },
  { height: 1.65, colour: COLOURS.amber },
].map((step, index) => ({ ...step, x: (index - 1.5) * (WIDTH + 0.03) }));
const BALL = 0.15;

export class Steps extends Figure {
  #ball;

  constructor() {
    super();
    for (const { height, colour, x } of STEPS) {
      this.add(mesh(box(WIDTH, height, 0.9, 0.09), plastic(colour)), {
        at: [x, FLOOR + height / 2, 0],
      });
    }
    this.#ball = this.add(mesh(ball(BALL), metal('#ffffff')));
  }

  animate(seconds) {
    const beat = (seconds * 0.9) % STEPS.length;
    const index = Math.floor(beat);
    const t = beat - index;
    const here = STEPS[index];
    const next = STEPS[(index + 1) % STEPS.length];
    const top = (step) => FLOOR + step.height + BALL;
    const isReturning = index === STEPS.length - 1;
    this.#ball.position.set(
      here.x + (next.x - here.x) * t,
      top(here) + (top(next) - top(here)) * t + Math.sin(t * Math.PI) * (isReturning ? 0.75 : 0.45),
      0,
    );
  }
}
