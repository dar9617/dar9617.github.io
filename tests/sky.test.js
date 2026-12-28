import test from 'node:test';
import assert from 'node:assert/strict';
import { greeting, skyAt } from '../src/sky.js';

test('every minute of the day has valid colours', () => {
  for (let minute = 0; minute < 1440; minute++) {
    const { zenith, horizon, light } = skyAt(minute / 60);
    for (const channel of [...zenith, ...horizon, ...light]) assert.ok(channel >= 0 && channel <= 1);
  }
});

test('midnight joins up with itself', () => {
  assert.deepEqual(skyAt(0).zenith, skyAt(24).zenith);
});

test('lamps are off at noon and on at night', () => {
  assert.equal(skyAt(12).lamp, 0);
  assert.equal(skyAt(12).night, 0);
  assert.equal(skyAt(22).lamp, 1);
  assert.equal(skyAt(22).night, 1);
});

test('greetings follow local habits', () => {
  assert.deepEqual(greeting(7), { id: 'Selamat pagi', en: 'Good morning' });
  assert.deepEqual(greeting(11.5), { id: 'Selamat siang', en: 'Good morning' });
  assert.deepEqual(greeting(23), { id: 'Selamat malam', en: 'Good evening' });
});
