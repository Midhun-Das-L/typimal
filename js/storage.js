/*
 * Storage safety: schema versions, migrations, validation, corrupted-data recovery,
 * and a one-step backup that is taken before any import or reset.
 *
 * Runs once at load, before anything reads progress. Every stored key has a shape
 * (array or object). A key that fails to parse or has the wrong shape is copied to
 * `tf-corrupt-<key>` (so nothing is silently lost) and reset to its default.
 */
(() => {
  'use strict';
  const TF = window.TF;
  const S = TF.store;

  const SCHEMA = 3;
  const VERSION_KEY = 'tf-schema';
  const BACKUP_KEY = 'tf-backup';

  // every key the app persists, with the shape it must have
  const KEYS = {
    'tf-history': 'array', 'tf-pbs': 'object', 'tf-keys': 'object', 'tf-bigrams': 'object',
    'tf-conf': 'object', 'tf-learn': 'object', 'tf-meta': 'object', 'tf-settings': 'object'
  };
  // names used in export files
  const EXPORT_NAMES = { hist: 'tf-history', pbs: 'tf-pbs', keys: 'tf-keys', bi: 'tf-bigrams', conf: 'tf-conf', learn: 'tf-learn', meta: 'tf-meta' };

  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const num = (v, d = 0) => (typeof v === 'number' && isFinite(v)) ? v : d;
  const shapeOk = (v, shape) => shape === 'array' ? Array.isArray(v) : isObj(v);

  function rawGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function rawSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  /* ---------- sanitisers: make any stored value safe to use ---------- */
  const clean = {
    'tf-history': list => list.filter(h => isObj(h) && num(h.date, NaN) > 0 && num(h.wpm, NaN) >= 0)
      .map(h => ({
        date: h.date, label: String(h.label || 'test'), kind: h.kind || (String(h.label || '').startsWith('sprint') ? 'sprint' : 'test'),
        wpm: Math.round(num(h.wpm)), raw: Math.round(num(h.raw, h.wpm)), acc: Math.min(100, Math.max(0, num(h.acc))),
        consistency: Math.round(num(h.consistency)), time: Math.max(0, num(h.time)), practice: !!h.practice
      })),
    'tf-pbs': o => Object.fromEntries(Object.entries(o).filter(([, p]) => isObj(p) && num(p.wpm, NaN) >= 0)
      .map(([k, p]) => [k, { wpm: Math.round(p.wpm), acc: num(p.acc), date: num(p.date, Date.now()) }])),
    'tf-keys': o => Object.fromEntries(Object.entries(o).filter(([k, s]) => k.length <= 5 && isObj(s)).map(([k, s]) => {
      const out = { hit: Math.max(0, Math.round(num(s.hit))), miss: Math.max(0, Math.round(num(s.miss))) };
      if (num(s.ms) > 0) { out.ms = s.ms; out.n = Math.max(1, Math.round(num(s.n, 1))); }
      if (num(s.best) > 0) out.best = Math.round(s.best);
      return [k, out];
    })),
    'tf-bigrams': o => Object.fromEntries(Object.entries(o).filter(([, b]) => isObj(b) && num(b.ms) > 0).map(([k, b]) => [k, { ms: b.ms, n: Math.max(1, Math.round(num(b.n, 1))) }])),
    'tf-conf': o => Object.fromEntries(Object.entries(o).filter(([, m]) => isObj(m)).map(([e, m]) =>
      [e, Object.fromEntries(Object.entries(m).filter(([, n]) => num(n) > 0).map(([t, n]) => [t, Math.round(n)]))])),
    'tf-learn': o => ({
      count: Math.min(26, Math.max(6, Math.round(num(o.count, 6)))),
      lessons: Math.max(0, Math.round(num(o.lessons))),
      log: (Array.isArray(o.log) ? o.log : []).filter(e => isObj(e) && num(e.wpm, NaN) >= 0).slice(-300)
    }),
    'tf-meta': o => ({
      xp: Math.max(0, Math.round(num(o.xp))), goal: Math.min(120, Math.max(1, Math.round(num(o.goal, 10)))),
      ach: isObj(o.ach) ? o.ach : {}, days: isObj(o.days) ? Object.fromEntries(Object.entries(o.days).filter(([, v]) => num(v) > 0)) : {},
      creatures: isObj(o.creatures) ? o.creatures : {}
    }),
    'tf-settings': o => o
  };

  /* ---------- migrations: each takes the store from version n to n + 1 ---------- */
  const MIGRATIONS = {
    // v1 (TypeFast 1): history entries had no kind; key stats had only hit/miss
    1: () => {
      const h = S.get('tf-history', null);
      if (Array.isArray(h)) S.set('tf-history', h.map(x => isObj(x) && !x.kind ? { ...x, kind: String(x.label || '').startsWith('sprint') ? 'sprint' : 'test' } : x));
    },
    // v2 (TypeFast 2): meta had no creatures map; learn count could drift out of range
    2: () => {
      const m = S.get('tf-meta', null);
      if (isObj(m) && !isObj(m.creatures)) S.set('tf-meta', { ...m, creatures: {} });
      const l = S.get('tf-learn', null);
      if (isObj(l)) S.set('tf-learn', clean['tf-learn'](l));
    }
  };

  const report = { recovered: [], migratedFrom: null };

  function detectVersion() {
    const v = parseInt(rawGet(VERSION_KEY), 10);
    if (v > 0) return v;
    const hasData = Object.keys(KEYS).some(k => rawGet(k) != null);
    if (!hasData) return SCHEMA;               // brand-new visitor
    return rawGet('tf-meta') != null ? 2 : 1;  // TypeFast 2 added tf-meta
  }

  function recoverCorrupt() {
    for (const [k, shape] of Object.entries(KEYS)) {
      const raw = rawGet(k);
      if (raw == null) continue;
      let ok = false;
      try { ok = shapeOk(JSON.parse(raw), shape); } catch (e) { ok = false; }
      if (!ok) {
        rawSet(`tf-corrupt-${k}`, raw);
        S.del(k);
        report.recovered.push(k);
      }
    }
  }

  function init() {
    recoverCorrupt();
    let v = detectVersion();
    if (v > SCHEMA) return; // written by a newer version: leave it alone
    if (v < SCHEMA) report.migratedFrom = v;
    while (v < SCHEMA) {
      try { MIGRATIONS[v] && MIGRATIONS[v](); } catch (e) { /* a failed migration must not block the app */ }
      v++;
    }
    rawSet(VERSION_KEY, String(SCHEMA));
  }

  /* ---------- backups ---------- */
  function snapshot() {
    const data = {};
    Object.keys(KEYS).forEach(k => { const v = S.get(k, null); if (v != null) data[k] = v; });
    return data;
  }
  function backup(reason) {
    return S.set(BACKUP_KEY, { date: Date.now(), reason: reason || 'manual', schema: SCHEMA, data: snapshot() });
  }
  function backupInfo() {
    const b = S.get(BACKUP_KEY, null);
    return isObj(b) && isObj(b.data) ? { date: b.date, reason: b.reason } : null;
  }
  function restoreBackup() {
    const b = S.get(BACKUP_KEY, null);
    if (!isObj(b) || !isObj(b.data)) return false;
    const current = snapshot();
    Object.keys(KEYS).forEach(k => S.del(k));
    Object.entries(b.data).forEach(([k, v]) => { if (KEYS[k] && shapeOk(v, KEYS[k])) S.set(k, clean[k](v)); });
    S.set(BACKUP_KEY, { date: Date.now(), reason: 'before restore', schema: SCHEMA, data: current }); // restore is undoable
    return true;
  }

  /* ---------- import validation ---------- */
  /**
   * Check an export file before anything is written.
   * Returns { ok, errors, data, dropped } where data maps storage keys to sanitised values.
   */
  function validateImport(obj) {
    const errors = [];
    if (!isObj(obj)) return { ok: false, errors: ['The file is not a JSON object.'], data: {}, dropped: 0 };
    if (!['typimal', 'typefast'].includes(obj.app)) errors.push('This is not a Typimal export.');
    const schema = num(obj.schema, num(obj.version, 1));
    if (schema > SCHEMA) errors.push('This export comes from a newer version of Typimal. Update the app first.');
    const data = {};
    let dropped = 0, any = false;
    for (const [name, key] of Object.entries(EXPORT_NAMES)) {
      const v = obj[name];
      if (v == null) continue;
      if (!shapeOk(v, KEYS[key])) { errors.push(`"${name}" has the wrong format.`); continue; }
      const c = clean[key](v);
      if (Array.isArray(v)) dropped += v.length - c.length;
      else if (key !== 'tf-learn' && key !== 'tf-meta') dropped += Object.keys(v).length - Object.keys(c).length;
      data[key] = c;
      any = true;
    }
    if (!any && !errors.length) errors.push('The export contains no progress.');
    return { ok: !errors.length, errors, data, dropped };
  }

  function applyImport(result) {
    backup('before import');
    Object.entries(result.data).forEach(([k, v]) => S.set(k, v));
    rawSet(VERSION_KEY, String(SCHEMA));
  }

  function exportAll() {
    const o = { app: 'typimal', schema: SCHEMA, appVersion: TF.VERSION, exported: new Date().toISOString() };
    Object.entries(EXPORT_NAMES).forEach(([n, k]) => { o[n] = S.get(k, null); });
    return o;
  }

  /* ---------- merging two devices' progress (cloud sync) ---------- */
  /**
   * Combine two exports into one. Merging is idempotent (merging the same data
   * twice changes nothing) and order-independent for everything except your
   * daily goal, which the first argument (this device) keeps.
   */
  function merge(a, b) {
    a = a || {}; b = b || {};
    const objOr = v => (isObj(v) ? v : {});
    const histKey = h => `${h.date}|${h.label}|${h.wpm}`;
    const hist = new Map();
    [...(Array.isArray(a.hist) ? a.hist : []), ...(Array.isArray(b.hist) ? b.hist : [])].forEach(h => { if (isObj(h)) hist.set(histKey(h), h); });

    const pickBy = (x, y, score) => {
      const out = { ...objOr(x) };
      Object.entries(objOr(y)).forEach(([k, v]) => { if (!(k in out) || score(v) > score(out[k])) out[k] = v; });
      return out;
    };
    const pbs = pickBy(a.pbs, b.pbs, p => num(p && p.wpm) * 1e13 - num(p && p.date));
    const keys = pickBy(a.keys, b.keys, s => (num(s && s.hit) + num(s && s.miss)) * 1e6 + num(s && s.n));
    const bi = pickBy(a.bi, b.bi, x => num(x && x.n));
    const conf = {};
    [objOr(a.conf), objOr(b.conf)].forEach(c => Object.entries(c).forEach(([e, m]) => {
      conf[e] = conf[e] || {};
      Object.entries(objOr(m)).forEach(([t, n]) => { conf[e][t] = Math.max(conf[e][t] || 0, num(n)); });
    }));

    const la = objOr(a.learn), lb = objOr(b.learn);
    const logs = new Map();
    [...(la.log || []), ...(lb.log || [])].forEach(e => { if (isObj(e)) logs.set(`${e.date}|${e.wpm}`, e); });
    const learn = {
      count: Math.max(num(la.count, 6), num(lb.count, 6)),
      lessons: Math.max(num(la.lessons), num(lb.lessons)),
      log: [...logs.values()].sort((x, y) => num(x.date) - num(y.date)).slice(-300)
    };

    const ma = objOr(a.meta), mb = objOr(b.meta);
    const earliest = (x, y) => {
      const out = { ...objOr(x) };
      Object.entries(objOr(y)).forEach(([k, v]) => { out[k] = k in out ? Math.min(num(out[k]), num(v)) : v; });
      return out;
    };
    const days = { ...objOr(ma.days) };
    Object.entries(objOr(mb.days)).forEach(([d, v]) => { days[d] = Math.max(num(days[d]), num(v)); });
    const meta = {
      xp: Math.max(num(ma.xp), num(mb.xp)),
      goal: num(ma.goal, num(mb.goal, 10)),
      ach: earliest(ma.ach, mb.ach),
      creatures: earliest(ma.creatures, mb.creatures),
      days
    };

    return {
      app: 'typimal', schema: SCHEMA, appVersion: TF.VERSION, exported: new Date().toISOString(),
      hist: [...hist.values()].sort((x, y) => num(x.date) - num(y.date)).slice(-1000),
      pbs, keys, bi, conf, learn, meta
    };
  }

  /** Write merged progress from a sync. Takes a backup the first time on this device. */
  function applySync(merged) {
    const result = validateImport(merged);
    if (!result.ok) return false;
    if (!S.get('tf-sync', null)) backup('before first sync');
    Object.entries(result.data).forEach(([k, v]) => S.set(k, v));
    return true;
  }

  TF.storage = { SCHEMA, KEYS, init, report, backup, backupInfo, restoreBackup, validateImport, applyImport, exportAll, clean, snapshot, merge, applySync };
  init();
})();
