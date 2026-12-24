const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load');

const plain = x => JSON.parse(JSON.stringify(x));

test('PKCE challenge matches the RFC 7636 test vector', async () => {
  const { TF } = load();
  // RFC 7636, Appendix B
  assert.equal(await TF.cloud.challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});

test('PKCE verifiers are long, URL-safe and unique', () => {
  const { TF } = load();
  const a = TF.cloud.randomVerifier(), b = TF.cloud.randomVerifier();
  assert.match(a, /^[A-Za-z0-9_-]{43,128}$/);
  assert.notEqual(a, b);
});

const laptop = {
  app: 'typimal', schema: 3,
  hist: [{ date: 100, label: 'time 30', kind: 'test', wpm: 50, raw: 52, acc: 96, consistency: 70, time: 30 }],
  pbs: { 'time 30': { wpm: 50, acc: 96, date: 100 } },
  keys: { e: { hit: 100, miss: 4, ms: 200, n: 90 }, q: { hit: 5, miss: 2, ms: 400, n: 5 } },
  bi: { th: { ms: 150, n: 30 } },
  conf: { t: { r: 3 } },
  learn: { count: 8, lessons: 10, log: [{ date: 10, wpm: 30, acc: 95 }] },
  meta: { xp: 500, goal: 15, ach: { first: 100, wpm40: 150 }, days: { '2026-12-01': 300 }, creatures: { octopus: 200 } }
};
const phone = {
  app: 'typimal', schema: 3,
  hist: [{ date: 200, label: 'sprint 60', kind: 'sprint', wpm: 62, raw: 66, acc: 97, consistency: 75, time: 60 }],
  pbs: { 'time 30': { wpm: 58, acc: 95, date: 210 }, 'sprint 60': { wpm: 62, acc: 97, date: 200 } },
  keys: { e: { hit: 20, miss: 1, ms: 180, n: 15 }, z: { hit: 9, miss: 1, ms: 380, n: 8 } },
  bi: { th: { ms: 140, n: 10 }, he: { ms: 130, n: 12 } },
  conf: { t: { r: 5, y: 1 } },
  learn: { count: 11, lessons: 4, log: [{ date: 20, wpm: 34, acc: 96 }] },
  meta: { xp: 320, goal: 10, ach: { first: 90, sprint: 205 }, days: { '2026-12-01': 120, '2026-12-02': 600 }, creatures: { octopus: 250, hummingbird: 260 } }
};

test('merging two devices keeps the best and the union of everything', () => {
  const { TF } = load();
  const m = TF.storage.merge(laptop, phone);
  assert.equal(m.hist.length, 2);
  assert.equal(m.pbs['time 30'].wpm, 58);
  assert.equal(m.pbs['sprint 60'].wpm, 62);
  assert.equal(m.keys.e.n, 90, 'the key with more samples wins');
  assert.ok(m.keys.q && m.keys.z);
  assert.equal(m.bi.th.n, 30);
  assert.equal(m.conf.t.r, 5);
  assert.equal(m.learn.count, 11);
  assert.equal(m.learn.log.length, 2);
  assert.equal(m.meta.xp, 500);
  assert.equal(m.meta.goal, 15, 'this device keeps its own goal');
  assert.equal(m.meta.ach.first, 90, 'earliest unlock date wins');
  assert.equal(m.meta.days['2026-12-02'], 600);
  assert.deepEqual(Object.keys(m.meta.creatures).sort(), ['hummingbird', 'octopus']);
});

test('merging is idempotent, so syncing again never double counts', () => {
  const { TF } = load();
  const once = TF.storage.merge(laptop, phone);
  const twice = TF.storage.merge(once, phone);
  const strip = x => { const y = plain(x); delete y.exported; return y; };
  assert.deepEqual(strip(twice), strip(once));
  assert.deepEqual(strip(TF.storage.merge(once, once)), strip(once));
});

test('a merged result is accepted by import validation', () => {
  const { TF } = load();
  const m = TF.storage.merge(laptop, phone);
  assert.equal(TF.storage.validateImport(m).ok, true);
  assert.ok(TF.storage.applySync(m));
  assert.equal(TF.profile.history().length, 2);
  assert.equal(TF.storage.backupInfo().reason, 'before first sync');
});

test('cloud stays off without a project URL and key', () => {
  const { TF } = load({ files: ['js/util.js', 'js/storage.js', 'js/cloud.js'] });
  assert.equal(TF.cloud.enabled, false);
});
