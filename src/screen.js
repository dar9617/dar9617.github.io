// The instrument's display: a two-channel oscilloscope drawn on a 2D canvas.
const WIDTH = 1280;
const HEIGHT = 819;
const COLUMNS = 10;

export function createScreen() {
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
  const context = canvas.getContext('2d');

  function drawGrid() {
    const cell = WIDTH / COLUMNS;
    context.fillStyle = '#0c1440';
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.strokeStyle = '#27337f';
    context.lineWidth = 2;
    context.beginPath();
    for (let x = 0; x <= WIDTH; x += cell) {
      context.moveTo(x, 0);
      context.lineTo(x, HEIGHT);
    }
    for (let y = (HEIGHT / 2) % cell; y <= HEIGHT; y += cell) {
      context.moveTo(0, y);
      context.lineTo(WIDTH, y);
    }
    context.stroke();
  }

  function drawTrace(color, lineWidth, wave) {
    context.strokeStyle = color;
    context.lineWidth = lineWidth;
    context.lineJoin = 'round';
    context.beginPath();
    for (let x = 0; x <= WIDTH; x += 4) context.lineTo(x, HEIGHT * 0.53 + wave(x / WIDTH));
    context.stroke();
  }

  return {
    canvas,
    /** `frequency` and `amplitude` are knob positions from 0 to 1. */
    draw({ seconds, frequency, amplitude, locale }) {
      const swing = HEIGHT * (0.04 + amplitude * 0.3);
      const phase = (x) => x * Math.PI * 2 * (1 + frequency * 8) - seconds * 2.4;
      const signal = (x) => (Math.sin(phase(x)) + Math.sin(phase(x) * 3 + seconds * 0.4) * 0.22) * swing;
      const clock = (x) => Math.tanh(Math.sin(phase(x) * 0.5) * 6) * 0.62 * swing;

      drawGrid();
      drawTrace('#ffc531', 7, clock);
      drawTrace('#4df0c855', 28, signal);
      drawTrace('#7dffdc', 10, signal);

      const volts = (amplitude * 5).toLocaleString(locale, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
      context.fillStyle = '#ffffff';
      context.font = '800 46px "M PLUS Rounded 1c", sans-serif';
      context.textAlign = 'left';
      context.fillText(`${Math.round(100 + frequency * 900)} Hz`, 44, 80);
      context.textAlign = 'right';
      context.fillText(`${volts} V`, WIDTH - 44, 80);
    },
  };
}
