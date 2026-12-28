// Sky colours by hour, WIB. Pure functions, so they can be tested without a GPU.
const keys = [
  // hour, zenith, horizon, light falling on the land
  [0, '#070b1f', '#1a2447', '#2c3a63'],
  [4.5, '#0b1130', '#2b3160', '#343f6b'],
  [5.4, '#2a2f68', '#d9795f', '#8d7391'],
  [6.2, '#86aede', '#ffd0a0', '#ffd9b8'],
  [8, '#7db7ea', '#d8ecf5', '#fff8ea'],
  [12, '#74b6ee', '#d5edf7', '#ffffff'],
  [15.5, '#82b9e5', '#f3e6c4', '#fff1d2'],
  [17.1, '#93a8d3', '#ffc27d', '#ffcf9c'],
  [17.9, '#4a3f7c', '#ff8a50', '#d98a78'],
  [18.6, '#1a1c4c', '#a34a5e', '#6d557d'],
  [19.5, '#0a0f2a', '#232b55', '#34406b'],
  [24, '#070b1f', '#1a2447', '#2c3a63'],
];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const INKS = { dark: rgb('#03060f'), light: rgb('#fffdf8') };

const luminance = c => {
  const [r, g, b] = c.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
};
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + .05) / (lo + .05);
};

/** hour: 0 to 24 */
export function skyAt(hour) {
  const i = Math.max(1, keys.findIndex(k => k[0] >= hour));
  const [a, b] = [keys[i - 1], keys[i]];
  const t = (hour - a[0]) / (b[0] - a[0]);
  const [zenith, horizon, light] = [1, 2, 3].map(c => mix(rgb(a[c]), rgb(b[c]), t));
  // The top and the bottom of the text; the horizon tints the lower lines.
  const behindText = [mix(zenith, horizon, .02), mix(zenith, horizon, .3)];
  const worst = ink => Math.min(...behindText.map(c => contrast(INKS[ink], c)));
  const arc = Math.PI * (hour - 5.6) / 12.5;
  return {
    zenith, horizon, light, behindText,
    ink: worst('dark') > worst('light') ? 'dark' : 'light',
    night: Math.max(1 - smooth(4.7, 5.9, hour), smooth(17.8, 19.2, hour)),
    lamp: Math.max(1 - smooth(5.6, 6.1, hour), smooth(17.3, 17.9, hour)),
    sun: [.5 - .4 * Math.cos(arc), .33 + .5 * Math.sin(arc)],
  };
}

/** 0 new, 0.5 full */
export const moonPhase = ms => ((ms / 864e5 - 10962.76) / 29.530588853 % 1 + 1) % 1;

export const greeting = hour => [
  hour >= 4 && hour < 11 ? 'Selamat pagi' : hour >= 11 && hour < 15 ? 'Selamat siang' : hour >= 15 && hour < 18.25 ? 'Selamat sore' : 'Selamat malam',
  hour >= 4 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 18 ? 'Good afternoon' : 'Good evening',
];
