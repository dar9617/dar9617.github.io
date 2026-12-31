// A cup on its base, in a slow turn under falling confetti.
import * as THREE from '../../../vendor/three.js';
import { Copies, Figure, mesh } from '../figure.js';
import { COLOURS, metal, plastic } from '../paints.js';
import { box, cushion, disc, ring } from '../shapes.js';

const CONFETTI = 44;
const CONFETTI_COLOURS = [COLOURS.mint, COLOURS.coral, COLOURS.violet, COLOURS.white, COLOURS.pink];

/** Outside up to the rim, then back down inside, so the cup is hollow. */
const CUP = [
  [0, -0.5],
  [0.13, -0.49],
  [0.1, -0.4],
  [0.09, -0.24],
  [0.15, -0.14],
  [0.36, 0.02],
  [0.5, 0.26],
  [0.56, 0.54],
  [0.58, 0.8],
  [0.55, 0.83],
  [0.52, 0.8],
  [0.49, 0.52],
  [0.4, 0.26],
  [0.2, 0.04],
  [0, -0.02],
].map((point) => new THREE.Vector2(...point));

function starOutline(radius) {
  const outline = new THREE.Shape();
  for (let index = 0; index < 10; index++) {
    const angle = Math.PI / 2 + (index * Math.PI) / 5;
    const reach = index % 2 ? radius * 0.5 : radius;
    outline[index ? 'lineTo' : 'moveTo'](Math.cos(angle) * reach, Math.sin(angle) * reach);
  }
  outline.closePath();
  return outline;
}

export class Trophy extends Figure {
  #confetti;

  constructor() {
    super();
    const gold = metal(COLOURS.gold);
    this.add(mesh(box(0.95, 0.26, 0.95, 0.07), plastic(COLOURS.ink)), {
      at: [0, -0.86, 0],
    });
    this.add(mesh(disc(0.3, 0.16, 0.38), plastic(COLOURS.violet)), {
      at: [0, -0.65, 0],
    });
    this.add(mesh(new THREE.LatheGeometry(CUP, 72), gold), {
      at: [0, -0.08, 0],
    });
    for (const side of [-1, 1]) {
      this.add(mesh(ring(0.25, 0.05, Math.PI * 1.25), gold), {
        at: [side * 0.56, 0.4, 0],
        turn: [0, side < 0 ? Math.PI : 0, -Math.PI * 0.62],
      });
    }
    this.add(mesh(cushion(starOutline(0.19), 0.04, 0.03), plastic(COLOURS.coral)), {
      at: [0, 0.38, 0.55],
    });
    this.#confetti = new Copies(box(0.075, 0.045, 0.012, 0.005), CONFETTI_COLOURS.map(plastic), CONFETTI);
    this.add(this.#confetti);
  }

  animate(seconds) {
    this.#confetti.arrange((piece, index) => {
      const life = (seconds * 0.11 + index * 0.618) % 1;
      const angle = index * 2.39996;
      const reach = 0.62 + (index % 5) * 0.09;
      piece.position.set(
        Math.cos(angle) * reach + Math.sin(seconds + index) * 0.06,
        1.25 - life * 2.4,
        Math.sin(angle) * reach,
      );
      piece.rotation.set(seconds * 2 + index, seconds * 1.4 + index * 3, index);
      piece.scale.setScalar(Math.max(0.0001, Math.min(1, Math.sin(life * Math.PI) * 3)));
    });
  }
}
