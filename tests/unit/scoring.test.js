const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load');

const { TF } = load();
const S = TF.scoring;

test('perfect words count every character plus the spaces between them', () => {
  const words = ['the', 'cat', 'sat'];
  const typed = ['the', 'cat', 'sat'];
  // two committed words (3+1 each) and the last word typed but not followed by a space
  assert.equal(S.correctChars(words, typed, 2), 11);
});

test('a word with a typo contributes nothing once it is committed', () => {
  const words = ['the', 'cat', 'sat'];
  const typed = ['the', 'cst', 'sa'];
  assert.equal(S.correctChars(words, typed, 2), 4 + 2); // "the " + correct prefix "sa"
});

test('the current word only counts while it is a correct prefix', () => {
  assert.equal(S.currentCorrect(['house'], ['hou'], 0), 3);
  assert.equal(S.currentCorrect(['house'], ['hoX'], 0), 0);
  assert.equal(S.currentCorrect(['house'], ['houses'], 0), 0);
});

test('code-mode line breaks never add characters', () => {
  const words = ['let', '\n', 'x'];
  const typed = ['let', '\n', 'x'];
  assert.equal(S.correctChars(words, typed, 2), 4 + 1);
});

test('wpm, cpm and accuracy follow the standard definitions', () => {
  assert.equal(S.wpm(250, 60), 50);        // 250 chars / 5 per minute
  assert.equal(S.cpm(250, 60), 250);
  assert.equal(S.wpm(50, 12), 50);         // 50 chars in 12 s → 250 per minute → 50 wpm
  assert.equal(S.wpm(10, 0), 0);
  assert.equal(S.accuracy(97, 100), 97);
  assert.equal(S.accuracy(2, 3), 66.7);
  assert.equal(S.accuracy(0, 0), 0);
});

test('character breakdown separates correct, incorrect, extra and missed', () => {
  const words = ['abc', 'de', 'fgh'];
  const typed = ['abX', 'deZZ', 'f'];
  const c = S.charCounts(words, typed, 2);
  assert.equal(c.correct, 2 + 2 + 1);
  assert.equal(c.incorrect, 1);
  assert.equal(c.extra, 2);
  assert.equal(c.missed, 0);
  assert.equal(c.typedChars, 4 + 5 + 1);
});

test('skipped letters in a committed word are counted as missed', () => {
  const c = S.charCounts(['hello', 'x'], ['he', ''], 1);
  assert.equal(c.missed, 3);
});

test('consistency is 100 for an even pace and drops as it varies', () => {
  assert.equal(S.consistency([60, 60, 60, 60]), 100);
  const steady = S.consistency([58, 62, 60, 61]);
  const jumpy = S.consistency([20, 90, 35, 110]);
  assert.ok(steady > 90, `steady was ${steady}`);
  assert.ok(jumpy < steady, 'a jumpy pace should score lower');
  assert.ok(jumpy >= 0 && jumpy <= 100);
  assert.equal(S.consistency([0, 0, 0]), 0);
});
