import test from 'node:test';
import assert from 'node:assert/strict';
import { skyAt, contrast, INKS, moonPhase, greeting } from './sky.js';

// The sky crosses mid-tone for a few minutes at dawn and dusk; 3.9 is the most either ink can give there.
test('text stays readable at every minute of the day', () => {
  for (let m = 0; m < 1440; m++) {
    const s = skyAt(m / 60);
    const c = Math.min(...s.behindText.map(b => contrast(INKS[s.ink], b)));
    assert.ok(c >= 3.9, `${m / 60}h: ${c.toFixed(2)}`);
  }
});
test('midnight joins up', () => assert.deepEqual(skyAt(0).zenith, skyAt(24).zenith));
test('moon phase matches known dates', () => {
  assert.ok(Math.abs(moonPhase(Date.UTC(2024, 0, 25, 17, 54)) - .5) < .03); // full
  const fresh = moonPhase(Date.UTC(2024, 3, 8, 18, 21)); // new, solar eclipse
  assert.ok(Math.min(fresh, 1 - fresh) < .03);
});
test('greetings', () => {
  assert.deepEqual(greeting(7), ['Selamat pagi', 'Good morning']);
  assert.deepEqual(greeting(23), ['Selamat malam', 'Good evening']);
});
