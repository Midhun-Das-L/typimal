/*
 * Typimal — app wiring.
 *   1. settings          5. results
 *   2. header & live     6. progress page
 *   3. learn mode        7. settings drawer & command palette
 *   4. test mode         8. routing, shortcuts, boot
 */
(() => {
  'use strict';
  const TF = window.TF;
  const { $, $$, esc, clamp, mean, store } = TF;
  const P = TF.profile;
  const WORDS = window.TF_WORDS || ['type', 'fast'];
  const QUOTES = window.TF_QUOTES || [];
  const CODE = window.TF_CODE || {};

  /* ===================== 1. settings ===================== */
  const DEFAULTS = {
    theme: 'paper', fontSize: 'm', focusMode: true,
    mode: 'time', time: 30, words: 25, quote: 'medium', codeLang: 'javascript',
    punctuation: false, numbers: false, keyboard: false, fingers: true, layout: 'qwerty',
    caret: 'line', smoothCaret: true, paceOn: false, pace: 'pb', paceWpm: 60,
    strict: false, blind: false, sound: false, soundStyle: 'soft', volume: 0.5,
    target: 35, introSeen: false, highContrast: false, reduceMotion: false,
    custom: 'The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs.'
  };
  const settings = Object.assign({}, DEFAULTS, store.get('tf-settings', {}));
  const save = () => store.set('tf-settings', settings);
  const THEMES = [['paper', 'Paper'], ['dune', 'Dune'], ['sakura', 'Sakura'], ['ink', 'Ink'], ['lagoon', 'Lagoon'], ['aurora', 'Aurora']];

  function applySettings() {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.size = settings.fontSize;
    root.dataset.contrast = settings.highContrast ? 'high' : 'normal';
    root.classList.toggle('reduce-motion', !!settings.reduceMotion);
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
    if (bg) $('meta[name="theme-color"]').setAttribute('content', bg);
    document.body.classList.toggle('focus-mode', !!settings.focusMode);
    $('#testKb').hidden = !settings.keyboard;
    ['#learnKb', '#testKb', '#heatKeyboard'].forEach(sel => { const b = $(sel); if (b._layout && b._layout !== settings.layout) b._layout = null; });
    renderKeyboards();
    if (learnEng) learnEng.refresh();
    if (testEng) testEng.refresh();
    syncConfig();
    TF.redrawCharts();
  }
  function setSetting(k, v, { quiet } = {}) {
    settings[k] = v;
    save();
    applySettings();
    if (!quiet) renderSettings();
  }

  /* ===================== 2. header & live bars ===================== */
  function updateHeader() {
    const m = P.meta();
    const sec = P.todaySeconds(m);
    const goal = m.goal || 10;
    const pct = clamp(sec / (goal * 60) * 100, 0, 100);
    $('#goalRing').setAttribute('stroke-dasharray', `${pct} 100`);
    $('#goalChip').classList.toggle('done', pct >= 100);
    $('#goalText').textContent = `${Math.floor(sec / 60)}/${goal}m`;
    const st = P.streak(m);
    $('#streakText').textContent = st;
    $('#streakWrap').classList.toggle('lit', st > 0);
    const lv = P.level(m.xp);
    $('#levelText').textContent = lv.level;
    $('#levelBar').style.width = (lv.pct * 100).toFixed(1) + '%';
    $('#levelChip').title = `Level ${lv.level}: ${lv.into}/${lv.need} XP to level ${lv.level + 1}`;
  }

  // live bars are built once and then only their text changes, so typing stays cheap
  function renderLive(bar, live, kbSel, fingerSel) {
    if (!bar._parts) {
      bar.innerHTML = '<span class="counter"></span><span class="live-stat"><span></span> wpm</span><span class="live-stat"><span></span>% acc</span>';
      bar._parts = [bar.querySelector('.counter'), ...bar.querySelectorAll('.live-stat span')];
    }
    const counter = String(live.timed ? (live.started ? live.remaining : live.timed) : `${live.done}/${live.total}`);
    const vals = [counter, String(live.wpm), String(live.acc)];
    bar._parts.forEach((n, i) => { if (n.textContent !== vals[i]) n.textContent = vals[i]; });
    bar.classList.toggle('is-running', live.started);
    const kb = $(kbSel);
    const finger = kb && !kb.hidden ? TF.lightKey(kb, live.next) : '';
    const fh = $(fingerSel);
    if (fh) {
      const key = `${finger}|${live.next}`;
      if (fh._key === key) return;
      fh._key = key;
      fh.innerHTML = finger && live.next != null
        ? `next <kbd>${live.next === ' ' ? 'space' : live.next === '\n' ? 'enter' : esc(live.next)}</kbd> with your <b>${finger}</b>${TF.needsShift(live.next) ? ' + shift' : ''}`
        : '';
    }
  }

  function renderKeyboards() {
    const lk = $('#learnKb');
    if (lk._layout !== settings.layout) TF.renderKeyboard(lk, settings.layout, { fingers: settings.fingers });
    lk.classList.toggle('show-fingers', !!settings.fingers);
    const tk = $('#testKb');
    if (!tk.hidden && tk._layout !== settings.layout) TF.renderKeyboard(tk, settings.layout, { fingers: settings.fingers });
    tk.classList.toggle('show-fingers', !!settings.fingers);
    markLockedKeys();
  }

  /* ===================== 3. learn mode ===================== */
  let learnEng = null;
  const learnState = { focus: null, selected: null, last: null, prev: null };
  const targetMs = () => TF.wpmToMs(settings.target);
  const learnLetters = () => TF.LEARN_ORDER.slice(0, clamp(P.learn().count, 6, 26));

  function focusLetter(letters, keys) {
    let best = letters[letters.length - 1], bc = Infinity;
    for (const l of letters) {
      const c = P.confidence(l, targetMs(), keys);
      if (c < bc - 1e-9) { bc = c; best = l; }
    }
    return best;
  }

  function newLesson() {
    TF.rng = Math.random;
    const letters = learnLetters();
    const focus = focusLetter(letters, P.keys());
    learnState.focus = focus;
    learnEng.load({ words: TF.lessonWords(letters, focus, 14), label: 'learn', kind: 'learn', focus });
    renderLearnPanel();
    learnEng.focus();
  }

  function markLockedKeys() {
    const kb = $('#learnKb');
    if (!kb._keys) return;
    const unlocked = new Set(learnLetters());
    Object.entries(kb._keys).forEach(([k, node]) => {
      node.classList.toggle('locked', k !== ' ' && !unlocked.has(k));
      node.classList.toggle('focus', k === learnState.focus);
    });
  }

  function onLessonFinish(r) {
    r.focus = learnState.focus;
    if (!r.valid) { newLesson(); return; }
    const out = P.record(r);
    const l = P.learn();
    const step = P.learnStep(l.count, P.keys(), targetMs());
    l.log[l.log.length - 1].minConf = Math.round(step.minConf * 1000) / 1000;
    const unlockedLetter = step.unlock;
    l.count = step.count;
    P.saveLearn(l);
    learnState.prev = learnState.last;
    learnState.last = r;
    afterSession(out);
    TF.announce(`Lesson done: ${r.wpm} words per minute, ${Math.round(r.acc)} percent accuracy.${unlockedLetter ? ` New key unlocked: ${unlockedLetter}.` : ''}`);
    if (unlockedLetter) {
      TF.toast(`New key unlocked: <kbd>${esc(unlockedLetter)}</kbd>`, { html: true, icon: '🔓', ms: 3500 });
      TF.confetti();
      if (l.count >= 13) announceBadges(P.checkAchievements(r));
    }
    newLesson();
  }

  function deltaHTML(cur, prev, unit = '') {
    if (prev == null) return '';
    const d = Math.round((cur - prev) * 10) / 10;
    if (!d) return '<span class="flat">±0</span>';
    return `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}${unit}</span>`;
  }

  function renderLearnPanel() {
    const l = P.learn();
    const keys = P.keys();
    const tms = targetMs();
    const unlocked = learnLetters();
    const focus = learnState.focus;

    // key strip
    $('#keyStrip').innerHTML = TF.LEARN_ORDER.map((k, i) => {
      const inc = i < unlocked.length;
      const c = inc ? clamp(P.confidence(k, tms, keys), 0, 1) : 0;
      const a = keys[k];
      const cls = !inc ? 'locked' : c >= 1 ? 'mastered' : '';
      const tip = !inc ? `${k}: locked` : a && a.ms ? `${k}: ${Math.round(TF.msToWpm(a.ms))} wpm, ${a.n} timed keystrokes` : `${k}: no data yet`;
      const label = !inc ? `${k}, locked` : `${k}, ${Math.round(c * 100)}% ready${k === focus ? ', focus key' : ''}`;
      return `<button class="kt ${cls}${k === focus ? ' focus' : ''}${k === learnState.selected ? ' sel' : ''}" data-k="${k}" style="--p:${Math.round(c * 100)}" title="${esc(tip)}" aria-label="${esc(label)}"${inc ? ` aria-pressed="${k === learnState.selected}"` : ' tabindex="-1" aria-disabled="true"'}>${k}</button>`;
    }).join('');

    // metrics
    const last = learnState.last || (l.log.length ? l.log[l.log.length - 1] : null);
    const prev = learnState.last ? learnState.prev || (l.log.length > 1 ? l.log[l.log.length - 2] : null) : (l.log.length > 1 ? l.log[l.log.length - 2] : null);
    $('#lSpeed').textContent = last ? last.wpm : '–';
    $('#lAcc').textContent = last ? Math.round(last.acc) : '–';
    $('#lSpeedD').innerHTML = last && prev ? deltaHTML(last.wpm, prev.wpm) : '';
    $('#lAccD').innerHTML = last && prev ? deltaHTML(Math.round(last.acc), Math.round(prev.acc), '%') : '';
    $('#lLessons').textContent = l.lessons;
    $('#lLetters').textContent = `${unlocked.length} of 26 letters`;

    // focus / selected key card
    const k = learnState.selected || focus;
    const a = keys[k];
    const w = a && a.ms ? Math.round(TF.msToWpm(a.ms)) : 0;
    $('#fcLetter').textContent = k;
    $('#fcTitle').textContent = k === focus ? 'Focus key' : 'Key details';
    $('#fcFinger').textContent = TF.fingerOf(k, settings.layout) ? TF.FINGERS[TF.fingerOf(k, settings.layout)] : '';
    const scaleMax = Math.max(settings.target * 1.5, w);
    $('#fcBar').style.width = (w / scaleMax * 100).toFixed(1) + '%';
    $('#fcBar').classList.toggle('hit', w >= settings.target);
    $('#fcTarget').style.left = (settings.target / scaleMax * 100).toFixed(1) + '%';
    const acc = a && a.hit + a.miss ? (a.hit / (a.hit + a.miss) * 100).toFixed(1) : null;
    $('#fcMeta').innerHTML = a && a.ms
      ? `<b>${w}</b> / ${settings.target} wpm${acc ? ` · ${acc}% accurate` : ''}${a.best ? ` · best ${a.best}` : ''}`
      : 'No timing data yet. Type a lesson.';

    // forecast
    const ff = $('#forecastText');
    if (unlocked.length >= 26) {
      ff.textContent = 'All 26 letters unlocked. Raise your target speed in settings to keep growing.';
    } else {
      const next = TF.LEARN_ORDER[unlocked.length];
      const series = l.log.filter(e => e.count === unlocked.length && e.minConf != null).slice(-12).map(e => e.minConf);
      let text = `Get every key to ${settings.target} wpm to unlock <kbd>${next}</kbd>.`;
      if (series.length >= 3) {
        const n = series.length, xs = series.map((_, i) => i);
        const mx = mean(xs), my = mean(series);
        const slope = xs.reduce((s, x, i) => s + (x - mx) * (series[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
        const lastC = series[n - 1];
        if (slope > 0.003 && lastC < 1) {
          const lessons = Math.ceil((1 - lastC) / slope);
          text = `About <b>${lessons}</b> more lesson${lessons === 1 ? '' : 's'} to unlock <kbd>${next}</kbd> at your current rate.`;
        } else if (lastC < 1) {
          text = `Your slowest key is holding <kbd>${next}</kbd> back. Steady, even keystrokes help more than bursts.`;
        }
      }
      ff.innerHTML = text;
    }

    // chart
    const log = l.log.slice(-40);
    TF.lineChart($('#learnChart'), {
      xs: log.map((_, i) => i + 1), height: 180, target: settings.target,
      lines: [{ values: log.map(e => e.wpm), area: true }],
      xFmt: x => `#${x}`,
      tip: i => `lesson ${l.lessons - log.length + i + 1}<br>${log[i].wpm} wpm · ${Math.round(log[i].acc)}%${log[i].focus ? `<br>focus ${esc(log[i].focus)}` : ''}`
    });
    markLockedKeys();
  }

  $('#keyStrip').addEventListener('click', e => {
    const b = e.target.closest('.kt');
    if (!b || b.classList.contains('locked')) return;
    learnState.selected = learnState.selected === b.dataset.k ? null : b.dataset.k;
    renderLearnPanel();
    learnEng.focus();
  });
  $('#introGo').addEventListener('click', () => { settings.introSeen = true; save(); $('#learnIntro').hidden = true; learnEng.focus(); });

  /* ===================== 4. test mode ===================== */
  let testEng = null;
  let gen = { capNext: true };
  let challenge = null;   // { s, m, n, ..., w } while racing a friend
  let lastResult = null;
  let stopReplay = null;

  const quoteLen = q => q.text.length <= 100 ? 'short' : q.text.length <= 250 ? 'medium' : 'long';

  const genWords = (n, pool = WORDS, punct = settings.punctuation, nums = settings.numbers, endSentence = true) =>
    TF.testWords(n, { pool, punct, nums, endSentence, state: gen });

  const flagLabel = (p, n) => (p ? ' + punctuation' : '') + (n ? ' + numbers' : '');

  /** Build a test from settings (or a challenge description). Everything random uses the seed. */
  function buildSpec(c) {
    c = c || {
      m: settings.mode, n: settings.mode === 'words' ? settings.words : settings.time,
      q: settings.quote, l: settings.codeLang, p: settings.punctuation, nu: settings.numbers, s: TF.newSeed()
    };
    TF.useSeed(c.s);
    gen = { capNext: true };
    const base = { seed: c.s, challengeDesc: c };
    switch (c.m) {
      case 'words':
        return { ...base, words: genWords(c.n, WORDS, c.p, c.nu), label: `words ${c.n}${flagLabel(c.p, c.nu)}`, kind: 'test' };
      case 'quote': {
        let qi = c.qi;
        if (qi == null) {
          const pool = QUOTES.map((q, i) => [q, i]).filter(([q]) => c.q === 'all' || quoteLen(q) === c.q);
          qi = (pool.length ? TF.pick(pool) : [null, 0])[1];
          c.qi = qi;
        }
        const q = QUOTES[qi] || QUOTES[0];
        return { ...base, words: q.text.split(/\s+/), quote: q, label: `quote ${quoteLen(q)}`, kind: 'test' };
      }
      case 'code': {
        const list = CODE[c.l] || CODE.javascript || [];
        let ci = c.ci;
        if (ci == null) { ci = Math.floor(TF.rng() * list.length); c.ci = ci; }
        const t = TF.codeTokens(list[ci] || 'const ok = true;');
        return { ...base, words: t.words, indent: t.indent, label: `code ${c.l}`, kind: 'code' };
      }
      case 'custom': {
        const words = String(settings.custom || '').trim().split(/\s+/).filter(Boolean);
        return { ...base, words: words.length ? words : genWords(25), label: 'custom', kind: 'test', noShare: true };
      }
      default:
        return { ...base, words: genWords(120, WORDS, c.p, c.nu, false), timed: c.n, label: `time ${c.n}${flagLabel(c.p, c.nu)}`, kind: 'test' };
    }
  }

  function paceFor(label) {
    if (challenge) return challenge.w;
    if (!settings.paceOn) return 0;
    if (settings.pace === 'custom') return settings.paceWpm;
    if (settings.pace === 'avg') {
      const h = P.history().filter(x => x.label === label).slice(-10);
      return h.length ? Math.round(mean(h.map(x => x.wpm))) : 0;
    }
    const pb = P.pbs()[label];
    return pb ? pb.wpm : 0;
  }

  function newTest(spec) {
    if (stopReplay) { stopReplay(); stopReplay = null; }
    spec = spec || buildSpec(challenge || null);
    spec.paceWpm = paceFor(spec.label);
    $('#results').hidden = true;
    $('#testStage').hidden = false;
    $('#replayBox').hidden = true;
    document.body.classList.remove('typing');
    testEng.load(spec);
    testEng.focus();
    renderChallengeBanner();
  }

  function renderChallengeBanner() {
    const b = $('#challengeBanner');
    b.hidden = !challenge;
    if (challenge) $('#challengeText').innerHTML = `Challenge from ${esc(challenge.by || 'a friend')}: beat <b>${challenge.w} wpm</b> at ${challenge.a}% accuracy. The ghost caret shows their pace.`;
    $('#config').classList.toggle('disabled', !!challenge);
  }

  function drillSpec(kind, items) {
    TF.rng = Math.random;
    gen = { capNext: true };
    let pool = [];
    if (kind === 'keys') {
      const letters = items.filter(k => /^[a-z]$/.test(k)).slice(0, 5);
      if (!letters.length) { TF.toast('No weak keys to drill yet.'); return null; }
      WORDS.forEach(w => { const s = letters.reduce((n, l) => n + (w.split(l).length - 1), 0); for (let i = 0; i < Math.min(s, 3); i++) pool.push(w); });
      return { words: genWords(36, pool.length >= 10 ? pool : WORDS, false, false), label: `drill ${letters.join(' ')}`, kind: 'test', practice: true };
    }
    const pairs = items.slice(0, 5);
    pool = WORDS.filter(w => pairs.some(p => w.includes(p)));
    const all = new Set(TF.LEARN_ORDER);
    while (pool.length < 16) {
      const p = TF.pick(pairs);
      let w = '';
      for (let t = 0; t < 40 && !w.includes(p); t++) w = TF.pseudoWord(all, Math.random, 3, 7);
      pool.push(w.includes(p) ? w : p + TF.pseudoWord(all, Math.random, 2, 4));
    }
    return { words: genWords(36, pool, false, false), label: `drill ${pairs.join(' ')}`, kind: 'test', practice: true };
  }

  function startDrill(kind, items) {
    const spec = drillSpec(kind, items);
    if (!spec) return;
    challenge = null;
    go('test');
    newTest(spec);
  }

  function runAction(a) {
    if (!a) return;
    if (a.type === 'keys') startDrill('keys', a.keys);
    else if (a.type === 'bigrams') startDrill('bigrams', a.bigrams);
    else if (a.type === 'setting') { setSetting(a.key, a.value); TF.toast('Setting updated'); }
    else if (a.type === 'pace') { settings.pace = 'custom'; settings.paceWpm = a.wpm; settings.paceOn = true; save(); applySettings(); go('test'); newTest(); TF.toast(`Racing a ${a.wpm} wpm pace caret`); }
  }

  /* config bar */
  function syncConfig() {
    $$('#config [data-toggle]').forEach(b => b.setAttribute('aria-pressed', !!settings[b.dataset.toggle]));
    $$('#config [data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === settings.mode));
    $$('#config [data-time]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.time === settings.time));
    $$('#config [data-words]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.words === settings.words));
    $$('#config [data-quote]').forEach(b => b.setAttribute('aria-pressed', b.dataset.quote === settings.quote));
    $$('#config [data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === settings.codeLang));
    $$('#config .opts').forEach(g => { g.hidden = g.dataset.for !== settings.mode; });
    const noFlags = ['quote', 'code', 'custom'].includes(settings.mode);
    $$('#config .flags .chip').forEach(b => { b.disabled = noFlags; });
  }

  $('#config').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || challenge) return;
    const d = b.dataset;
    if (d.action === 'custom') { openCustom(); return; }
    if (d.toggle) settings[d.toggle] = !settings[d.toggle];
    else if (d.mode) { settings.mode = d.mode; if (d.mode === 'custom' && !settings.custom) { openCustom(); return; } }
    else if (d.time) settings.time = +d.time;
    else if (d.words) settings.words = +d.words;
    else if (d.quote) settings.quote = d.quote;
    else if (d.lang) settings.codeLang = d.lang;
    save();
    applySettings();
    if (d.toggle === 'keyboard') { testEng.refresh(); testEng.focus(); return; }
    if (d.toggle === 'paceOn') TF.toast(settings.paceOn ? `Pace caret on (${settings.pace === 'custom' ? settings.paceWpm + ' wpm' : settings.pace === 'avg' ? 'your average' : 'your best'})` : 'Pace caret off');
    newTest();
  });

  function openCustom() {
    $('#customText').value = settings.custom || '';
    $('#customDialog').showModal();
    setTimeout(() => $('#customText').focus(), 30);
  }
  $('#customForm').addEventListener('submit', e => {
    if (!e.submitter || e.submitter.value !== 'ok') return;
    const clean = $('#customText').value.replace(/\s+/g, ' ').trim();
    if (!clean) { TF.toast('Add some text first.'); return; }
    settings.custom = clean.slice(0, 5000);
    settings.mode = 'custom';
    save(); applySettings(); go('test'); newTest();
  });
  $('#customDialog').addEventListener('close', () => activeEngine() && activeEngine().focus());

  /* ===================== 5. results ===================== */
  function afterSession(out, { badges = true } = {}) {
    updateHeader();
    TF.cloud.scheduleSync();
    if (out.xp.after.level > out.xp.before.level) {
      TF.toast(`Level up! You're now level ${out.xp.after.level}`, { icon: '⬆️', ms: 3500 });
      TF.confetti();
    }
    if (badges) announceBadges(out.unlocked);
  }
  function announceBadges(list) {
    if (!list.length) return;
    const text = list.length === 1 ? `Achievement: <b>${esc(list[0].name)}</b>` : `${list.length} achievements: <b>${list.map(a => esc(a.name)).join(', ')}</b>`;
    TF.toast(text, { html: true, icon: '🏅', ms: 3800 });
  }

  function onTestFinish(r) {
    TF.announce(`Test finished. ${r.wpm} words per minute, ${Math.round(r.acc)} percent accuracy.`);
    lastResult = r;
    r.practice = !!r.spec.practice;
    r.challenge = !!challenge;
    if (challenge) r.challengeWon = r.valid && r.wpm > challenge.w;
    const out = r.valid ? P.record(r) : { pb: null, xp: null, unlocked: [] };
    if (r.valid) afterSession(out, { badges: false });
    showResults(r, out);
  }

  function runInsight(r) {
    const avgs = Object.entries(r.timings).filter(([, a]) => a.length >= 3).map(([k, a]) => [k, mean(a)]);
    if (avgs.length >= 4) {
      const overall = mean(avgs.map(x => x[1]));
      const slow = avgs.reduce((a, b) => b[1] > a[1] ? b : a);
      if (slow[1] > overall * 1.35) {
        return { text: `Your slowest key this round was <kbd>${esc(slow[0])}</kbd> at ${Math.round(slow[1])} ms, ${Math.round((slow[1] / overall - 1) * 100)}% slower than your average key.`, action: { label: `Drill ${slow[0]}`, type: 'keys', keys: [slow[0]] } };
      }
    }
    const miss = Object.entries(r.keyStats).filter(([k, s]) => /^[a-z]$/.test(k) && s.miss >= 2).sort((a, b) => b[1].miss - a[1].miss)[0];
    if (miss) return { text: `<kbd>${esc(miss[0])}</kbd> tripped you up ${miss[1].miss} times. A 30-second drill on it pays off quickly.`, action: { label: `Drill ${miss[0]}`, type: 'keys', keys: [miss[0]] } };
    if (r.acc >= 98 && r.consistency >= 75) return { text: 'Clean and steady. Turn on the pace caret to push past your best.', action: { label: 'Race my best', type: 'setting', key: 'paceOn', value: true } };
    return null;
  }

  function showResults(r, out) {
    document.body.classList.remove('typing');
    $('#testStage').hidden = true;
    $('#results').hidden = false;
    $('#rWpm').textContent = r.wpm;
    $('#rAcc').textContent = `${Math.round(r.acc)}%`;
    $('#rType').textContent = r.label;
    $('#rRaw').textContent = r.raw;
    $('#rCons').textContent = `${r.consistency}%`;
    $('#rChars').textContent = r.chars.join('/');
    $('#rTime').textContent = `${r.time}s`;

    const pb = out.pb;
    $('#rPb').hidden = !pb;
    if (pb) {
      $('#rPbText').textContent = pb.first ? 'First result for this test' : `New personal best (+${r.wpm - pb.prev})`;
      if (!pb.first) TF.confetti(innerWidth * 0.25, innerHeight * 0.35);
    }

    const ch = $('#chResult');
    ch.hidden = !challenge;
    if (challenge) {
      const won = r.challengeWon;
      ch.className = 'challenge-result ' + (won ? 'won' : 'lost');
      ch.innerHTML = won
        ? `<b>You won the challenge.</b> ${r.wpm} wpm against ${challenge.w}. Send it back with your score.`
        : !r.valid
          ? `<b>That run didn't count.</b> It was too short or had too many errors. Press <kbd>tab</kbd> <kbd>enter</kbd> to race again.`
          : `<b>Not this time.</b> ${r.wpm} wpm against ${challenge.w}. Press <kbd>tab</kbd> <kbd>enter</kbd> to try the same text again.`;
      if (won) TF.confetti();
    }

    const xr = $('#xpRow');
    xr.hidden = !out.xp;
    if (out.xp) {
      $('#xpGain').textContent = `+${out.xp.gained} XP`;
      $('#xpLevel').textContent = `Lv ${out.xp.after.level}`;
      const bar = $('#xpBar');
      bar.style.transition = 'none';
      bar.style.width = (out.xp.after.level > out.xp.before.level ? 0 : out.xp.before.pct * 100) + '%';
      requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transition = ''; bar.style.width = (out.xp.after.pct * 100) + '%'; }));
    }

    const badges = $('#rBadges');
    badges.hidden = !out.unlocked.length;
    badges.innerHTML = out.unlocked.map(a => `<span class="badge-chip"><span class="medal"></span>${esc(a.name)}</span>`).join('');

    const note = $('#rNote');
    note.hidden = r.valid;
    if (!r.valid) note.textContent = 'This run was too short or too rough to count, so it was not saved.';

    const tip = runInsight(r);
    const tipEl = $('#rTip');
    tipEl.hidden = !tip;
    if (tip) {
      tipEl.innerHTML = `<span class="tip-icon">💡</span><span>${tip.text}</span>${tip.action ? `<button class="btn small">${esc(tip.action.label)}</button>` : ''}`;
      const btn = tipEl.querySelector('button');
      if (btn) btn.onclick = () => runAction(tip.action);
    }

    const q = $('#rQuote');
    q.hidden = !r.spec.quote;
    if (r.spec.quote) q.innerHTML = `${esc(r.spec.quote.text)}<cite>${esc(r.spec.quote.source)}</cite>`;

    const missed = Object.entries(r.keyStats).filter(([, s]) => s.miss > 0).sort((a, b) => b[1].miss - a[1].miss).slice(0, 8);
    $('#rKeysWrap').hidden = !missed.length;
    $('#rKeys').innerHTML = missed.map(([k, s]) => `<span class="key-chip"><b>${k === ' ' ? 'space' : esc(k)}</b><small>×${s.miss}</small></span>`).join('');
    $('#practiceBtn').hidden = !missed.some(([k]) => /^[a-z]$/.test(k));
    $('#shareBtn').hidden = !!r.spec.noShare || !!r.spec.practice || !r.valid;
    $('#replayBtn').hidden = !r.frames.length;

    TF.lineChart($('#rChart'), {
      xs: r.samples.map(s => s.t), target: r.spec.paceWpm || 0,
      lines: [{ values: r.samples.map(s => s.wpm), area: true }, { values: r.samples.map(s => s.raw) }],
      errors: r.samples.map(s => s.err),
      xFmt: x => `${x}s`,
      tip: i => { const s = r.samples[i]; return `${s.t}s<br>wpm ${s.wpm}<br>raw ${s.raw}${s.err ? `<br><span class="t-err">errors ${s.err}</span>` : ''}`; }
    });
    $('#results').focus({ preventScroll: true });
  }

  function playReplay(speed = 1) {
    if (!lastResult) return;
    if (stopReplay) stopReplay();
    $('#replayBox').hidden = false;
    $$('#replaySpeed .chip').forEach(b => b.setAttribute('aria-pressed', +b.dataset.speed === speed));
    stopReplay = TF.replay($('#replayView'), lastResult, speed, () => { stopReplay = null; });
  }

  $('#nextBtn').addEventListener('click', () => newTest());
  $('#restartBtn').addEventListener('click', () => newTest());
  $('#repeatBtn').addEventListener('click', () => { if (lastResult) newTest({ ...lastResult.spec, words: [...lastResult.spec.words] }); });
  $('#replayBtn').addEventListener('click', () => playReplay(1));
  $('#replaySpeed').addEventListener('click', e => { const b = e.target.closest('[data-speed]'); if (b) playReplay(+b.dataset.speed); });
  $('#practiceBtn').addEventListener('click', () => {
    if (!lastResult) return;
    const keys = Object.entries(lastResult.keyStats).filter(([, s]) => s.miss > 0).sort((a, b) => b[1].miss - a[1].miss).map(x => x[0]);
    startDrill('keys', keys);
  });
  $('#shareBtn').addEventListener('click', async () => {
    if (!lastResult) return;
    const c = { ...lastResult.spec.challengeDesc, w: lastResult.wpm, a: Math.round(lastResult.acc) };
    delete c.by;
    const url = `${location.origin}${location.pathname}#challenge=${TF.encode(c)}`;
    try { await navigator.clipboard.writeText(url); TF.toast('Challenge link copied. Send it to a friend.', { icon: '🔗' }); }
    catch (e) { window.prompt('Copy this challenge link:', url); }
  });
  $('#challengeExit').addEventListener('click', () => { challenge = null; history.replaceState(null, '', '#test'); newTest(); });

  /* ===================== 6. progress ===================== */
  let heatMode = 'errors';

  function renderProgress() {
    const hist = P.history();
    const m = P.meta();
    const l = P.learn();
    const lv = P.level(m.xp);
    const tests = hist.filter(h => !h.practice);
    const recent = tests.slice(-10);
    const best = tests.length ? Math.max(...tests.map(h => h.wpm)) : 0;
    const total = Object.values(m.days).reduce((s, x) => s + x, 0);
    const cards = [
      ['level', lv.level, `${lv.into}/${lv.need} xp`, true],
      ['streak', P.streak(m), 'days'],
      ['best', best || '–', best ? 'wpm' : ''],
      ['avg last 10', recent.length ? Math.round(mean(recent.map(h => h.wpm))) : '–', recent.length ? 'wpm' : ''],
      ['accuracy', recent.length ? Math.round(mean(recent.map(h => h.acc))) : '–', recent.length ? '%' : ''],
      ['time typing', TF.fmtDuration(total), `${hist.length + l.lessons} sessions`]
    ];
    $('#statCards').innerHTML = cards.map(([k, v, u, hl]) => `<div class="card${hl ? ' hl' : ''}"><div class="k">${k}</div><div class="v">${v}</div><div class="u">${u}</div></div>`).join('');

    TF.calendar($('#calendar'), m.days, m.goal || 10);
    const activeDays = Object.values(m.days).filter(x => x > 0).length;
    $('#calMeta').textContent = `${activeDays} active day${activeDays === 1 ? '' : 's'} · goal ${m.goal || 10} min`;

    $('#insights').innerHTML = P.insights(settings.layout).map((c, i) => `
      <div class="insight ${c.tone}">
        <div class="insight-title">${esc(c.title)}</div>
        <div class="insight-body">${c.html ? c.body : esc(c.body)}</div>
        ${c.action ? `<button class="btn small" data-insight="${i}">${esc(c.action.label)}</button>` : ''}
      </div>`).join('');
    const ins = P.insights(settings.layout);
    $$('#insights [data-insight]').forEach(b => { b.onclick = () => runAction(ins[+b.dataset.insight].action); });

    const last = tests.slice(-50);
    const avg = last.map((_, i) => Math.round(mean(last.slice(Math.max(0, i - 4), i + 1).map(h => h.wpm))));
    TF.lineChart($('#historyChart'), {
      xs: last.map((_, i) => i + 1), height: 240,
      lines: [{ values: last.map(h => h.wpm), area: true }, { values: avg }],
      xFmt: (x, i) => TF.fmtDate(last[i].date),
      tip: i => `${esc(last[i].label)}<br>${TF.fmtDate(last[i].date, true)}<br>wpm ${last[i].wpm} · acc ${Math.round(last[i].acc)}%`
    });

    renderHeat();
    renderFingers();

    const pairs = P.slowBigrams().filter(([b]) => /^[a-z]{2}$/.test(b)).slice(0, 8);
    $('#pairList').innerHTML = pairs.length
      ? pairs.map(([b, s]) => `<div class="pair"><kbd>${esc(b)}</kbd><span class="pbar"><span style="width:${clamp(s.ms / pairs[0][1].ms * 100, 5, 100)}%"></span></span><span class="pv">${Math.round(s.ms)} ms</span></div>`).join('')
      : '<p class="muted small">Type a few lessons or tests to see which letter-to-letter moves slow you down.</p>';
    $('#pairDrill').hidden = pairs.length < 2;
    $('#pairDrill').onclick = () => startDrill('bigrams', pairs.slice(0, 5).map(p => p[0]));

    const conf = P.topConfusions().filter(c => c.n >= 2).slice(0, 8);
    $('#confList').innerHTML = conf.length
      ? conf.map(c => `<div class="pair conf"><kbd>${esc(c.expected)}</kbd><span class="arrow">→</span><kbd class="bad">${esc(c.typed === ' ' ? 'space' : c.typed)}</kbd><span class="pv">${c.n}×</span><button class="btn small ghost" data-drill="${esc(c.expected)}">drill</button></div>`).join('')
      : '<p class="muted small">No repeated mix-ups yet.</p>';
    $$('#confList [data-drill]').forEach(b => { b.onclick = () => startDrill('keys', [b.dataset.drill]); });

    const got = Object.keys(m.ach).length;
    $('#achMeta').textContent = `${got} of ${P.ACHIEVEMENTS.length}`;
    $('#badges').innerHTML = P.ACHIEVEMENTS.map(a => {
      const t = m.ach[a.id];
      return `<div class="badge${t ? ' got' : ''}" title="${esc(a.desc)}${t ? ` · ${TF.fmtDate(t)}` : ''}"><span class="medal"></span><span class="b-name">${esc(a.name)}</span><span class="b-desc">${esc(a.desc)}</span></div>`;
    }).join('');

    $('#recentTable tbody').innerHTML = hist.length
      ? hist.slice(-12).reverse().map(h => `<tr><td class="dim">${TF.fmtDate(h.date, true)}</td><td>${esc(h.label)}</td><td class="num strong">${h.wpm}</td><td class="num">${Math.round(h.acc)}%</td><td class="num">${h.consistency}%</td></tr>`).join('')
      : '<tr><td colspan="5" class="dim">No tests yet. Lessons from Learn are tracked above.</td></tr>';
    const pbs = Object.entries(P.pbs()).sort((a, b) => b[1].wpm - a[1].wpm);
    $('#pbTable tbody').innerHTML = pbs.length
      ? pbs.map(([k, p]) => `<tr><td>${esc(k)}</td><td class="num strong">${p.wpm}</td><td class="num">${Math.round(p.acc)}%</td></tr>`).join('')
      : '<tr><td colspan="3" class="dim">Your bests show up after a test.</td></tr>';
  }

  function renderHeat() {
    const hk = $('#heatKeyboard');
    if (hk._layout !== settings.layout) TF.renderKeyboard(hk, settings.layout, {});
    hk.classList.toggle('show-fingers', heatMode === 'fingers');
    $$('#heatMode .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.heat === heatMode));
    const keys = P.keys();
    const speeds = Object.values(keys).filter(s => s.n >= 5 && s.ms).map(s => TF.msToWpm(s.ms));
    const lo = Math.min(...speeds), hi = Math.max(...speeds);
    Object.entries(hk._keys).forEach(([k, node]) => {
      const s = keys[k];
      node.style.background = ''; node.style.color = ''; node.title = '';
      node.classList.remove('has-data');
      if (heatMode === 'fingers') { node.title = TF.FINGERS[node.dataset.f]; return; }
      if (heatMode === 'errors') {
        const total = s ? s.hit + s.miss : 0;
        if (total >= 5) {
          const rate = s.miss / total, pct = Math.round(clamp(rate * 6, 0, 1) * 85);
          node.classList.add('has-data');
          node.style.background = `color-mix(in srgb, var(--error) ${pct}%, var(--surface-2))`;
          if (pct > 45) node.style.color = '#fff';
          node.title = `${k === ' ' ? 'space' : k}: ${(rate * 100).toFixed(1)}% missed of ${total}`;
        }
      } else if (s && s.n >= 5 && s.ms) {
        const w = TF.msToWpm(s.ms);
        const t = hi > lo ? (w - lo) / (hi - lo) : 1;
        node.classList.add('has-data');
        node.style.background = `color-mix(in srgb, var(--good) ${Math.round(t * 100)}%, var(--warn))`;
        node.style.color = '#fff';
        node.title = `${k}: ${Math.round(w)} wpm (${Math.round(s.ms)} ms)`;
      }
    });
    $('#heatLegend').innerHTML = heatMode === 'errors' ? '<span>fewer errors</span><span class="heat-bar err"></span><span>more</span>'
      : heatMode === 'speed' ? '<span>slower</span><span class="heat-bar spd"></span><span>faster</span>'
        : TF.FINGER_ORDER.map(f => `<span class="fdot f-${f}"></span>${TF.FINGERS[f].replace('left ', 'L ').replace('right ', 'R ')}`).join(' ');
  }
  $('#heatMode').addEventListener('click', e => { const b = e.target.closest('[data-heat]'); if (b) { heatMode = b.dataset.heat; renderHeat(); } });

  function renderFingers() {
    const fs = P.fingerStats(settings.layout);
    const max = Math.max(1, ...fs.map(f => f.ms ? TF.msToWpm(f.ms) : 0));
    $('#fingerBars').innerHTML = fs.map(f => {
      const w = f.ms ? Math.round(TF.msToWpm(f.ms)) : 0;
      return `<div class="fbar"><span class="fname"><span class="fdot f-${f.f}"></span>${f.name}</span>
        <span class="ftrack"><span class="ffill f-${f.f}" style="width:${w / max * 100}%"></span></span>
        <span class="fval">${w ? w + ' wpm' : '–'}</span><span class="fmiss">${f.n ? (f.miss * 100).toFixed(1) + '%' : ''}</span></div>`;
    }).join('') + '<p class="muted small">Key speed per finger, with the share of keystrokes missed.</p>';
  }

  /* ===================== 7. settings drawer & palette ===================== */
  const SCHEMA = [
    ['Appearance', [
      { key: 'theme', label: 'Theme', type: 'theme' },
      { key: 'fontSize', label: 'Text size', type: 'seg', options: [['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']] },
      { key: 'focusMode', label: 'Fade the interface while typing', type: 'toggle' },
      { key: 'highContrast', label: 'High-contrast text', hint: 'Makes untyped words and secondary text darker.', type: 'toggle' },
      { key: 'reduceMotion', label: 'Reduce motion', hint: 'Turns off animations and confetti. Follows your system setting either way.', type: 'toggle' }
    ]],
    ['Caret', [
      { key: 'caret', label: 'Caret style', type: 'seg', options: [['line', 'line'], ['block', 'block'], ['underline', 'underline']] },
      { key: 'smoothCaret', label: 'Smooth caret', type: 'toggle' },
      { key: 'paceOn', label: 'Pace caret in tests', type: 'toggle' },
      { key: 'pace', label: 'Pace to race', type: 'seg', options: [['pb', 'my best'], ['avg', 'my average'], ['custom', 'custom']], when: () => settings.paceOn },
      { key: 'paceWpm', label: 'Custom pace', type: 'range', min: 20, max: 200, step: 5, unit: 'wpm', when: () => settings.paceOn && settings.pace === 'custom' }
    ]],
    ['Typing', [
      { key: 'strict', label: 'Stop on error', hint: 'Wrong keys are rejected; you must type the right one.', type: 'toggle' },
      { key: 'blind', label: 'Blind mode', hint: 'Hide mistakes while you type. Results still count them.', type: 'toggle' }
    ]],
    ['Sound', [
      { key: 'sound', label: 'Keystroke sounds', type: 'toggle' },
      { key: 'soundStyle', label: 'Sound', type: 'seg', options: [['soft', 'soft'], ['click', 'click'], ['typewriter', 'typewriter']], when: () => settings.sound },
      { key: 'volume', label: 'Volume', type: 'range', min: 0, max: 1, step: 0.05, pct: true, when: () => settings.sound }
    ]],
    ['Keyboard', [
      { key: 'layout', label: 'Layout', type: 'seg', options: Object.entries(TF.LAYOUTS).map(([k, v]) => [k, v.name]) },
      { key: 'keyboard', label: 'Show keyboard in tests', type: 'toggle' },
      { key: 'fingers', label: 'Colour keys by finger', type: 'toggle' }
    ]],
    ['Learning', [
      { key: 'target', label: 'Target speed', hint: 'Keys unlock when every learned key reaches this speed.', type: 'range', min: 15, max: 120, step: 5, unit: 'wpm' },
      { key: '_goal', label: 'Daily goal', type: 'range', min: 5, max: 60, step: 5, unit: 'min' },
      { type: 'button', label: 'Reset Learn progress', action: 'resetLearn', danger: true }
    ]],
    ['Your data', [
      { type: 'buttons', items: [['Export progress', 'export'], ['Import', 'import'], ['Reset everything', 'resetAll', true]] },
      { type: 'backup' }
    ]]
  ];

  function renderSettings() {
    const body = $('#settingsBody');
    const val = k => k === '_goal' ? P.meta().goal : settings[k];
    body.innerHTML = SCHEMA.map(([title, items]) => `<section class="set-sec"><h3>${title}</h3>${items.filter(it => !it.when || it.when()).map(it => {
      if (it.type === 'theme') return `<div class="themes-grid">${THEMES.map(([id, name]) => `<button class="theme-opt" data-set-theme="${id}" aria-pressed="${settings.theme === id}"><span class="tp" data-theme="${id}"><i></i><i></i><i></i></span>${name}</button>`).join('')}</div>`;
      if (it.type === 'toggle') return `<label class="set-row"><span><span class="sl">${it.label}</span>${it.hint ? `<span class="sh">${it.hint}</span>` : ''}</span><input type="checkbox" class="switch" data-set="${it.key}"${val(it.key) ? ' checked' : ''}></label>`;
      if (it.type === 'seg') return `<div class="set-row"><span class="sl">${it.label}</span><div class="seg">${it.options.map(([v, l]) => `<button class="chip" data-set="${it.key}" data-val="${v}" aria-pressed="${val(it.key) === v}">${l}</button>`).join('')}</div></div>`;
      if (it.type === 'range') {
        const v = val(it.key);
        return `<div class="set-row col"><span class="sl">${it.label}<output>${it.pct ? Math.round(v * 100) + '%' : v + ' ' + it.unit}</output></span>${it.hint ? `<span class="sh">${it.hint}</span>` : ''}<input type="range" data-set="${it.key}" min="${it.min}" max="${it.max}" step="${it.step}" value="${v}"></div>`;
      }
      if (it.type === 'button') return `<div class="set-row"><button class="btn small${it.danger ? ' ghost danger' : ''}" data-act="${it.action}">${it.label}</button></div>`;
      if (it.type === 'backup') {
        const b = TF.storage.backupInfo();
        return b ? `<div class="set-row"><span><span class="sl">Backup from ${TF.fmtDate(b.date, true)}</span><span class="sh">Saved automatically ${esc(b.reason || '')}.</span></span><button class="btn small" data-act="restore">Restore</button></div>` : '';
      }
      if (it.type === 'buttons') return `<div class="set-row wrap">${it.items.map(([l, a, d]) => `<button class="btn small${d ? ' ghost danger' : ''}" data-act="${a}">${l}</button>`).join('')}</div>`;
      return '';
    }).join('')}</section>`).join('');
  }

  $('#settingsBody').addEventListener('click', e => {
    const t = e.target.closest('[data-set-theme]');
    if (t) { setSetting('theme', t.dataset.setTheme); return; }
    const s = e.target.closest('button[data-set]');
    if (s) { setSetting(s.dataset.set, s.dataset.val); if (s.dataset.set === 'layout') { renderLearnPanel(); } return; }
    const a = e.target.closest('[data-act]');
    if (a) dataAction(a.dataset.act);
  });
  $('#settingsBody').addEventListener('change', e => {
    const i = e.target;
    if (i.matches('input[type=checkbox][data-set]')) { setSetting(i.dataset.set, i.checked); if (i.dataset.set === 'paceOn' && testEng && !testEng.isRunning()) newTest(); }
  });
  $('#settingsBody').addEventListener('input', e => {
    const i = e.target;
    if (!i.matches('input[type=range][data-set]')) return;
    const k = i.dataset.set, v = +i.value;
    const it = SCHEMA.flatMap(x => x[1]).find(x => x.key === k);
    i.previousElementSibling.closest('.set-row').querySelector('output').textContent = it.pct ? Math.round(v * 100) + '%' : `${v} ${it.unit}`;
    if (k === '_goal') { const m = P.meta(); m.goal = v; P.saveMeta(m); updateHeader(); return; }
    settings[k] = v; save();
    if (k === 'target') renderLearnPanel();
  });

  function dataAction(act) {
    if (act === 'export') {
      const blob = new Blob([JSON.stringify(P.exportAll(), null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `typimal-progress-${TF.dayKey()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } else if (act === 'import') {
      $('#importFile').click();
    } else if (act === 'resetLearn') {
      if (!confirm('Reset Learn progress back to six letters? Your key statistics are kept.')) return;
      P.resetLearn(); learnState.last = learnState.prev = null; newLesson(); TF.toast('Learn progress reset');
    } else if (act === 'restore') {
      if (!confirm('Replace your current progress with the backup? Your current progress becomes the new backup, so you can switch back.')) return;
      TF.storage.restoreBackup();
      location.reload();
    } else if (act === 'resetAll') {
      if (!confirm('Delete all tests, lessons, statistics, XP and achievements from this browser?')) return;
      P.resetAll(); learnState.last = learnState.prev = null; updateHeader(); newLesson(); TF.toast('All progress cleared');
      if (view === 'progress') renderProgress();
    }
  }
  $('#importFile').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    let obj;
    try { obj = JSON.parse(await f.text()); } catch (err) { TF.toast('That file is not valid JSON.'); e.target.value = ''; return; }
    try {
      const res = P.importAll(obj);
      TF.toast(`Progress imported${res.dropped ? ` (${res.dropped} damaged entr${res.dropped === 1 ? 'y' : 'ies'} skipped)` : ''}. Your previous data was backed up.`, { ms: 4200 });
      updateHeader(); renderLearnPanel(); renderSettings(); if (view === 'progress') renderProgress();
    } catch (err) { TF.toast(err.message || 'That file is not a Typimal export.', { ms: 4200 }); }
    e.target.value = '';
  });

  const background = () => ['.topbar', '#main', '.footer'].map(s => $(s));
  let settingsOpener = null;
  function openSettings() {
    settingsOpener = document.activeElement;
    renderSettings();
    $('#settings').classList.add('open');
    $('#settings').setAttribute('aria-hidden', 'false');
    $('#scrim').hidden = false;
    background().forEach(n => n.setAttribute('inert', ''));
    setTimeout(() => $('#settingsClose').focus(), 60);
  }
  function closeSettings() {
    $('#settings').classList.remove('open');
    $('#settings').setAttribute('aria-hidden', 'true');
    $('#scrim').hidden = true;
    background().forEach(n => n.removeAttribute('inert'));
    const e = activeEngine();
    if (e) e.focus(); else if (settingsOpener && settingsOpener.focus) settingsOpener.focus();
  }
  // keep Tab inside the drawer while it is open
  $('#settings').addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const f = $$('#settings button, #settings input, #settings a[href]').filter(n => !n.disabled && n.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  $('#settingsBtn').addEventListener('click', openSettings);
  $('#settingsClose').addEventListener('click', closeSettings);
  $('#scrim').addEventListener('click', closeSettings);

  /* command palette */
  function commands() {
    const c = [];
    const add = (group, label, run, keys = '') => c.push({ group, label, run, keys });
    add('Test', 'One-minute test: which creature are you?', () => { sprintChallenge = null; go('sprint'); newSprint(); });
    ['learn', 'test', 'progress', 'about'].forEach(v => add('Go to', v[0].toUpperCase() + v.slice(1), () => go(v)));
    [15, 30, 60, 120].forEach(n => add('Test', `Time ${n} seconds`, () => { challenge = null; settings.mode = 'time'; settings.time = n; save(); applySettings(); go('test'); newTest(); }));
    [10, 25, 50, 100].forEach(n => add('Test', `Words ${n}`, () => { challenge = null; settings.mode = 'words'; settings.words = n; save(); applySettings(); go('test'); newTest(); }));
    ['short', 'medium', 'long'].forEach(q => add('Test', `Quote ${q}`, () => { challenge = null; settings.mode = 'quote'; settings.quote = q; save(); applySettings(); go('test'); newTest(); }));
    Object.keys(CODE).forEach(l => add('Test', `Code ${l}`, () => { challenge = null; settings.mode = 'code'; settings.codeLang = l; save(); applySettings(); go('test'); newTest(); }));
    add('Test', 'Custom text', () => { go('test'); openCustom(); });
    add('Drill', 'Practise my weakest keys', () => startDrill('keys', P.weakKeys().map(x => x[0])));
    add('Drill', 'Practise my slowest letter pairs', () => startDrill('bigrams', P.slowBigrams().filter(([b]) => /^[a-z]{2}$/.test(b)).slice(0, 5).map(x => x[0])));
    THEMES.forEach(([id, name]) => add('Theme', name, () => setSetting('theme', id)));
    [['punctuation', 'punctuation'], ['numbers', 'numbers'], ['paceOn', 'pace caret'], ['strict', 'stop on error'], ['blind', 'blind mode'], ['sound', 'keystroke sounds'], ['keyboard', 'keyboard in tests'], ['focusMode', 'focus mode']]
      .forEach(([k, l]) => add('Toggle', `${settings[k] ? 'Turn off' : 'Turn on'} ${l}`, () => { setSetting(k, !settings[k]); if (view === 'test' && !testEng.isRunning()) newTest(); }));
    Object.entries(TF.LAYOUTS).forEach(([k, v]) => add('Layout', v.name, () => { setSetting('layout', k); renderLearnPanel(); }));
    if (TF.cloud.enabled) {
      add('Go to', 'Leaderboard', () => go('leaderboard'));
      if (TF.cloud.user) { add('Account', 'Account settings', openAccount); add('Account', 'Sync now', () => TF.cloud.sync()); add('Account', 'Sign out', () => $('#signOut').click()); }
      else add('Account', signInWith(), startSignIn);
    }
    add('Data', 'Export progress', () => dataAction('export'));
    add('Data', 'Import progress', () => dataAction('import'));
    add('App', 'Open settings', openSettings);
    return c;
  }

  let palItems = [], palSel = 0;
  function openPalette() {
    $('#palette').hidden = false;
    $('#paletteInput').setAttribute('aria-expanded', 'true');
    $('#paletteInput').value = '';
    filterPalette();
    $('#paletteInput').focus();
  }
  function closePalette() { $('#palette').hidden = true; $('#paletteInput').setAttribute('aria-expanded', 'false'); const e = activeEngine(); if (e) e.focus(); }
  function filterPalette() {
    const q = $('#paletteInput').value.trim().toLowerCase();
    const all = commands();
    const score = c => {
      const s = `${c.group} ${c.label}`.toLowerCase();
      if (!q) return 1;
      if (s.includes(q)) return 3 - s.indexOf(q) / 100;
      let i = 0; for (const ch of s) if (ch === q[i]) i++;
      return i === q.length ? 1 : 0;
    };
    palItems = all.map(c => [c, score(c)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 40);
    palSel = 0;
    paintPalette();
  }
  function paintPalette() {
    $('#paletteList').innerHTML = palItems.length
      ? palItems.map((c, i) => `<li role="option" id="pal-${i}" data-i="${i}" aria-selected="${i === palSel}"><span class="pg">${esc(c.group)}</span>${esc(c.label)}</li>`).join('')
      : '<li class="empty" role="option" aria-disabled="true">No matching commands</li>';
    const inp = $('#paletteInput');
    if (palItems.length) inp.setAttribute('aria-activedescendant', `pal-${palSel}`); else inp.removeAttribute('aria-activedescendant');
    const sel = $('#paletteList [aria-selected="true"]');
    if (sel) sel.scrollIntoView({ block: 'nearest' });
  }
  function runPalette(i) { const c = palItems[i]; if (!c) return; closePalette(); c.run(); }
  $('#paletteInput').addEventListener('input', filterPalette);
  $('#paletteInput').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); palSel = Math.min(palItems.length - 1, palSel + 1); paintPalette(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); palSel = Math.max(0, palSel - 1); paintPalette(); }
    else if (e.key === 'Enter') { e.preventDefault(); runPalette(palSel); }
    else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
  });
  $('#paletteList').addEventListener('mousedown', e => { const li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); runPalette(+li.dataset.i); } });
  $('#palette').addEventListener('mousedown', e => { if (e.target.id === 'palette') closePalette(); });
  $('#paletteBtn').addEventListener('click', openPalette);

  /* ===================== 7b. the one-minute test ===================== */
  let sprintEng = null;
  let sprintChallenge = null;   // { s: seed, w: wpm, a: acc, c: creature } when racing a friend
  let sprintRaf = 0;
  let lastSprint = null;
  const passed = new Set();
  const SPRINT_SECONDS = 60;

  function creatureIcon(c, cls = '') {
    return `<span class="cr-icon ${cls}" style="--cc:${c.color}">${c.svg}</span>`;
  }

  let trackStops = [], trackKey = '';
  function buildTrack() {
    trackKey = '';
    $('#trackStops').innerHTML = TF.CREATURES.map(c => {
      const left = Math.min(1, c.min / TF.TRACK_MAX) * 100;
      return `<div class="stop" data-id="${c.id}" style="left:${left}%;--cc:${c.color}" title="${esc(c.name)}: ${c.min}+ wpm">${creatureIcon(c)}<span class="stop-n">${c.min}</span></div>`;
    }).join('');
    trackStops = $$('#trackStops .stop').map(el => ({ el, c: TF.CREATURES.find(x => x.id === el.dataset.id) }));
  }

  function renderTrack(wpm, started) {
    const key = `${wpm}|${started}`;
    if (key === trackKey) return;   // nothing changed since the last frame
    trackKey = key;
    const pct = clamp(wpm / TF.TRACK_MAX, 0, 1) * 100;
    $('#trackFill').style.width = pct + '%';
    const you = $('#trackYou');
    you.style.left = pct + '%';
    you.classList.toggle('on', started);
    $('#trackYouVal').textContent = wpm;
    const here = TF.creatureFor(wpm);
    you.style.setProperty('--cc', here.color);
    trackStops.forEach(({ el: s, c }) => {
      const reached = started && wpm >= c.min && wpm > 0;
      s.classList.toggle('reached', reached);
      s.classList.toggle('current', started && c === here && wpm > 0);
      if (reached && !passed.has(c.id) && c.min > 0) { passed.add(c.id); s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); }
    });
    if (started && wpm > 0) {
      const n = TF.nextCreature(here);
      $('#trackCaption').innerHTML = n ? `Typing like ${/^[aeiou]/i.test(here.name) ? 'an' : 'a'} <b>${here.name}</b>. ${n.min - wpm} wpm more to wake the <b>${n.name}</b>.` : `<b>Dragon speed.</b> Nothing left to chase.`;
    }
  }

  function renderMeters(live) {
    const cpm = live.wpm * 5;
    $('#mWpm').textContent = live.wpm;
    $('#mCpm').textContent = cpm;
    $('#mAcc').innerHTML = `${live.acc}<small>%</small>`;
    $('#mWpmBar').style.width = clamp(live.wpm / 140, 0, 1) * 100 + '%';
    $('#mCpmBar').style.width = clamp(cpm / 700, 0, 1) * 100 + '%';
    $('#mAccBar').style.width = live.acc + '%';
    $('#mAccBar').classList.toggle('low', live.acc < 90);
  }

  function ringLoop() {
    const t = sprintEng.test;
    if (!t || !t.started || t.done) return;
    const el = (performance.now() - t.t0) / 1000;
    const left = clamp(SPRINT_SECONDS - el, 0, SPRINT_SECONDS);
    $('#rtFg').style.strokeDashoffset = (100 - left / SPRINT_SECONDS * 100).toFixed(2);
    const secs = Math.ceil(left);
    if ($('#spSec').textContent !== String(secs)) {
      $('#spSec').textContent = secs;
      if (secs === 30 || secs === 10) TF.announce(`${secs} seconds left`);
    }
    $('#ringTimer').classList.toggle('hurry', left <= 10);
    sprintRaf = requestAnimationFrame(ringLoop);
  }

  function newSprint() {
    cancelAnimationFrame(sprintRaf);
    const seed = sprintChallenge ? sprintChallenge.s : TF.newSeed();
    TF.useSeed(seed);
    gen = { capNext: true };
    passed.clear();
    $('#sprintResult').hidden = true;
    $('#sprintCard').hidden = false;
    $('#sprintCard').classList.remove('running');
    $('#ringTimer').classList.remove('hurry');
    $('#rtFg').style.strokeDashoffset = '0';
    $('#spSec').textContent = SPRINT_SECONDS;
    $('#trackCaption').textContent = sprintChallenge ? 'The ghost caret is your friend. Stay ahead of it.' : 'Start typing. Creatures wake up as your speed passes them.';
    document.body.classList.remove('typing');
    sprintEng.load({
      seed, words: genWords(160, WORDS, false, false, false), timed: SPRINT_SECONDS,
      label: 'sprint 60', kind: 'sprint', paceWpm: sprintChallenge ? sprintChallenge.w : 0
    });
    renderMeters({ wpm: 0, acc: 100 });
    renderTrack(0, false);
    renderSprintBanner();
    renderCollection();
    sprintEng.focus();
  }

  function renderSprintBanner() {
    const b = $('#sprintBanner');
    b.hidden = !sprintChallenge;
    if (!sprintChallenge) return;
    const t = TF.creatureTitle(sprintChallenge.w, sprintChallenge.a);
    $('#sbArt').innerHTML = creatureIcon(t.c);
    $('#sbText').innerHTML = `A friend typed like ${t.article} <b>${esc(t.phrase)}</b>: ${sprintChallenge.w} wpm at ${sprintChallenge.a}%. Same words, same minute. Beat them.`;
  }

  function onSprintFinish(r) {
    cancelAnimationFrame(sprintRaf);
    document.body.classList.remove('typing');
    lastSprint = r;
    const t = TF.creatureTitle(r.wpm, r.acc);
    r.creature = r.valid ? t.c.id : null;
    r.challenge = !!sprintChallenge;
    if (sprintChallenge) r.challengeWon = r.valid && r.wpm > sprintChallenge.w;
    const out = r.valid ? P.record(r) : { pb: null, xp: null, unlocked: [], newCreature: false };
    if (r.valid) afterSession(out);
    showSprintResult(r, out, t);
    handleSprintScore(r);
  }

  function showSprintResult(r, out, t) {
    $('#sprintCard').hidden = true;
    const box = $('#sprintResult');
    box.hidden = false;
    box.style.setProperty('--cc', t.c.color);
    box.classList.remove('reveal'); void box.offsetWidth; box.classList.add('reveal');
    $('#srArt').innerHTML = t.c.svg;
    $('#srNew').hidden = !out.newCreature;
    $('#srTitle').innerHTML = `${t.article} <em>${esc(t.phrase)}</em>`;
    $('#srLine').textContent = [t.c.line, t.a.line].filter(Boolean).join(' ');
    TF.announce(`Time is up. You type like ${t.article} ${t.phrase}: ${r.wpm} words per minute, ${r.cpm} characters per minute, ${Math.round(r.acc)} percent accuracy.`);
    $('#srWpm').textContent = r.wpm;
    $('#srCpm').textContent = r.cpm;
    $('#srAcc').textContent = `${Math.round(r.acc)}%`;

    const n = TF.nextCreature(t.c);
    if (n) {
      const span = n.min - t.c.min;
      $('#srNextText').innerHTML = `<b>${n.min - r.wpm} wpm</b> to become ${/^[aeiou]/i.test(n.name) ? 'an' : 'a'} ${n.name}${creatureIcon(n, 'tiny')}`;
      $('#srNextBar').style.width = clamp((r.wpm - t.c.min) / span, 0, 1) * 100 + '%';
    } else {
      $('#srNextText').innerHTML = '<b>Top of the food chain.</b> No creature types faster than a Dragon.';
      $('#srNextBar').style.width = '100%';
    }

    const race = $('#srRace');
    race.hidden = !sprintChallenge;
    if (sprintChallenge) {
      race.className = 'sr-race ' + (r.challengeWon ? 'won' : 'lost');
      race.innerHTML = r.challengeWon ? `<b>You beat your friend</b> by ${r.wpm - sprintChallenge.w} wpm. Send the challenge back.`
        : r.valid ? `<b>Your friend wins this round</b> by ${sprintChallenge.w - r.wpm} wpm. Same words are waiting: try again.`
          : '<b>That run did not count.</b> Give it another go.';
    }

    $('#srNote').hidden = r.valid;
    if (!r.valid) $('#srNote').textContent = 'This run was too short or too error-filled to count, so it was not saved.';

    const coll = P.meta().creatures || {};
    $('#srLadder').innerHTML = TF.CREATURES.map(c => `<div class="lad${c === t.c ? ' me' : ''}${coll[c.id] ? ' got' : ''}" style="--cc:${c.color}">${creatureIcon(c)}<span class="lad-n">${esc(c.name)}</span><span class="lad-r">${c.min}${TF.nextCreature(c) ? '–' + (TF.nextCreature(c).min - 1) : '+'}</span></div>`).join('');

    const shareText = `I type like ${t.article} ${t.phrase}: ${r.wpm} WPM, ${Math.round(r.acc)}% accuracy on the Typimal one-minute test. Think you can beat me?`;
    const url = sprintLink(r);
    $('#srX').href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(url)}`;
    $('#srLinkedIn').href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
    ['#srCard', '#srLink', '#srX', '#srLinkedIn'].forEach(s => { $(s).hidden = !r.valid; });

    if (out.newCreature || r.challengeWon) setTimeout(() => TF.confetti(innerWidth * 0.3, innerHeight * 0.4), 350);
    if (out.pb && !out.pb.first) TF.toast(`New one-minute best: ${r.wpm} wpm (+${r.wpm - out.pb.prev})`, { icon: '⭐' });
    renderCollection();
    $('#sprintResult').focus({ preventScroll: true });
    window.scrollTo({ top: Math.max(0, box.getBoundingClientRect().top + window.scrollY - 90), behavior: TF.reducedMotion() ? 'auto' : 'smooth' });
  }

  const sprintLink = r => `${location.origin}${location.pathname}#sprint=${TF.encode({ s: r.spec.seed, w: r.wpm, a: Math.round(r.acc) })}`;

  function renderCollection() {
    const coll = P.meta().creatures || {};
    const got = Object.keys(coll).length;
    $('#collMeta').textContent = `${got} of ${TF.CREATURES.length} discovered`;
    $('#collGrid').innerHTML = TF.CREATURES.map(c => coll[c.id]
      ? `<div class="coll got" style="--cc:${c.color}" title="First seen ${TF.fmtDate(coll[c.id])}">${creatureIcon(c)}<b>${esc(c.name)}</b><span>${c.min}+ wpm</span></div>`
      : `<div class="coll" style="--cc:${c.color}" title="Reach ${c.min} wpm to discover">${creatureIcon(c, 'mystery')}<b>???</b><span>${c.min}+ wpm</span></div>`).join('');
  }

  /** Draw a shareable 1200×630 result card and download it as a PNG. */
  async function downloadCard() {
    const r = lastSprint;
    if (!r) return;
    const t = TF.creatureTitle(r.wpm, r.acc);
    const W = 1200, H = 630;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, t.c.color);
    grad.addColorStop(1, '#14151a');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.08)';
    for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(80 + i * 90, 600 - (i % 3) * 30, 30 + (i % 4) * 10, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.95)';
    g.beginPath(); g.arc(300, 315, 215, 0, Math.PI * 2); g.fill();
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t.c.svg);
    await img.decode().catch(() => {});
    g.drawImage(img, 125, 140, 350, 350);
    const font = getComputedStyle(document.body).fontFamily;
    g.fillStyle = '#fff';
    g.font = `500 30px ${font}`;
    g.fillText('I type like', 580, 190);
    let size = 76;
    do { g.font = `700 ${size}px ${font}`; size -= 2; } while (g.measureText(`${t.article} ${t.phrase}`).width > 580 && size > 30);
    g.fillText(`${t.article} ${t.phrase}`, 580, 270);
    const stats = [[r.wpm, 'WPM'], [r.cpm, 'CPM'], [`${Math.round(r.acc)}%`, 'ACCURACY']];
    stats.forEach(([v, k], i) => {
      const x = 580 + i * 190;
      g.font = `700 64px ${font}`; g.fillText(String(v), x, 390);
      g.font = `600 20px ${font}`; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText(k, x, 425); g.fillStyle = '#fff';
    });
    g.font = `500 24px ${font}`;
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.fillText('Typimal · the one-minute typing test', 580, 520);
    g.font = `400 20px ${font}`;
    g.fillText(location.host + location.pathname.replace(/index\.html$/, ''), 580, 555);
    const a = document.createElement('a');
    a.download = `typimal-${t.c.id}-${r.wpm}wpm.png`;
    a.href = cv.toDataURL('image/png');
    a.click();
  }

  $('#sprintRestart').addEventListener('click', () => newSprint());
  $('#srAgain').addEventListener('click', () => newSprint());
  $('#srCard').addEventListener('click', downloadCard);
  $('#srLink').addEventListener('click', async () => {
    if (!lastSprint) return;
    const url = sprintLink(lastSprint);
    try { await navigator.clipboard.writeText(url); TF.toast('Challenge link copied. Your friend gets the same words.', { icon: '🔗' }); }
    catch (e) { window.prompt('Copy this challenge link:', url); }
  });
  $('#sprintLeave').addEventListener('click', () => { sprintChallenge = null; history.replaceState(null, '', '#sprint'); newSprint(); });

  function loadSprintChallenge(h) {
    const c = TF.decode(h.slice('sprint='.length));
    if (!c || c.s == null || !c.w) { TF.toast('That challenge link is broken.'); go('sprint'); return; }
    sprintChallenge = { s: c.s, w: +c.w, a: +c.a || 0 };
    view = '';
    showView('sprint');
    newSprint();
  }

  /* ===================== 7c. accounts, sync and the leaderboard ===================== */
  const C = TF.cloud;
  const ICONS = {
    github: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z"/></svg>',
    google: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.6V6.7h-4a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.7l4 3.1C6.3 7 8.9 4.8 12 4.8z"/></svg>'
  };
  // with one provider, sign-in buttons go straight to it; with several, they offer a choice
  const signInWith = () => C.providers.length > 1 ? 'Sign in' : `Sign in with ${C.providerName(C.providers[0])}`;
  const signInIcon = () => C.providers.length > 1 ? '' : (ICONS[C.providers[0]] || '');
  const signInButton = id => `<button class="btn small signin-btn" id="${id}">${signInIcon()}${signInWith()}</button>`;
  function startSignIn() {
    if (C.providers.length <= 1) { C.signIn(C.providers[0]); return; }
    const d = $('#signinDialog');
    $('#signinChoices').innerHTML = C.providers.map(p => `<button class="btn signin-btn" data-provider="${p}">${ICONS[p] || ''}Continue with ${C.providerName(p)}</button>`).join('');
    d.showModal();
  }

  const avatarHTML = () => {
    const url = (C.profile && C.profile.avatar_url) || (C.user && C.user.avatar);
    const name = (C.profile && C.profile.username) || (C.user && (C.user.name || C.user.email)) || '?';
    return url ? `<img src="${esc(url)}" alt="" referrerpolicy="no-referrer">` : `<span>${esc(name[0].toUpperCase())}</span>`;
  };
  const relTime = ts => {
    const s = Math.max(0, (Date.now() - new Date(ts).getTime()) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
    return TF.fmtDate(ts);
  };

  function renderAccount() {
    const btn = $('#accountBtn');
    btn.hidden = !C.enabled;
    if (!C.enabled) return;
    btn.classList.toggle('signed-in', !!C.user);
    if (C.user) {
      $('#accAvatar').innerHTML = avatarHTML();
      $('#accLabel').textContent = (C.profile && C.profile.username) || C.user.name || 'Account';
      btn.title = 'Your account';
      btn.setAttribute('aria-label', `Account: ${$('#accLabel').textContent}`);
    } else {
      $('#accAvatar').innerHTML = signInIcon() || '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 21a8 8 0 0 1 16 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
      $('#accLabel').textContent = 'Sign in';
      btn.title = `${signInWith()} to save your progress and join the leaderboard`;
      btn.setAttribute('aria-label', signInWith());
    }
    renderSyncState();
  }

  function renderSyncState() {
    const state = C.user ? C.status : 'idle';
    $('#syncDot').dataset.state = state;
    $('#accSyncDot').dataset.state = state;
    const at = C.lastSync();
    $('#accSyncText').textContent = state === 'syncing' ? 'Syncing…'
      : state === 'offline' ? 'Offline. Your progress is saved here and will sync later.'
        : state === 'error' ? `Sync problem: ${C.statusDetail || 'try again'}`
          : at ? `Progress synced ${relTime(at)}` : 'Not synced yet';
  }

  function openAccount() {
    const p = C.profile || {};
    $('#accDlgAvatar').innerHTML = avatarHTML();
    $('#accDlgWho').textContent = [C.user.name, C.user.email].filter(Boolean).join(' · ');
    $('#usernameInput').value = p.username || '';
    $('#publicToggle').checked = p.is_public !== false;
    renderSyncState();
    $('#accountDialog').showModal();
  }

  $('#accountBtn').addEventListener('click', () => (C.user ? openAccount() : startSignIn()));
  $('#signinChoices').addEventListener('click', e => { const b = e.target.closest('[data-provider]'); if (b) C.signIn(b.dataset.provider); });
  $('#signinClose').addEventListener('click', () => $('#signinDialog').close());
  $('#accClose').addEventListener('click', () => $('#accountDialog').close());
  $('#accountDialog').addEventListener('close', () => { const e = activeEngine(); if (e) e.focus(); });
  $('#usernameForm').addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('#usernameInput').value.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(name)) { TF.toast('Use 3 to 20 lowercase letters, numbers or underscores.'); return; }
    try { await C.updateProfile({ username: name }); TF.toast(`You're @${name} on the leaderboard`); }
    catch (err) { TF.toast(err.message); }
  });
  $('#publicToggle').addEventListener('change', async e => {
    try { await C.updateProfile({ is_public: e.target.checked }); TF.toast(e.target.checked ? 'You appear on the leaderboard' : 'Your scores are now private'); }
    catch (err) { e.target.checked = !e.target.checked; TF.toast(err.message); }
  });
  $('#syncNow').addEventListener('click', () => C.sync());
  $('#signOut').addEventListener('click', async () => {
    await C.signOut();
    $('#accountDialog').close();
    TF.toast('Signed out. Your progress stays on this device.');
  });
  $('#deleteAccount').addEventListener('click', async () => {
    const name = (C.profile && C.profile.username) || 'delete';
    const typed = prompt(`This permanently deletes your account, synced progress and leaderboard scores. Progress on this device is kept.\n\nType ${name} to confirm.`);
    if (typed == null) return;
    if (typed.trim().toLowerCase() !== name) { TF.toast('The name did not match, so nothing was deleted.'); return; }
    try { await C.deleteAccount(); $('#accountDialog').close(); TF.toast('Your account was deleted.'); }
    catch (err) { TF.toast(`Could not delete the account: ${err.message}`); }
  });

  TF.on('cloud:auth', () => { renderAccount(); if (view === 'leaderboard') renderLeaderboard(); });
  TF.on('cloud:profile', renderAccount);
  TF.on('cloud:status', renderSyncState);
  TF.on('cloud:error', msg => TF.toast(`Sign-in did not finish: ${msg}`, { ms: 5000 }));
  TF.on('cloud:signedin', () => {
    TF.toast(`Signed in as @${(C.profile && C.profile.username) || C.user.name}. Your progress now syncs.`, { ms: 4200 });
    submitPendingScore();
  });
  TF.on('cloud:synced', changed => {
    if (!changed) return;
    updateHeader();
    if (view === 'learn') renderLearnPanel();
    if (view === 'progress') renderProgress();
    renderCollection();
  });

  /* scores from the one-minute test */
  const PENDING = 'tf-pending-score';
  async function handleSprintScore(r) {
    const box = $('#srRank');
    box.hidden = !C.enabled || !r.valid || r.acc < 50;
    if (box.hidden) return;
    if (!C.user) {
      try { sessionStorage.setItem(PENDING, JSON.stringify({ wpm: r.wpm, cpm: r.cpm, acc: r.acc, creature: r.creature, keys: r.keys, seed: r.spec.seed, at: Date.now() })); } catch (e) { /* ignore */ }
      box.innerHTML = `${signInButton('srSignIn')}<span>to put this score on the leaderboard.</span>`;
      $('#srSignIn').onclick = startSignIn;
      return;
    }
    box.innerHTML = '<span>Adding your score to the leaderboard…</span>';
    try {
      await C.submitSprint(r);
      const me = await C.myRank('week').catch(() => null);
      box.innerHTML = me
        ? `<span class="rank-pill">#${me.rank}</span><span>this week, out of ${me.total} typist${me.total === 1 ? '' : 's'}.</span> <a href="#leaderboard">See the leaderboard →</a>`
        : '<span>Score saved. Your profile is private, so it is not ranked publicly.</span>';
      TF.announce(me ? `You rank number ${me.rank} this week.` : 'Score saved.');
    } catch (e) {
      box.innerHTML = `<span>Not added to the leaderboard: ${esc(e.message)}.</span>`;
    }
  }

  async function submitPendingScore() {
    let p = null;
    try { p = JSON.parse(sessionStorage.getItem(PENDING) || 'null'); sessionStorage.removeItem(PENDING); } catch (e) { p = null; }
    if (!p || Date.now() - p.at > 15 * 60 * 1000) return;
    try {
      await C.submitSprint({ ...p, spec: { seed: p.seed } });
      TF.toast(`Your ${p.wpm} wpm one-minute score is on the leaderboard`, { icon: '🏆' });
    } catch (e) { TF.toast(`Score not added: ${e.message}`); }
  }

  /* leaderboard page */
  let lbPeriod = 'week';
  const PERIOD_TEXT = { day: 'today', week: 'this week', all: 'of all time' };
  async function renderLeaderboard() {
    const list = $('#lbList'), me = $('#lbMe');
    $$('#lbPeriod .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.period === lbPeriod));
    if (!C.enabled) {
      me.hidden = true;
      list.innerHTML = '<div class="lb-empty"><b>The leaderboard isn\'t connected on this copy of Typimal.</b><span>Whoever runs this site can switch it on with a free Supabase project: see docs/CLOUD-SETUP.md.</span></div>';
      return;
    }
    list.innerHTML = Array.from({ length: 6 }, () => '<div class="lb-row skeleton"><span></span><span></span><span></span></div>').join('');
    const period = lbPeriod;
    try {
      const rows = await C.leaderboard(period);
      if (period !== lbPeriod) return;
      list.innerHTML = rows && rows.length ? rows.map(r => {
        const c = TF.CREATURES.find(x => x.id === r.creature) || TF.CREATURES[0];
        const av = r.avatar_url ? `<img src="${esc(r.avatar_url)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : `<span>${esc(r.username[0].toUpperCase())}</span>`;
        return `<div class="lb-row${r.is_me ? ' me' : ''}${r.rank <= 3 ? ' top' + r.rank : ''}">
          <span class="lb-rank">${r.rank}</span>
          <span class="acc-avatar">${av}</span>
          <span class="lb-name"><b>@${esc(r.username)}</b>${r.is_me ? '<em>you</em>' : ''}</span>
          <span class="lb-creature" title="${esc(c.name)}">${creatureIcon(c, 'tiny')}<span>${esc(c.name)}</span></span>
          <span class="lb-wpm"><b>${r.wpm}</b> wpm</span>
          <span class="lb-acc">${Math.round(r.accuracy)}%</span>
          <span class="lb-when">${relTime(r.achieved_at)}</span>
        </div>`;
      }).join('') : `<div class="lb-empty"><b>No scores ${PERIOD_TEXT[period]} yet.</b><span>Take the one-minute test and be the first.</span><a class="btn primary small" href="#sprint">Take the test</a></div>`;
    } catch (e) {
      list.innerHTML = `<div class="lb-empty"><b>Couldn't load the leaderboard.</b><span>${esc(e.message)}</span><button class="btn small" id="lbRetry">Try again</button></div>`;
      $('#lbRetry').onclick = renderLeaderboard;
    }
    // your own standing
    me.hidden = false;
    if (!C.user) {
      me.innerHTML = `<span>Sign in to save your progress across devices and appear on the leaderboard.</span>${signInButton('lbSignIn')}`;
      $('#lbSignIn').onclick = startSignIn;
      return;
    }
    try {
      const r = await C.myRank(period);
      if (period !== lbPeriod) return;
      me.innerHTML = r
        ? `<span class="rank-pill">#${r.rank}</span><span>You're ranked <b>${r.rank}</b> of ${r.total} ${PERIOD_TEXT[period]}, with <b>${r.wpm} wpm</b>.</span><a class="btn small" href="#sprint">Beat it</a>`
        : (C.profile && C.profile.is_public === false)
          ? '<span>Your profile is private, so your scores are not ranked. Change this in your account.</span>'
          : `<span>No score ${PERIOD_TEXT[period]} yet. Take the one-minute test to get ranked.</span><a class="btn small primary" href="#sprint">Take the test</a>`;
    } catch (e) { me.hidden = true; }
  }
  $('#lbPeriod').addEventListener('click', e => {
    const b = e.target.closest('[data-period]');
    if (!b) return;
    lbPeriod = b.dataset.period;
    renderLeaderboard();
  });

  /* ===================== 8. routing, shortcuts, boot ===================== */
  let view = 'sprint';
  const activeEngine = () => view === 'learn' ? learnEng
    : view === 'sprint' && $('#sprintResult').hidden ? sprintEng
      : view === 'test' && $('#results').hidden ? testEng : null;

  function go(name) {
    if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
    showView(name);
  }

  function showView(name) {
    if (!['sprint', 'learn', 'test', 'leaderboard', 'progress', 'about'].includes(name)) name = 'sprint';
    const prev = view;
    view = name;
    document.body.dataset.view = name;
    $$('.view').forEach(v => { v.hidden = v.id !== `view-${name}`; });
    $$('.nav-link').forEach(a => a.dataset.view === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    document.body.classList.remove('typing');
    if (prev !== name) {
      if (prev === 'learn' && learnEng.isRunning()) learnEng.abort();
      if (prev === 'test' && testEng.isRunning()) testEng.abort();
      if (prev === 'sprint' && sprintEng.isRunning()) { sprintEng.abort(); cancelAnimationFrame(sprintRaf); }
    }
    if (name === 'sprint') {
      const t = sprintEng.test;
      if (!t || (t.done && $('#sprintResult').hidden)) newSprint();
      else requestAnimationFrame(() => { sprintEng.refresh(); renderCollection(); if ($('#sprintResult').hidden) sprintEng.focus(); });
    } else if (name === 'learn') {
      $('#learnIntro').hidden = !!settings.introSeen;
      const t = learnEng.test;
      if (!t || t.done) newLesson(); else requestAnimationFrame(() => { learnEng.refresh(); learnEng.focus(); renderLearnPanel(); });
    } else if (name === 'test') {
      const t = testEng.test;
      if (!t || (t.done && $('#results').hidden)) newTest();
      else requestAnimationFrame(() => { testEng.refresh(); if ($('#results').hidden) testEng.focus(); else TF.redrawCharts(); });
    } else if (name === 'leaderboard') {
      renderLeaderboard();
    } else if (name === 'progress') {
      renderProgress();
    }
    window.scrollTo({ top: 0 });
  }

  window.addEventListener('hashchange', () => {
    const h = location.hash.slice(1);
    if (h.startsWith('challenge=')) { loadChallenge(h); return; }
    if (h.startsWith('sprint=')) { loadSprintChallenge(h); return; }
    showView(h);
  });

  function loadChallenge(h) {
    const c = TF.decode(h.slice('challenge='.length));
    if (!c || !c.m || c.s == null || !c.w) { TF.toast('That challenge link is broken.'); go('test'); return; }
    challenge = c;
    view = '';
    showView('test');
    newTest();
    TF.toast(`Challenge loaded: beat ${c.w} wpm`, { icon: '🏁' });
  }

  document.addEventListener('keydown', e => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#palette').hidden ? openPalette() : closePalette(); return; }
    if (!$('#palette').hidden || document.querySelector('dialog[open]')) return;
    if ($('#settings').classList.contains('open')) { if (e.key === 'Escape') closeSettings(); return; }
    if (view === 'test') {
      if (e.key === 'Tab') { e.preventDefault(); ($('#results').hidden ? $('#restartBtn') : $('#nextBtn')).focus(); return; }
      if (e.key === 'Escape') { e.preventDefault(); newTest(); return; }
    } else if (view === 'sprint') {
      if (e.key === 'Tab') { e.preventDefault(); ($('#sprintResult').hidden ? $('#sprintRestart') : $('#srAgain')).focus(); return; }
      if (e.key === 'Escape') { e.preventDefault(); newSprint(); return; }
    } else if (view === 'learn') {
      if (e.key === 'Escape') { e.preventDefault(); newLesson(); return; }
      if (e.key === 'Tab' && learnEng.isRunning()) { e.preventDefault(); newLesson(); return; }
    }
    const onResults = (view === 'sprint' && !$('#sprintResult').hidden) || (view === 'test' && !$('#results').hidden);
    if (onResults && e.key === ' ' && !(e.target.matches && e.target.matches('button, a, input, textarea'))) { e.preventDefault(); return; }
    const eng = activeEngine();
    if (!eng) return;
    const t = e.target;
    if (t === eng.input || mod || e.altKey) return;
    if (t.matches && (t.matches('input, textarea, select') || (t.matches('button, a') && (e.key === 'Enter' || e.key === ' ')))) return;
    if (e.key.length === 1 || e.key === 'Backspace') eng.focus();
  });

  // focus mode: hide chrome while typing, bring it back on mouse movement
  let lastMove = 0;
  document.addEventListener('mousemove', e => {
    if (!document.body.classList.contains('typing')) return;
    const now = performance.now();
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 4 && now - lastMove > 40) document.body.classList.remove('typing');
    lastMove = now;
  });
  const onStart = () => { if (settings.focusMode) document.body.classList.add('typing'); };

  let rz;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => { learnEng.refresh(); testEng.refresh(); sprintEng.refresh(); TF.redrawCharts(); }, 120);
  });

  sprintEng = TF.createEngine($('#sprintEngine'), {
    settings: Object.create(settings, { lines: { value: 3 }, blind: { value: false } }),
    onStart: () => { onStart(); $('#sprintCard').classList.add('running'); sprintRaf = requestAnimationFrame(ringLoop); },
    moreWords: n => genWords(n, WORDS, false, false, false),
    onProgress: live => { renderMeters(live); renderTrack(live.wpm, live.started); },
    onFinish: onSprintFinish
  });
  buildTrack();

  // engines
  learnEng = TF.createEngine($('#learnEngine'), {
    settings, onStart,
    onProgress: live => renderLive($('#learnLive'), live, '#learnKb', '#learnFinger'),
    onFinish: r => { document.body.classList.remove('typing'); onLessonFinish(r); }
  });
  testEng = TF.createEngine($('#testEngine'), {
    settings, onStart,
    moreWords: n => genWords(n, WORDS, (challenge || settings).p ?? settings.punctuation, (challenge || settings).nu ?? settings.numbers, false),
    onProgress: live => renderLive($('#testLive'), live, '#testKb', '#testFinger'),
    onFinish: onTestFinish
  });

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { learnEng.refresh(); testEng.refresh(); sprintEng.refresh(); });

  // boot
  $$('.app-version').forEach(n => { n.textContent = 'v' + TF.VERSION; });
  if (TF.storage.report.recovered.length) {
    setTimeout(() => TF.toast('Some saved data was damaged and has been reset. A copy was kept in this browser.', { ms: 5200 }), 600);
  }
  applySettings();
  updateHeader();
  const h = location.hash.slice(1);
  if (h.startsWith('challenge=')) loadChallenge(h);
  else if (h.startsWith('sprint=')) loadSprintChallenge(h);
  else showView(h || 'sprint');
  renderAccount();
  TF.cloud.init();

  window.Typimal = window.TypeFast = { settings, learn: learnEng, test: testEng, sprint: sprintEng, profile: P, go, newTest, newLesson, newSprint };
})();
