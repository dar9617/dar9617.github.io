// The colours of the day, by hour in WIB. Pure functions, tested without a GPU.

const KEYFRAMES = [
  { hour: 0, zenith: '#0a1238', horizon: '#26397a', light: '#5f7fd6' },
  { hour: 4.5, zenith: '#0f1846', horizon: '#3a4488', light: '#6a80cc' },
  { hour: 5.4, zenith: '#3a4596', horizon: '#f08a6c', light: '#c08fa8' },
  { hour: 6.2, zenith: '#6fa3ea', horizon: '#ffd0a0', light: '#ffd9b8' },
  { hour: 8, zenith: '#2f7fd0', horizon: '#c2e9fb', light: '#fff8ea' },
  { hour: 12, zenith: '#2673c8', horizon: '#bfe9fb', light: '#ffffff' },
  { hour: 15.5, zenith: '#4aa0e6', horizon: '#e3e2cd', light: '#fff1d2' },
  { hour: 17.1, zenith: '#6a93cc', horizon: '#f5c791', light: '#ffcf9c' },
  { hour: 17.9, zenith: '#4d558f', horizon: '#f0935a', light: '#f0a886' },
  { hour: 18.6, zenith: '#26376a', horizon: '#94706c', light: '#8a95bd' },
  { hour: 19.5, zenith: '#101a4c', horizon: '#2f3f82', light: '#5f7fd6' },
  { hour: 24, zenith: '#0a1238', horizon: '#26397a', light: '#5f7fd6' },
];
const SUNRISE = 5.6;
const DAYLIGHT_HOURS = 12.5;

const parseHex = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
const mixColors = (from, to, t) => {
  const target = parseHex(to);
  return parseHex(from).map((channel, index) => channel + (target[index] - channel) * t);
};
const smooth = (from, to, x) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Colours as [r, g, b] from 0 to 1, and how far night and the lamps have come on, for an hour from 0 to 24. */
export function skyAt(hour) {
  const next = Math.max(
    1,
    KEYFRAMES.findIndex((keyframe) => keyframe.hour >= hour),
  );
  const [from, to] = [KEYFRAMES[next - 1], KEYFRAMES[next]];
  const t = (hour - from.hour) / (to.hour - from.hour);
  const arc = (Math.PI * (hour - SUNRISE)) / DAYLIGHT_HOURS;
  return {
    zenith: mixColors(from.zenith, to.zenith, t),
    horizon: mixColors(from.horizon, to.horizon, t),
    light: mixColors(from.light, to.light, t),
    night: Math.max(1 - smooth(4.7, 5.9, hour), smooth(17.8, 19.2, hour)),
    lamp: Math.max(1 - smooth(5.6, 6.1, hour), smooth(17.3, 17.9, hour)),
    /** `across` runs from -1, rising, to 1, setting; `up` is below 0 while the sun is down. */
    sun: { across: -Math.cos(arc), up: Math.sin(arc) },
  };
}

export function greeting(hour) {
  return { id: greetingInIndonesian(hour), en: greetingInEnglish(hour) };
}

function greetingInIndonesian(hour) {
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18.25) return 'Selamat sore';
  return 'Selamat malam';
}

function greetingInEnglish(hour) {
  if (hour >= 4 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}
