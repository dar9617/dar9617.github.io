// Sets up the page. It is complete without this file; everything here is an extra.
import { setUpLanguage } from './language.js';
import { chapterAt } from './page.js';

const root = document.documentElement;
const canvas = document.getElementById('scene');
const chapters = [...document.querySelectorAll('[data-figure]')];
const links = [...document.querySelectorAll('nav a')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const readChapter = () =>
  chapterAt(
    chapters.map((chapter) => chapter.offsetTop),
    scrollY,
  );

/** Colours the sky for the chapter being read and marks its link. */
function showChapter() {
  const chapter = chapters[Math.round(readChapter())];
  const section = chapter.closest('main > section')?.id;
  root.dataset.sky = chapter.dataset.figure;
  for (const link of links) link.ariaCurrent = link.hash === `#${section}` ? 'true' : null;
}

const ARRIVAL = 2.6; // seconds in which the first figure forms

const fromCentre = ({ clientX, clientY }) => ({
  x: clientX / innerWidth - 0.5,
  y: clientY / innerHeight - 0.5,
});

function trackPointer() {
  const pointer = { x: 0, y: 0, strength: 0 };
  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
    Object.assign(pointer, fromCentre(event), { strength: 1 });
  });
  root.addEventListener('pointerleave', () => (pointer.strength = 0));
  return pointer;
}

function trackShock() {
  const shock = { x: 0, y: 0, seconds: -99 };
  addEventListener('click', (event) => {
    if (reducedMotion.matches) return;
    Object.assign(shock, fromCentre(event), { seconds: performance.now() / 1000 });
  });
  return shock;
}

async function showScene() {
  // Loaded on its own, so the text is readable before the 3D engine arrives.
  const { createStage } = await import('./scene/stage.js');
  const stage = await createStage(
    canvas,
    chapters.map((chapter) => chapter.dataset.figure),
  );
  const pointer = trackPointer();
  const shock = trackShock();
  const shown = { at: readChapter(), pointer: { x: 0, y: 0, strength: 0 } };
  const start = performance.now();
  let previous = start;

  function frame(now) {
    const step = Math.min(0.05, Math.max(0, now - previous) / 1000);
    const follow = 1 - Math.exp(-step * 6);
    const isStill = reducedMotion.matches;
    previous = now;

    // Without motion the figures change at once instead of being taken apart.
    if (isStill) shown.at = Math.round(readChapter());
    else shown.at += (readChapter() - shown.at) * follow;
    for (const key in pointer) shown.pointer[key] += (pointer[key] - shown.pointer[key]) * follow;

    const length = chapters[Math.floor(shown.at)].offsetHeight / innerHeight;
    const arrival = isStill ? 1 : 1 - (1 - Math.min(1, Math.max(0, now - start) / 1000 / ARRIVAL)) ** 3;
    stage.draw({ ...shown, length, arrival, shock, seconds: isStill ? 0 : now / 1000 });
    root.classList.add('scene-ready');
    requestAnimationFrame(frame);
  }

  new ResizeObserver(stage.resize).observe(canvas);
  stage.resize();
  requestAnimationFrame(frame);
}

setUpLanguage(document.getElementById('language'));
addEventListener('scroll', showChapter, { passive: true });
addEventListener('resize', showChapter);
showChapter();
showScene().catch((error) => {
  console.error('The 3D scene could not start; the picture stays.', error);
});
