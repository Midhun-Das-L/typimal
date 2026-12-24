const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load');

const session = (timings = {}) => ({
  kind: 'test', label: 'time 30', date: Date.now(), wpm: 50, raw: 52, acc: 97, consistency: 80, time: 30,
  chars: [250, 5, 0, 0], keyStats: {}, timings, bigrams: {}, confusions: {}
});

test('key speed is an exponential moving average with alpha 0.12', () => {
  const { TF } = load();
  TF.profile.record(session({ e: [200] }));
  assert.equal(TF.profile.keys().e.ms, 200);          // first sample is taken as is
  TF.profile.record(session({ e: [100] }));
  const k = TF.profile.keys().e;
  assert.ok(Math.abs(k.ms - (200 * 0.88 + 100 * 0.12)) < 1e-9, `ms was ${k.ms}`);
  assert.equal(k.n, 2);
});

test('letter pairs and mix-ups accumulate across sessions', () => {
  const { TF } = load();
  const s = session();
  s.bigrams = { th: [150, 170] };
  s.confusions = { t: { r: 2 } };
  TF.profile.record(s);
  TF.profile.record({ ...s, confusions: { t: { r: 1, y: 1 } } });
  assert.equal(TF.profile.bigrams().th.n, 4);
  assert.equal(TF.profile.confusions().t.r, 3);
  assert.equal(TF.profile.topConfusions()[0].typed, 'r');
});

test('confidence is target time over average time, scaled until 15 samples', () => {
  const { TF } = load();
  const keys = { e: { hit: 0, miss: 0, ms: 200, n: 15 }, n: { hit: 0, miss: 0, ms: 200, n: 3 } };
  assert.equal(TF.profile.confidence('e', 300, keys), 1.5);
  assert.ok(Math.abs(TF.profile.confidence('n', 300, keys) - 0.3) < 1e-9);
  assert.equal(TF.profile.confidence('z', 300, keys), 0);
});

function keysAt(ms, letters, n = 20) {
  return Object.fromEntries(letters.map(l => [l, { hit: 50, miss: 1, ms, n }]));
}

test('the next letter unlocks only when every learned letter is ready', () => {
  const { TF } = load();
  const first6 = TF.LEARN_ORDER.slice(0, 6);
  const target = TF.wpmToMs(35); // ≈ 343 ms per key

  const ready = TF.profile.learnStep(6, keysAt(300, first6), target);
  assert.equal(ready.unlock, TF.LEARN_ORDER[6]);
  assert.equal(ready.count, 7);

  const keys = keysAt(300, first6);
  keys[first6[2]].ms = 500; // one slow key holds everything back
  const held = TF.profile.learnStep(6, keys, target);
  assert.equal(held.unlock, null);
  assert.equal(held.count, 6);
  assert.ok(held.minConf < 1);
});

test('unlocking stops at 26 letters and the count is clamped', () => {
  const { TF } = load();
  const all = TF.profile.learnStep(26, keysAt(100, TF.LEARN_ORDER), 400);
  assert.equal(all.unlock, null);
  assert.equal(all.count, 26);
  assert.equal(TF.profile.learnStep(2, {}, 400).letters.length, 6);
});

test('levels, XP and streaks', () => {
  const { TF } = load();
  const P = TF.profile;
  assert.equal(P.level(0).level, 1);
  assert.equal(P.level(P.xpForLevel(2)).level, 2);
  assert.equal(P.level(P.xpForLevel(5) - 1).level, 4);
  const day = d => TF.dayKey(new Date(Date.now() - d * 86400000));
  assert.equal(P.streak({ days: { [day(0)]: 60, [day(1)]: 30, [day(2)]: 10, [day(4)]: 10 } }), 3);
  assert.equal(P.streak({ days: { [day(1)]: 60, [day(2)]: 60 } }), 2, 'a streak survives until the day is over');
  assert.equal(P.streak({ days: { [day(3)]: 60 } }), 0);
});
