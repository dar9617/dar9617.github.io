// A rack of servers. The units slide in from both sides and their lamps start to blink.
import * as THREE from '../../../vendor/three.js';
import { Copies, Figure, mesh } from '../figure.js';
import { COLOURS, lamp, metal, plastic } from '../paints.js';
import { ball, box, rod } from '../shapes.js';

const UNITS = [COLOURS.violet, COLOURS.blue, '#17a5e6', COLOURS.mint];
const UNIT = { width: 1.75, height: 0.4, depth: 1.05 };
const LAMPS = [COLOURS.mint, COLOURS.amber, COLOURS.coral];

export class Servers extends Figure {
  #lamps = [];

  constructor() {
    super();
    const front = UNIT.depth / 2;
    const dark = plastic(COLOURS.ink);
    const steel = metal('#dcd8ff');

    UNITS.forEach((colour, row) => {
      const unit = new THREE.Group();
      const panel = mesh(box(UNIT.width - 0.14, UNIT.height - 0.12, 0.06, 0.03), dark);
      panel.position.z = front;
      const vents = new Copies(rod(0.016, 0.13), steel, 9);
      vents.arrange((vent, index) => vent.position.set(-0.02 + index * 0.085, 0, front + 0.035));
      unit.add(mesh(box(UNIT.width, UNIT.height, UNIT.depth, 0.08), plastic(colour)), panel, vents);

      LAMPS.forEach((light, index) => {
        const bulb = mesh(ball(0.045), lamp(light));
        bulb.position.set(-0.68 + index * 0.15, 0, front + 0.04);
        unit.add(bulb);
        this.#lamps.push({ bulb, pace: 2.3 + ((row * 3 + index * 5) % 7) * 0.7 });
      });

      const side = row % 2 ? 1 : -1;
      this.add(unit, {
        at: [0, 0.74 - row * 0.49, 0],
      });
    });
  }

  animate(seconds) {
    for (const { bulb, pace } of this.#lamps) {
      bulb.scale.setScalar(Math.sin(seconds * pace) > -0.2 ? 1 : 0.35);
    }
  }
}
