import test from 'node:test';
import assert from 'node:assert/strict';
import { chapterAt, chooseLanguage } from '../src/page.js';

test('the language follows the browser until the reader chooses', () => {
  assert.equal(chooseLanguage(null, 'id-ID'), 'id');
  assert.equal(chooseLanguage(null, 'en-GB'), 'en');
  assert.equal(chooseLanguage('en', 'id-ID'), 'en');
  assert.equal(chooseLanguage('nonsense', 'fr'), 'en');
});

test('chapters advance evenly and stop at both ends', () => {
  const tops = [0, 800, 2000];
  assert.equal(chapterAt(tops, -50), 0);
  assert.equal(chapterAt(tops, 400), 0.5);
  assert.equal(chapterAt(tops, 800), 1);
  assert.equal(chapterAt(tops, 1400), 1.5);
  assert.equal(chapterAt(tops, 9000), 2);
});
