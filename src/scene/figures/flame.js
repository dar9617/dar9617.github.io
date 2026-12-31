// A flame of soft tongues that sway on their own, with embers rising from it.
import * as THREE from '../../../vendor/three.js';
import { Copies, Figure, mesh } from '../figure.js';
import { COLOURS, fade, lamp } from '../paints.js';
import { ball } from '../shapes.js';

const FLOOR = -1;
const EMBERS = 16;
const OUTER = ['#e0241c', COLOURS.coral, '#ff8a2b'];
const TONGUES = [
  { height: 2, width: 0.6, at: [0.04, FLOOR, 0], bend: 0.34, colours: OUTER },
  { height: 1.45, width: 0.42, at: [-0.27, FLOOR + 0.02, 0.06], bend: -0.42, colours: OUTER },
  { height: 1.25, width: 0.4, at: [0.33, FLOOR + 0.02, 0.06], bend: 0.36, colours: OUTER },
  {
    height: 1.3,
    width: 0.4,
    at: [0.02, FLOOR + 0.04, 0.3],
    bend: -0.2,
    colours: ['#ff7a1f', COLOURS.amber, '#ffe06b'],
  },
  {
    height: 0.78,
    width: 0.26,
    at: [0.03, FLOOR + 0.08, 0.5],
    bend: 0.12,
    colours: ['#ffd34d', '#fff0b0', '#ffffff'],
  },
];

/** A drop with its tip bent to one side, standing on the origin. */
function tongue({ height, width, bend }) {
  const profile = Array.from({ length: 41 }, (_, index) => {
    const t = index / 40;
    const radius = Math.sin(Math.PI * t ** 0.55) ** 0.85 * (1 - t * 0.3) * width;
    return new THREE.Vector2(Math.max(0, radius), t * height);
  });
  const geometry = new THREE.LatheGeometry(profile, 48);
  const { position } = geometry.attributes;
  for (let index = 0; index < position.count; index++) {
    const t = position.getY(index) / height;
    position.setX(index, position.getX(index) + Math.sin(t * Math.PI * 1.3) * bend * t);
  }
  return geometry;
}

export class Flame extends Figure {
  #tongues;
  #embers;

  constructor() {
    super();
    this.#tongues = TONGUES.map((shape) =>
      this.add(mesh(tongue(shape), fade(shape.colours, 0, shape.height, { glow: 0.45 })), {
        at: shape.at,
      }),
    );
    this.#embers = new Copies(ball(0.04), lamp(COLOURS.amber, 1.4), EMBERS);
    this.add(this.#embers);
  }

  animate(seconds) {
    this.#tongues.forEach((item, index) => {
      const beat = seconds * 2.6 + index * 1.7;
      item.scale.set(1 + Math.sin(beat) * 0.035, 1 + Math.sin(beat * 1.3) * 0.075, 1);
      item.rotation.z = Math.sin(beat * 0.8) * 0.055;
      item.rotation.y = Math.sin(beat * 0.45) * 0.3;
    });
    this.#embers.arrange((ember, index) => {
      const life = (seconds * 0.3 + index / EMBERS) % 1;
      const angle = index * 2.4 + life * 2;
      ember.position.set(Math.cos(angle) * (0.75 - life * 0.3), -0.7 + life * 2.1, Math.sin(angle) * 0.6);
      ember.scale.setScalar(Math.max(0.0001, Math.sin(life * Math.PI)));
    });
  }
}
