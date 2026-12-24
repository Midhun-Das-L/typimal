/*
 * The learner profile: per-key speed and accuracy, letter pairs, confusions,
 * XP and levels, daily practice and streaks, achievements, and coaching insights.
 * Everything is stored in localStorage; nothing leaves the browser.
 */
(() => {
  'use strict';
  const TF = window.TF;
  const S = TF.store;
  const K = {
    hist: 'tf-history', pbs: 'tf-pbs', keys: 'tf-keys', bi: 'tf-bigrams',
    conf: 'tf-conf', learn: 'tf-learn', meta: 'tf-meta'
  };
  const P = TF.profile = {};

  P.history = () => S.get(K.hist, []);
  P.pbs = () => S.get(K.pbs, {});
  P.keys = () => S.get(K.keys, {});
  P.bigrams = () => S.get(K.bi, {});
  P.confusions = () => S.get(K.conf, {});
  P.learn = () => Object.assign({ count: 6, lessons: 0, log: [] }, S.get(K.learn, {}));
  P.saveLearn = l => S.set(K.learn, l);
  P.meta = () => Object.assign({ xp: 0, ach: {}, days: {}, goal: 10 }, S.get(K.meta, {}));
  P.saveMeta = m => S.set(K.meta, m);

  const ALPHA = 0.12; // weight of each new timing sample in the running average
  const ewma = (prev, x) => prev ? prev * (1 - ALPHA) + x * ALPHA : x;

  /* ---------- levels ---------- */
  P.xpForLevel = L => Math.round(100 * Math.pow(L - 1, 1.5));
  P.level = xp => {
    let L = 1;
    while (P.xpForLevel(L + 1) <= xp) L++;
    const lo = P.xpForLevel(L), hi = P.xpForLevel(L + 1);
    return { level: L, into: xp - lo, need: hi - lo, pct: (xp - lo) / (hi - lo) };
  };
  P.xpFor = r => {
    const words = r.chars[0] / 5;
    const accF = Math.pow(TF.clamp(r.acc, 0, 100) / 100, 2);
    return Math.max(1, Math.round(words * accF * (1 + Math.min(r.wpm, 150) / 100)));
  };

  /* ---------- days & streaks ---------- */
  P.todaySeconds = (m = P.meta()) => m.days[TF.dayKey()] || 0;
  P.streak = (m = P.meta()) => {
    const d = new Date();
    if (!m.days[TF.dayKey(d)]) d.setDate(d.getDate() - 1);
    let n = 0;
    while (m.days[TF.dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  };

  /* ---------- recording a finished session ---------- */
  P.record = r => {
    // per-key accuracy and speed
    const keys = P.keys();
    for (const [k, s] of Object.entries(r.keyStats)) {
      const a = keys[k] || (keys[k] = { hit: 0, miss: 0 });
      a.hit += s.hit; a.miss += s.miss;
    }
    for (const [k, arr] of Object.entries(r.timings)) {
      const a = keys[k] || (keys[k] = { hit: 0, miss: 0 });
      for (const ms of arr) { a.ms = ewma(a.ms, ms); a.n = (a.n || 0) + 1; }
      if (a.n >= 10) { const w = Math.round(TF.msToWpm(a.ms)); if (!a.best || w > a.best) a.best = w; }
    }
    S.set(K.keys, keys);

    const bis = P.bigrams();
    for (const [b, arr] of Object.entries(r.bigrams)) {
      const a = bis[b] || (bis[b] = { n: 0 });
      for (const ms of arr) { a.ms = ewma(a.ms, ms); a.n++; }
    }
    S.set(K.bi, bis);

    const conf = P.confusions();
    for (const [e, m] of Object.entries(r.confusions)) {
      const a = conf[e] || (conf[e] = {});
      for (const [t, n] of Object.entries(m)) a[t] = (a[t] || 0) + n;
    }
    S.set(K.conf, conf);

    // history, personal bests (tests only; lessons are logged separately)
    let pb = null;
    if (r.kind === 'learn') {
      const l = P.learn();
      l.lessons++;
      l.log.push({ date: r.date, wpm: r.wpm, acc: r.acc, count: l.count, focus: r.focus || null, minConf: r.minConf ?? null });
      if (l.log.length > 300) l.log.splice(0, l.log.length - 300);
      P.saveLearn(l);
    } else {
      const hist = P.history();
      hist.push({ date: r.date, label: r.label, kind: r.kind, wpm: r.wpm, raw: r.raw, acc: r.acc, consistency: r.consistency, time: r.time, practice: !!r.practice });
      if (hist.length > 1000) hist.splice(0, hist.length - 1000);
      S.set(K.hist, hist);
      if (!r.practice && !r.challenge) {
        const pbs = P.pbs();
        const prev = pbs[r.label];
        if (!prev || r.wpm > prev.wpm) {
          pbs[r.label] = { wpm: r.wpm, acc: r.acc, date: r.date };
          S.set(K.pbs, pbs);
          pb = { first: !prev, prev: prev ? prev.wpm : 0 };
        }
      }
    }

    // xp, practice time, achievements
    const m = P.meta();
    const before = P.level(m.xp);
    const gained = P.xpFor(r);
    m.xp += gained;
    const day = TF.dayKey();
    m.days[day] = (m.days[day] || 0) + r.time;
    let newCreature = false;
    if (r.creature) {
      m.creatures = m.creatures || {};
      if (!m.creatures[r.creature]) { m.creatures[r.creature] = Date.now(); newCreature = true; }
    }
    const after = P.level(m.xp);
    P.saveMeta(m);
    const unlocked = P.checkAchievements(r);
    return { pb, xp: { gained, before, after, total: m.xp }, unlocked, newCreature };
  };

  /* ---------- achievements ---------- */
  P.ACHIEVEMENTS = [
    { id: 'first', name: 'First steps', desc: 'Finish a test or lesson', test: () => true },
    { id: 'sprint', name: 'One-minute wonder', desc: 'Finish the one-minute test', test: c => c.r.kind === 'sprint' },
    { id: 'zoo3', name: 'Field guide', desc: 'Discover 3 typing creatures', test: c => Object.keys(c.m.creatures || {}).length >= 3 },
    { id: 'zoo9', name: 'Full menagerie', desc: 'Discover all 9 typing creatures', test: c => Object.keys(c.m.creatures || {}).length >= 9 },
    { id: 'wpm40', name: 'Cruising', desc: 'Reach 40 wpm in a test', test: c => c.r.kind !== 'learn' && c.r.wpm >= 40 },
    { id: 'wpm60', name: 'Quick fingers', desc: 'Reach 60 wpm in a test', test: c => c.r.kind !== 'learn' && c.r.wpm >= 60 },
    { id: 'wpm80', name: 'Flow state', desc: 'Reach 80 wpm in a test', test: c => c.r.kind !== 'learn' && c.r.wpm >= 80 },
    { id: 'wpm100', name: 'Triple digits', desc: 'Reach 100 wpm in a test', test: c => c.r.kind !== 'learn' && c.r.wpm >= 100 },
    { id: 'wpm130', name: 'Lightning', desc: 'Reach 130 wpm in a test', test: c => c.r.kind !== 'learn' && c.r.wpm >= 130 },
    { id: 'perfect', name: 'Flawless', desc: '100% accuracy over 100+ characters', test: c => c.r.acc >= 100 && c.r.chars[0] >= 100 },
    { id: 'steady', name: 'Metronome', desc: '85% consistency in a 30s+ test', test: c => c.r.kind !== 'learn' && c.r.consistency >= 85 && c.r.time >= 30 },
    { id: 'marathon', name: 'Marathon', desc: 'Finish a 120-second test', test: c => c.r.timed >= 120 },
    { id: 'coder', name: 'Code monkey', desc: 'Finish a code test', test: c => c.r.kind === 'code' },
    { id: 'reader', name: 'Well read', desc: 'Finish a long quote', test: c => /^quote long/.test(c.r.label || '') },
    { id: 'challenger', name: 'Challenger', desc: "Beat a friend's challenge", test: c => !!c.r.challengeWon },
    { id: 'goal', name: 'Goal getter', desc: 'Hit your daily practice goal', test: c => P.todaySeconds(c.m) >= c.m.goal * 60 },
    { id: 'streak3', name: 'On a roll', desc: 'Practise 3 days in a row', test: c => P.streak(c.m) >= 3 },
    { id: 'streak7', name: 'Week warrior', desc: 'Practise 7 days in a row', test: c => P.streak(c.m) >= 7 },
    { id: 'streak30', name: 'Habit formed', desc: 'Practise 30 days in a row', test: c => P.streak(c.m) >= 30 },
    { id: 'n10', name: 'Getting serious', desc: 'Finish 10 sessions', test: c => c.sessions >= 10 },
    { id: 'n100', name: 'Centurion', desc: 'Finish 100 sessions', test: c => c.sessions >= 100 },
    { id: 'half', name: 'Halfway there', desc: 'Unlock 13 letters in Learn', test: c => c.l.count >= 13 },
    { id: 'alphabet', name: 'Full alphabet', desc: 'Unlock all 26 letters in Learn', test: c => c.l.count >= 26 },
    { id: 'night', name: 'Night owl', desc: 'Practise between midnight and 4am', test: () => new Date().getHours() < 4 }
  ];

  P.checkAchievements = r => {
    const m = P.meta();
    const l = P.learn();
    const ctx = { r, m, l, sessions: P.history().length + l.lessons };
    const fresh = [];
    for (const a of P.ACHIEVEMENTS) {
      if (m.ach[a.id]) continue;
      let ok = false;
      try { ok = a.test(ctx); } catch (e) { ok = false; }
      if (ok) { m.ach[a.id] = Date.now(); fresh.push(a); }
    }
    if (fresh.length) P.saveMeta(m);
    return fresh;
  };

  /* ---------- learn helpers ---------- */
  P.MIN_SAMPLES = 15;
  P.confidence = (k, targetMs, keys = P.keys()) => {
    const a = keys[k];
    if (!a || !a.n || !a.ms) return 0;
    return (targetMs / a.ms) * Math.min(1, a.n / P.MIN_SAMPLES);
  };

  /**
   * The unlock rule: once every learned letter is at confidence 1 or more,
   * the next letter in TF.LEARN_ORDER unlocks. Pure, so it can be tested.
   */
  P.learnStep = (count, keys, targetMs) => {
    const n = Math.min(26, Math.max(6, count));
    const letters = TF.LEARN_ORDER.slice(0, n);
    const confs = letters.map(k => P.confidence(k, targetMs, keys));
    const minConf = Math.min(...confs);
    const unlock = minConf >= 1 && n < 26 ? TF.LEARN_ORDER[n] : null;
    return { letters, confs, minConf, unlock, count: unlock ? n + 1 : n };
  };

  /* ---------- finger, pair and confusion analysis ---------- */
  P.fingerStats = (layout = 'qwerty', keys = P.keys()) => {
    const fmap = TF.fingerMap(layout);
    const acc = {};
    for (const [k, s] of Object.entries(keys)) {
      const f = fmap[k];
      if (!f || f === 'th') continue;
      const a = acc[f] || (acc[f] = { msW: 0, n: 0, hit: 0, miss: 0, keys: [] });
      a.hit += s.hit; a.miss += s.miss;
      if (s.n && s.ms) { a.msW += s.ms * s.n; a.n += s.n; }
      if (/^[a-z]$/.test(k)) a.keys.push(k);
    }
    return TF.FINGER_ORDER.map(f => {
      const a = acc[f];
      if (!a) return { f, name: TF.FINGERS[f], ms: 0, n: 0, miss: 0, keys: [] };
      return { f, name: TF.FINGERS[f], ms: a.n ? a.msW / a.n : 0, n: a.n, miss: a.hit + a.miss ? a.miss / (a.hit + a.miss) : 0, keys: a.keys };
    });
  };

  P.slowBigrams = (min = 6, bis = P.bigrams()) =>
    Object.entries(bis).filter(([, b]) => b.n >= min && b.ms).sort((a, b) => b[1].ms - a[1].ms);

  P.topConfusions = (conf = P.confusions()) => {
    const out = [];
    for (const [e, m] of Object.entries(conf)) for (const [t, n] of Object.entries(m)) out.push({ expected: e, typed: t, n });
    return out.sort((a, b) => b.n - a.n);
  };

  P.weakKeys = (keys = P.keys(), min = 8) => Object.entries(keys)
    .filter(([k, s]) => /^[a-z]$/.test(k) && s.hit + s.miss >= min && s.miss > 0)
    .map(([k, s]) => [k, s.miss / (s.hit + s.miss)])
    .sort((a, b) => b[1] - a[1]);

  /* ---------- the coach ---------- */
  P.insights = (layout = 'qwerty') => {
    const out = [];
    const hist = P.history();
    const keys = P.keys();

    const fingers = P.fingerStats(layout, keys).filter(f => f.n >= 20);
    if (fingers.length >= 4) {
      const all = TF.mean(fingers.map(f => f.ms));
      const slow = fingers.reduce((a, b) => b.ms > a.ms ? b : a);
      const gap = slow.ms / all - 1;
      if (gap > 0.12) {
        out.push({
          tone: 'warn', title: `Your ${slow.name} is the slow link`,
          body: `It averages ${Math.round(TF.msToWpm(slow.ms))} wpm per key, ${Math.round(gap * 100)}% slower than your finger average. A short drill on ${slow.keys.slice(0, 5).join(' ')} will even it out.`,
          action: { label: 'Drill these keys', type: 'keys', keys: slow.keys }
        });
      }
    }

    const conf = P.topConfusions().filter(c => /^[a-z]$/.test(c.expected) && c.n >= 3);
    if (conf.length) {
      const c = conf[0];
      out.push({
        tone: 'warn', title: `You often hit '${c.typed === ' ' ? 'space' : c.typed}' instead of '${c.expected}'`,
        body: `That swap has happened ${c.n} times. Slow down slightly on words with '${c.expected}' and let the correct finger find it.`,
        action: { label: `Practise '${c.expected}'`, type: 'keys', keys: [c.expected] }
      });
    }

    const pairs = P.slowBigrams().filter(([b]) => /^[a-z]{2}$/.test(b)).slice(0, 4);
    if (pairs.length >= 2) {
      out.push({
        tone: 'info', title: 'Your slowest letter pairs',
        body: pairs.map(([b, s]) => `<b>${TF.esc(b)}</b> ${Math.round(s.ms)} ms`).join(' · ') + '. Transitions like these are where most speed is hiding.',
        html: true,
        action: { label: 'Drill these pairs', type: 'bigrams', bigrams: pairs.map(p => p[0]) }
      });
    }

    const recent = hist.filter(h => !h.practice).slice(-10);
    if (recent.length >= 5) {
      const acc = TF.mean(recent.map(h => h.acc));
      const wpm = TF.mean(recent.map(h => h.wpm));
      if (acc < 94) {
        out.push({
          tone: 'warn', title: 'Accuracy first, then speed',
          body: `Your last ${recent.length} tests average ${acc.toFixed(1)}% accuracy. Below about 95%, corrections eat your speed. Try stop-on-error mode for a few tests.`,
          action: { label: 'Turn on stop on error', type: 'setting', key: 'strict', value: true }
        });
      } else if (acc >= 97) {
        const target = Math.round(wpm + 5);
        out.push({
          tone: 'good', title: 'Clean typing. Time to push',
          body: `You're at ${acc.toFixed(1)}% accuracy. Race a pace caret set a little above your average (${target} wpm) to stretch your speed.`,
          action: { label: `Pace caret at ${target} wpm`, type: 'pace', wpm: target }
        });
      }
    }

    if (hist.length >= 10) {
      const a = TF.mean(hist.slice(-5).map(h => h.wpm));
      const b = TF.mean(hist.slice(-10, -5).map(h => h.wpm));
      const d = a - b;
      if (d >= 2) out.push({ tone: 'good', title: `Up ${Math.round(d)} wpm recently`, body: `Your last five tests average ${Math.round(a)} wpm against ${Math.round(b)} for the five before. Keep the rhythm going.` });
      else if (d <= -4) out.push({ tone: 'info', title: 'A dip is normal', body: `Your last five tests are ${Math.round(-d)} wpm slower. Fatigue shows up fast in typing; a short break often brings it straight back.` });
    }

    if (!out.length) {
      out.push({ tone: 'info', title: 'The coach is listening', body: 'Finish a few lessons or tests and you will see notes here about your slowest fingers, the keys you mix up and the letter pairs holding you back.' });
    }
    return out;
  };

  /* ---------- data (validation, migrations and backups live in js/storage.js) ---------- */
  P.exportAll = () => TF.storage.exportAll();
  P.importAll = o => {
    const result = TF.storage.validateImport(o);
    if (!result.ok) throw new Error(result.errors.join(' '));
    TF.storage.applyImport(result);
    return result;
  };
  P.resetAll = () => { TF.storage.backup('before reset'); Object.values(K).forEach(k => S.del(k)); };
  P.resetLearn = () => { TF.storage.backup('before Learn reset'); S.del(K.learn); };
})();
