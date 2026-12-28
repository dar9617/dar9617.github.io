import { skyAt, INKS, moonPhase, greeting } from './sky.js';
import { createHouse } from './house.js';

const $ = id => document.getElementById(id);
const root = document.documentElement;
const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(' ')})`;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = v => Math.min(1, Math.max(0, v));

// Language
const readSaved = () => { try { return localStorage.lang; } catch { } };
root.lang = readSaved() ?? (/^(id|ms)/.test(navigator.language) ? 'id' : 'en');
$('language').onclick = () => {
  const swap = () => { root.lang = root.lang === 'id' ? 'en' : 'id'; showTime(); };
  try { localStorage.lang = root.lang === 'id' ? 'en' : 'id'; } catch { }
  document.startViewTransition && !calm.matches ? document.startViewTransition(swap) : swap();
};

// Time: WIB is UTC+7 all year.
const wibMinutes = () => Math.floor(Date.now() / 6e4 + 420) % 1440;
const still = new Image();
let live = true, sky;

function showTime() {
  if (live) $('time').value = wibMinutes();
  const m = +$('time').value, hour = m / 60;
  sky = skyAt(hour);
  const pad = n => String(Math.floor(n)).padStart(2, '0');
  const text = `${pad(hour)}${root.lang === 'id' ? '.' : ':'}${pad(m % 60)} WIB`;
  $('clock').value = text;
  $('time').setAttribute('aria-valuetext', text);
  $('now').hidden = live;
  [$('greet-id').textContent, $('greet-en').textContent] = greeting(hour);
  root.style.setProperty('--ink', css(INKS[sky.ink]));
  root.style.setProperty('--zenith', css(sky.zenith));
  if (root.classList.contains('still')) {
    const src = `img/${sky.night > .6 ? 'night' : hour > 16.8 ? 'dusk' : hour < 6.6 ? 'dawn' : 'day'}.webp`;
    if (still.getAttribute('src') !== src) still.src = src;
    root.style.setProperty('--still', `url(${src})`);
  }
}
$('time').oninput = () => { live = false; showTime(); };
$('now').onclick = () => { live = true; showTime(); $('time').focus(); };
setInterval(() => live && showTime(), 10_000);
showTime();

// Where the visitor is: 0 to 4 through the chapters, then the dive into the display.
const sections = [...document.querySelectorAll('section')];
const tones = ['var(--indigo)', '#e9e6ff', 'var(--indigo)', 'var(--indigo)'];
const themes = ['#c9cff2', '#17124a', '#ffb59c', '#c4e4d6'];
function position() {
  const tops = sections.map(s => s.offsetTop), y = scrollY, last = tops.length - 1;
  if (y >= tops[last]) return last + clamp((y - tops[last]) / (sections[last].offsetHeight - innerHeight) / .9);
  const i = Math.max(0, tops.findLastIndex(t => t <= y));
  return i + (y - tops[i]) / (tops[i + 1] - tops[i]);
}
document.querySelector('.view').addEventListener('focusin', () => {
  if (position() < 4.9) $('rumah').scrollIntoView({ behavior: 'instant' });
});

// What the instrument shows: a two-channel scope, and the house once you get close.
const screen = Object.assign(document.createElement('canvas'), { width: 1280, height: 819 });
const g = screen.getContext('2d');
function drawScreen(seconds, frequency, amplitude, house) {
  const { width: w, height: h } = screen;
  g.globalAlpha = 1;
  g.fillStyle = '#0f0b38'; g.fillRect(0, 0, w, h);
  if (house < 1) {
    g.strokeStyle = '#2f2878'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x <= w; x += w / 10) { g.moveTo(x, 0); g.lineTo(x, h); }
    for (let y = h / 2 % (w / 10); y <= h; y += w / 10) { g.moveTo(0, y); g.lineTo(w, y); }
    g.stroke();
    const cycles = 1 + frequency * 8, swing = h * (.04 + amplitude * .3);
    const trace = (color, width, wave) => {
      g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.beginPath();
      for (let x = 0; x <= w; x += 4) g.lineTo(x, h * .53 + wave(x / w * Math.PI * 2 * cycles - seconds * 2.4) * swing);
      g.stroke();
    };
    trace('#f0b545', 6, a => Math.tanh(Math.sin(a * .5) * 6) * .62);
    trace('#ff543755', 26, a => Math.sin(a) + Math.sin(a * 3 + seconds * .4) * .22);
    trace('#ff7a61', 9, a => Math.sin(a) + Math.sin(a * 3 + seconds * .4) * .22);
    g.fillStyle = '#e9e6ff'; g.font = '650 46px Gantari, sans-serif';
    g.fillText(`${Math.round(100 + frequency * 900)} Hz`, 44, 78);
    g.textAlign = 'right'; g.fillText(`${(amplitude * 5).toFixed(1).replace('.', root.lang === 'id' ? ',' : '.')} V`, w - 44, 78); g.textAlign = 'left';
  }
  const source = root.classList.contains('still') ? still : $('house');
  const sw = source.naturalWidth ?? source.width, sh = source.naturalHeight ?? source.height;
  if (house > 0 && sw > 1) {
    g.globalAlpha = house;
    const place = scale => g.drawImage(source, (w - sw * scale) / 2, (h - sh * scale) / 2, sw * scale, sh * scale);
    place(Math.max(w / sw, h / sh));
    place(Math.min(w / sw, h / sh)); // this one lines up with the full-size view at the end of the dive
  }
}

const house = await createHouse($('house'), moonPhase(Date.now())).catch(error => {
  console.info(error.message);
  root.classList.add('still');
  showTime();
});
house?.lost.then(() => { root.classList.add('still'); showTime(); });

// Labels on the instrument are painted once, so wait briefly for the font.
await Promise.race([document.fonts.load('800 46px Gantari'), new Promise(r => setTimeout(r, 1500))]).catch(() => { });
const stage = await import('./stage.js').then(m => m.createStage($('stage'), screen)).catch(error => {
  console.info(error);
});
if (stage) {
  new ResizeObserver(() => stage.resize()).observe($('stage'));
  stage.resize();
}

const aim = { x: 0, y: 0 }, look = { x: 0, y: 0 };
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && !calm.matches) { aim.x = e.clientX / innerWidth - .5; aim.y = e.clientY / innerHeight - .5; }
});

let at = position(), before = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const step = Math.min(.1, (ms - before) / 1000); before = ms;
  const target = position(), follow = calm.matches ? 1 : 1 - Math.exp(-step * 9);
  at = Math.abs(target - at) < .0005 ? target : at + (target - at) * follow;
  look.x += (aim.x - look.x) * follow * .5; look.y += (aim.y - look.y) * follow * .5;

  const seconds = calm.matches ? 20 : ms / 1000;
  const dive = clamp(at - 4), fade = stage ? clamp((dive - .9) / .1) : dive > .5 ? 1 : 0;
  const frequency = $('frequency').value / 100, amplitude = $('amplitude').value / 100;
  const inside = clamp((at - 3.35) / .5);

  if (house && !root.classList.contains('still') && inside > 0) house.draw(sky, seconds, document.querySelector('.clock').offsetHeight / innerHeight, look.x);
  if (stage && fade < 1) {
    drawScreen(seconds, frequency, amplitude, inside);
    stage.draw({ at: Math.min(4, at), dive, seconds, look, frequency, amplitude });
    root.classList.add('ready');
  }
  root.style.setProperty('--stage', 1 - fade);
  root.classList.toggle('arrived', fade > 0);
  const here = sections.findLastIndex(s => s.offsetTop <= scrollY + 40);
  root.style.setProperty('--tone', here < 4 ? tones[here] : fade > 0 ? 'var(--ink)' : 'var(--indigo)');
  // Between chapters the text scrolls under the menu, so the menu steps aside.
  document.querySelector('header').classList.toggle('aside', target < 4 && Math.abs(target - Math.round(target)) > .1);
  document.querySelector('meta[name=theme-color]').content = here < 4 ? themes[here] : fade > 0 ? css(sky.zenith) : themes[3];
}
requestAnimationFrame(frame);
