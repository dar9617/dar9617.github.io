// A phone put together from its layers, with app icons that float above the screen.
import { Figure, mesh } from '../figure.js';
import { COLOURS, fade, lamp, metal, plastic } from '../paints.js';
import { box, cushion, disc, rod, roundedOutline } from '../shapes.js';

const ICONS = [
  COLOURS.amber,
  COLOURS.mint,
  COLOURS.coral,
  COLOURS.white,
  COLOURS.blue,
  COLOURS.pink,
  COLOURS.mint,
  COLOURS.amber,
  COLOURS.violet,
];

export class Phone extends Figure {
  #hand;
  #icons;

  constructor() {
    super();
    this.add(mesh(cushion(roundedOutline(0.98, 1.92, 0.18), 0.1, 0.05), metal('#d5ccff')));
    this.add(mesh(cushion(roundedOutline(0.96, 1.9, 0.17), 0.02, 0.02), plastic(COLOURS.ink)), {
      at: [0, 0, 0.1],
    });
    const wallpaper = cushion(roundedOutline(0.88, 1.82, 0.13), 0.01, 0.006);
    this.add(mesh(wallpaper, fade([COLOURS.pink, COLOURS.violet, COLOURS.blue], -0.9, 0.9)), {
      at: [0, 0, 0.13],
    });
    const camera = mesh(rod(0.035, 0.14), plastic(COLOURS.ink));
    camera.rotation.z = Math.PI / 2;
    this.add(camera, { at: [0, 0.8, 0.15] });
    // A clock without numbers says enough.
    const clock = mesh(disc(0.2, 0.05), plastic(COLOURS.white));
    clock.rotation.x = Math.PI / 2;
    this.add(clock, { at: [0, 0.47, 0.17] });
    const hand = mesh(rod(0.014, 0.1), lamp(COLOURS.coral));
    hand.geometry.translate(0, 0.06, 0);
    this.#hand = this.add(hand, { at: [0, 0.47, 0.215] });

    this.#icons = ICONS.map((colour, index) => {
      const [column, row] = [(index % 3) - 1, Math.floor(index / 3)];
      return this.add(mesh(box(0.2, 0.2, 0.075, 0.035), plastic(colour)), {
        at: [column * 0.27, 0.05 - row * 0.29, 0.2],
      });
    });
  }

  animate(seconds) {
    this.#hand.rotation.z = -seconds * 0.8;
    this.#icons.forEach((icon, index) => {
      const wave = Math.max(0, Math.sin(seconds * 1.8 - (index % 3) * 0.6 - Math.floor(index / 3) * 0.6));
      icon.position.z = wave * 0.14;
    });
  }
}
