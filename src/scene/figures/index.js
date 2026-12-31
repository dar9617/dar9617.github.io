// Every figure by the name used in index.html, with its place on a wide screen: `x` and `y` in parts
// of the view, `tall` its height, `width` its own width for a height of one, `turn` its resting angle.
import { Chat } from './chat.js';
import { Chip } from './chip.js';
import { Flame } from './flame.js';
import { Letters } from './letters.js';
import { Phone } from './phone.js';
import { Servers } from './servers.js';
import { Signal } from './signal.js';
import { Spark } from './spark.js';
import { Steps } from './steps.js';
import { Thermometer } from './thermometer.js';
import { Trophy } from './trophy.js';
import { Webcam } from './webcam.js';

const RIGHT = { x: 0.245, y: 0, tall: 0.62, width: 1.1, turn: -0.42 };
const LEFT = { ...RIGHT, x: -0.245, turn: 0.42 };

export const FIGURES = {
  letters: { Figure: Letters, place: { x: 0, y: 0.125, tall: 0.45, width: 2.6, turn: 0 } },
  signal: { Figure: Signal, place: { ...RIGHT, tall: 0.6, width: 1.5, turn: 0 } },
  steps: { Figure: Steps, place: { ...RIGHT, y: -0.03, tall: 0.56, width: 1.35, turn: -0.4 } },
  chat: { Figure: Chat, place: { ...RIGHT, width: 1.3, turn: -0.3 } },
  spark: { Figure: Spark, place: { ...LEFT, tall: 0.66, turn: 0.2 } },
  servers: { Figure: Servers, place: { ...RIGHT, tall: 0.6 } },
  webcam: { Figure: Webcam, place: { ...LEFT, tall: 0.66, width: 1.2, turn: 0.22 } },
  flame: { Figure: Flame, place: { ...RIGHT, tall: 0.68, turn: -0.15 } },
  phone: { Figure: Phone, place: { ...LEFT, tall: 0.74, width: 0.7, turn: 0.5 } },
  thermometer: { Figure: Thermometer, place: { ...RIGHT, tall: 0.68, width: 0.7 } },
  chip: { Figure: Chip, place: { ...RIGHT, tall: 0.64 } },
  trophy: { Figure: Trophy, place: { ...RIGHT, tall: 0.7, turn: -0.2 } },
};
