// Wires the page to the island: language, clock, scroll position and the frame loop.
import { skyAt, greeting } from './sky.js';
import { createScreen } from './screen.js';

const byId = (id) => document.getElementById(id);
const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const LAST_CHAPTER = 4;

/* Language */

const LANGUAGE_KEY = 'language';

function savedLanguage() {
  try {
    return localStorage.getItem(LANGUAGE_KEY);
  } catch {
    return null; // storage can be blocked; the browser's own language is a fine default
  }
}

function setLanguage(language) {
  root.lang = language;
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    // Not remembered, still switched.
  }
  showTime();
}

/* Clock: WIB is UTC+7 all year */

const minutesInWib = () => Math.floor(Date.now() / 60_000 + 7 * 60) % 1440;
let isLive = true;
let sky;

function showTime() {
  if (isLive) byId('time').value = minutesInWib();
  const minutes = Number(byId('time').value);
  const hour = minutes / 60;
  const separator = root.lang === 'id' ? '.' : ':';
  const text = [Math.floor(hour), minutes % 60].map((n) => String(n).padStart(2, '0')).join(separator);

  sky = skyAt(hour);
  byId('clock').value = `${text} WIB`;
  byId('time').setAttribute('aria-valuetext', `${text} WIB`);
  byId('now').hidden = isLive;
  const { id, en } = greeting(hour);
  byId('greeting-id').textContent = id;
  byId('greeting-en').textContent = en;
}

/* Scroll position: 0 to 4, one step per chapter */

const chapters = [...document.querySelectorAll('section')];

function scrollPosition() {
  const tops = chapters.map((chapter) => chapter.offsetTop);
  const index = Math.max(
    0,
    tops.findLastIndex((top) => top <= scrollY + 1),
  );
  if (index === LAST_CHAPTER) return LAST_CHAPTER;
  return index + (scrollY - tops[index]) / (tops[index + 1] - tops[index]);
}

/* Speech bubble above the walker */

const bubbles = [...document.querySelectorAll('[data-place]')];

function showBubble(place, anchor) {
  for (const bubble of bubbles) bubble.hidden = bubble.dataset.place !== place;
  const bubble = bubbles.find((candidate) => !candidate.hidden);
  if (!bubble) return;
  const margin = bubble.offsetWidth / 2 + 12;
  bubble.style.left = `${Math.min(innerWidth - margin, Math.max(margin, anchor.x))}px`;
  bubble.style.top = `${anchor.y}px`;
}

/* Start */

function bindControls() {
  byId('language').addEventListener('click', () => setLanguage(root.lang === 'id' ? 'en' : 'id'));
  byId('time').addEventListener('input', () => {
    isLive = false;
    showTime();
  });
  byId('now').addEventListener('click', () => {
    isLive = true;
    showTime();
    byId('time').focus();
  });
  setInterval(() => isLive && showTime(), 10_000);
}

/** Labels on the instrument are painted once, so give their font a moment to arrive. */
function loadLabelFont() {
  const timeout = new Promise((resolve) => setTimeout(resolve, 1500));
  return Promise.race([document.fonts.load('900 46px "M PLUS Rounded 1c"'), timeout]).catch(() => {});
}

async function openIsland() {
  const screen = createScreen();
  // Loaded on their own, so the text is readable before the 3D engine arrives.
  const [{ createStage }, { createControls }] = await Promise.all([
    import('./stage.js'),
    import('./controls.js'),
  ]);
  await loadLabelFont();
  const stage = await createStage(byId('stage'), screen.canvas);
  const controls = createControls(byId('play'), stage.pick);
  const pointer = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };
  let at = scrollPosition();
  let previous = performance.now();

  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
    pointer.x = event.clientX / innerWidth - 0.5;
    pointer.y = event.clientY / innerHeight - 0.5;
  });
  new ResizeObserver(() => stage.resize()).observe(byId('stage'));
  stage.resize();

  function frame(now) {
    const step = Math.min(0.05, (now - previous) / 1000);
    const follow = reducedMotion.matches ? 1 : 1 - Math.exp(-step * 7);
    const seconds = reducedMotion.matches ? 0 : now / 1000;
    const knobs = { frequency: byId('frequency').value / 100, amplitude: byId('amplitude').value / 100 };
    const goal = scrollPosition();
    previous = now;
    at = Math.abs(goal - at) < 0.0005 ? goal : at + (goal - at) * follow;
    look.x += (pointer.x - look.x) * follow * 0.4;
    look.y += (pointer.y - look.y) * follow * 0.4;

    controls.update(step);
    screen.draw({ seconds, locale: root.lang, ...knobs });
    stage.draw({ at, seconds, look, sky, walker: controls.walker, yaw: controls.yaw, ...knobs });

    const { x, y, z } = controls.walker;
    showBubble(at > 3.95 ? controls.place() : undefined, stage.project({ x, y: y + 1.75, z }));
    root.classList.add('ready');
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

root.lang = savedLanguage() ?? (/^(id|ms)/.test(navigator.language) ? 'id' : 'en');
showTime();
bindControls();
openIsland().catch((error) => {
  console.error('The 3D island could not start; showing a picture instead.', error);
  root.classList.add('still');
});
