const test = require('node:test');
const assert = require('node:assert/strict');
const { load, memoryStorage } = require('../helpers/load');

const plain = x => JSON.parse(JSON.stringify(x));

test('a new visitor starts on the current schema with nothing recovered', () => {
  const { TF, storage } = load();
  assert.equal(storage.getItem('tf-schema'), String(TF.storage.SCHEMA));
  assert.equal(TF.storage.report.recovered.length, 0);
  assert.equal(TF.storage.report.migratedFrom, null);
});

test('corrupted keys are reset, and the damaged text is kept aside', () => {
  const storage = memoryStorage({
    'tf-schema': '3',
    'tf-history': '[{"date": 1, "wpm": 50',        // truncated JSON
    'tf-keys': '[1,2,3]',                           // wrong shape: should be an object
    'tf-meta': JSON.stringify({ xp: 120, days: {} })
  });
  const { TF } = load({ storage });
  assert.deepEqual(plain(TF.storage.report.recovered).sort(), ['tf-history', 'tf-keys']);
  assert.equal(storage.getItem('tf-history'), null);
  assert.equal(storage.getItem('tf-corrupt-tf-history'), '[{"date": 1, "wpm": 50');
  assert.deepEqual(plain(TF.profile.history()), []);
  assert.equal(TF.profile.meta().xp, 120, 'healthy keys are untouched');
});

test('TypeFast 1 data (no schema key) migrates to the current schema', () => {
  const storage = memoryStorage({
    'tf-history': JSON.stringify([{ date: 1700000000000, label: 'time 30', wpm: 52, raw: 58, acc: 95.2, consistency: 71, time: 30 }]),
    'tf-keys': JSON.stringify({ a: { hit: 40, miss: 3 } })
  });
  const { TF } = load({ storage });
  assert.equal(TF.storage.report.migratedFrom, 1);
  assert.equal(storage.getItem('tf-schema'), String(TF.storage.SCHEMA));
  assert.equal(TF.profile.history()[0].kind, 'test');
  assert.equal(TF.profile.keys().a.hit, 40);
});

test('TypeFast 2 data gains a creature collection and a clamped learn count', () => {
  const storage = memoryStorage({
    'tf-meta': JSON.stringify({ xp: 10, ach: {}, days: {} }),
    'tf-learn': JSON.stringify({ count: 99, lessons: 4, log: [] })
  });
  const { TF } = load({ storage });
  assert.equal(TF.storage.report.migratedFrom, 2);
  assert.deepEqual(plain(TF.profile.meta().creatures), {});
  assert.equal(TF.profile.learn().count, 26);
});

test('data written by a newer version is left alone', () => {
  const storage = memoryStorage({ 'tf-schema': '99', 'tf-meta': JSON.stringify({ xp: 5, future: true }) });
  load({ storage });
  assert.equal(storage.getItem('tf-schema'), '99');
  assert.equal(JSON.parse(storage.getItem('tf-meta')).future, true);
});

function seeded() {
  const { TF, storage } = load();
  TF.store.set('tf-history', [{ date: 1700000000000, label: 'words 25', kind: 'test', wpm: 61, raw: 64, acc: 97, consistency: 80, time: 22 }]);
  TF.store.set('tf-keys', { e: { hit: 10, miss: 1, ms: 210, n: 11 } });
  TF.store.set('tf-meta', { xp: 300, goal: 10, ach: { first: 1 }, days: { '2026-12-01': 120 }, creatures: { octopus: 1 } });
  TF.store.set('tf-learn', { count: 9, lessons: 12, log: [{ date: 1, wpm: 30, acc: 96 }] });
  return { TF, storage };
}

test('export then import restores the same progress in another browser', () => {
  const a = seeded().TF;
  const file = JSON.parse(JSON.stringify(a.profile.exportAll()));
  assert.equal(file.app, 'typimal');
  assert.equal(file.schema, a.storage.SCHEMA);

  const b = load().TF;
  const res = b.profile.importAll(file);
  assert.equal(res.dropped, 0);
  // imports are normalised (missing fields get defaults), so compare with the normalised original
  assert.deepEqual(plain(b.profile.history()), plain(a.storage.clean['tf-history'](a.profile.history())));
  assert.deepEqual(plain(b.profile.keys()), plain(a.profile.keys()));
  assert.equal(b.profile.meta().xp, 300);
  assert.equal(b.profile.learn().count, 9);
});

test('import rejects files that are not Typimal exports or are from the future', () => {
  const { TF } = load();
  assert.throws(() => TF.profile.importAll(null), /not a JSON object/);
  assert.throws(() => TF.profile.importAll({ app: 'something-else', hist: [] }), /not a Typimal export/);
  assert.throws(() => TF.profile.importAll({ app: 'typimal', schema: 99, hist: [] }), /newer version/);
  assert.throws(() => TF.profile.importAll({ app: 'typimal', schema: 3, hist: 'nope' }), /wrong format/);
  assert.throws(() => TF.profile.importAll({ app: 'typimal', schema: 3 }), /no progress/);
});

test('old TypeFast exports still import, and damaged entries are skipped', () => {
  const { TF } = load();
  const res = TF.profile.importAll({
    app: 'typefast', version: 2,
    hist: [{ date: 1700000000000, label: 'time 30', wpm: 40, acc: 95 }, { wpm: 'fast' }, null],
    keys: { e: { hit: 3, miss: 0 }, broken: 'x' }
  });
  assert.equal(res.dropped, 3);
  assert.equal(TF.profile.history().length, 1);
  assert.equal(TF.profile.history()[0].kind, 'test');
});

test('importing backs up the previous data, and restoring is reversible', () => {
  const { TF } = seeded();
  TF.profile.importAll({ app: 'typimal', schema: 3, hist: [] });
  assert.equal(TF.profile.history().length, 0);
  assert.equal(TF.storage.backupInfo().reason, 'before import');

  assert.ok(TF.storage.restoreBackup());
  assert.equal(TF.profile.history()[0].wpm, 61);
  assert.equal(TF.profile.meta().xp, 300);

  // the data replaced by the restore is itself kept, so the restore can be undone
  assert.equal(TF.storage.backupInfo().reason, 'before restore');
  TF.storage.restoreBackup();
  assert.equal(TF.profile.history().length, 0);
});

test('reset keeps a backup', () => {
  const { TF } = seeded();
  TF.profile.resetAll();
  assert.equal(TF.profile.meta().xp, 0);
  TF.storage.restoreBackup();
  assert.equal(TF.profile.meta().xp, 300);
});
