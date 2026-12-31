// The name in thick, soft letters. It opens and closes the page.
import * as THREE from '../../../vendor/three.js';
import { Figure, mesh } from '../figure.js';
import { COLOURS, fade } from '../paints.js';
import { cushion, roundedOutline } from '../shapes.js';

const BOWL = 0.7; // outer radius of the round part
const STROKE = 0.33;
const ASCENDER = 1.3;
const ARM = 0.85; // where the arm of the r ends, in radians above the horizontal

const stroke = (outline) => cushion(outline, 0.34, 0.1);

function bowl() {
  const outline = new THREE.Shape().absarc(0, 0, BOWL, 0, Math.PI * 2);
  outline.holes.push(new THREE.Path().absarc(0, 0, BOWL - STROKE, 0, Math.PI * 2, true));
  return stroke(outline);
}

function stem(side, top) {
  const height = top + BOWL;
  const geometry = stroke(roundedOutline(STROKE, height, 0.04));
  return geometry.translate(side * (BOWL - STROKE / 2), height / 2 - BOWL, 0);
}

function arm() {
  const outline = new THREE.Shape();
  outline.absarc(0, 0, BOWL, ARM, Math.PI);
  outline.absarc(0, 0, BOWL - STROKE, Math.PI, ARM, true);
  outline.closePath();
  return stroke(outline);
}

const LETTERS = [
  {
    strokes: () => [bowl(), stem(1, ASCENDER)],
    x: -1.72,
  },
  {
    strokes: () => [bowl(), stem(1, BOWL)],
    x: 0.07,
  },
  {
    strokes: () => [stem(-1, BOWL), arm()],
    x: 1.93,
  },
];

export class Letters extends Figure {
  #letters;

  constructor() {
    super();
    const paint = fade([COLOURS.pink, COLOURS.coral, COLOURS.amber, '#ffdf7a'], -0.8, 1.4);
    this.#letters = LETTERS.map(({ strokes, x }) => {
      const letter = new THREE.Group();
      letter.add(...strokes().map((geometry) => mesh(geometry, paint)));
      return this.add(letter, { at: [x, -0.3, 0] });
    });
  }

  animate(seconds) {
    this.#letters.forEach((letter, index) => {
      letter.position.y = Math.sin(seconds * 1.2 - index * 0.9) * 0.05;
      letter.rotation.y = Math.sin(seconds * 0.7 - index * 0.7) * 0.14;
    });
  }
}
