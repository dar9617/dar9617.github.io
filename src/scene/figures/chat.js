// Two speech bubbles: one is typing, the other has answered.
import * as THREE from '../../../vendor/three.js';
import { Figure, mesh } from '../figure.js';
import { COLOURS, plastic } from '../paints.js';
import { ball, cushion, rod, roundedOutline } from '../shapes.js';

function bubble(width, height, tailX, colour) {
  const group = new THREE.Group();
  const tail = new THREE.Shape();
  tail.moveTo(-0.16, 0.2);
  tail.lineTo(-0.05, -0.2);
  tail.lineTo(0.22, 0.2);
  tail.closePath();
  const material = plastic(colour);
  const point = mesh(cushion(tail, 0.12, 0.06), material);
  point.position.set(tailX, -height / 2 - 0.12, 0);
  group.add(mesh(cushion(roundedOutline(width, height, 0.26), 0.2, 0.11), material), point);
  return group;
}

export class Chat extends Figure {
  #dots;
  #bubbles;

  constructor() {
    super();
    const white = plastic(COLOURS.white);
    const question = this.add(bubble(1.5, 0.84, -0.4, COLOURS.mint), {
      at: [-0.38, 0.52, -0.2],
    });
    this.#dots = [-0.36, 0, 0.36].map((x) => {
      const dot = mesh(ball(0.105), white);
      dot.position.set(x, 0, 0.24);
      question.add(dot);
      return dot;
    });

    const answer = this.add(bubble(1.45, 0.8, 0.36, COLOURS.amber), {
      at: [0.42, -0.45, 0.35],
    });
    const ink = plastic(COLOURS.ink);
    for (const [x, y, length] of [
      [0, 0.14, 0.86],
      [-0.16, -0.12, 0.54],
    ]) {
      const line = mesh(rod(0.055, length), ink);
      line.rotation.z = Math.PI / 2;
      line.position.set(x, y, 0.21);
      answer.add(line);
    }
    this.#bubbles = [question, answer];
  }

  animate(seconds) {
    this.#dots.forEach((dot, index) => {
      dot.position.y = Math.max(0, Math.sin(seconds * 4.5 - index * 0.8)) * 0.13;
    });
    this.#bubbles.forEach((item, index) => {
      item.position.y = Math.sin(seconds * 1.1 + index * 2) * 0.05;
      item.rotation.z = Math.sin(seconds * 0.8 + index * 2) * 0.03;
    });
  }
}
