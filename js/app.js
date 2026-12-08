/*
 * TypeFast — app logic. No dependencies, no build step.
 *
 * Sections:
 *   1. helpers & settings      5. finishing & results
 *   2. building tests          6. charts
 *   3. rendering & caret       7. progress page & keyboard heatmap
 *   4. input handling          8. wiring (views, config, shortcuts)
 */
(() => {
  'use strict';

  /* ===================== 1. helpers & settings ===================== */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const WORDS = window.TF_WORDS || ['type', 'fast'];
  const QUOTES = window.TF_QUOTES || [];

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  const DEFAULTS = {
    theme: 'paper', mode: 'time', time: 30, words: 25, quote: 'medium',
    punctuation: false, numbers: false, keyboard: false,
    custom: 'The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs.'
  };
  const settings = Object.assign({}, DEFAULTS, store.get('tf-settings', {}));
  const saveSettings = () => store.set('tf-settings', settings);

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = s => String(s).replace(/[&<>"']/g, c => ESC[c]);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const round = n => Math.round(n);
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;

  function fmtDuration(sec) {
    sec = Math.round(sec);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h) return `${h}h ${m}m`;
    if (m) return `${m}m ${s}s`;
    return `${s}s`;
  }
  function fmtDate(ts, withTime) {
    const d = new Date(ts);
    const opts = withTime ? { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' } : { month: 'short', day: 'numeric' };
    return d.toLocaleString(undefined, opts);
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  const el = {
    input: $('#input'), wrap: $('#wordsWrap'), box: $('#words'), inner: $('#wordsInner'),
    list: $('#wordList'), caret: $('#caret'), live: $('#live'), counter: $('#liveCounter'),
    liveWpm: $('#liveWpm'), liveAcc: $('#liveAcc'), stage: $('#stage'), results: $('#results'),
    kb: $('#liveKeyboard'), restart: $('#restartBtn'), next: $('#nextBtn')
  };

  /* ===================== 2. building tests ===================== */
  const quoteLen = q => q.text.length <= 100 ? 'short' : q.text.length <= 250 ? 'medium' : 'long';
  let gen = { capNext: true };
  let lastQuote = null;

  function genWords(n, pool = WORDS, punct = settings.punctuation, nums = settings.numbers, endSentence = true) {
    const out = [];
    for (let i = 0; i < n; i++) {
      let w = pick(pool);
      if (out.length && out[out.length - 1].toLowerCase().includes(w)) w = pick(pool);
      if (nums && Math.random() < 0.1) {
        w = String(Math.floor(Math.random() * (Math.random() < 0.5 ? 100 : 10000)));
      } else if (punct) {
        if (gen.capNext) w = w[0].toUpperCase() + w.slice(1);
        gen.capNext = false;
        const r = Math.random();
        if (r < 0.09) w += ',';
        else if (r < 0.15) { w += '.'; gen.capNext = true; }
        else if (r < 0.17) { w += '?'; gen.capNext = true; }
        else if (r < 0.18) { w += '!'; gen.capNext = true; }
        else if (r < 0.20) w = `"${w}"`;
        else if (r < 0.21) w += ';';
        else if (r < 0.22) w += ':';
        else if (r < 0.23) w = `(${w})`;
      }
      out.push(w);
    }
    if (punct && endSentence && out.length) {
      const last = out.length - 1;
      if (!/[.?!]["')]?$/.test(out[last]) && !/^\d+$/.test(out[last])) out[last] = out[last].replace(/[,;:]$/, '') + '.';
    }
    return out;
  }

  function flagsLabel() {
    const f = [];
    if (settings.punctuation) f.push('punctuation');
    if (settings.numbers) f.push('numbers');
    return f.length ? ' + ' + f.join(' + ') : '';
  }

  function buildSpec() {
    gen = { capNext: true };
    switch (settings.mode) {
      case 'words':
        return { words: genWords(settings.words), label: `words ${settings.words}${flagsLabel()}` };
      case 'quote': {
        let pool = settings.quote === 'all' ? QUOTES : QUOTES.filter(q => quoteLen(q) === settings.quote);
        if (!pool.length) pool = QUOTES;
        let q = pick(pool);
        if (pool.length > 1 && q === lastQuote) q = pick(pool.filter(x => x !== lastQuote));
        lastQuote = q;
        return { words: q.text.split(/\s+/), quote: q, label: `quote ${quoteLen(q)}` };
      }
      case 'custom': {
        const words = String(settings.custom || '').trim().split(/\s+/).filter(Boolean);
        return { words: words.length ? words : genWords(25), label: 'custom' };
      }
      default:
        return { words: genWords(120, WORDS, settings.punctuation, settings.numbers, false), timed: settings.time, label: `time ${settings.time}${flagsLabel()}` };
    }
  }

  function practiceSpec(keys) {
    const letters = keys.filter(k => /^[a-z]$/.test(k)).slice(0, 5);
    if (!letters.length) { toast('No weak keys yet. Nice.'); return null; }
    // weight words by how many weak letters they contain
    const scored = WORDS.map(w => [w, letters.reduce((s, l) => s + (w.split(l).length - 1), 0)]).filter(x => x[1] > 0);
    const pool = [];
    scored.forEach(([w, s]) => { for (let i = 0; i < Math.min(s, 3); i++) pool.push(w); });
    gen = { capNext: true };
    return {
      words: genWords(40, pool.length >= 10 ? pool : WORDS, false, false),
      label: `practice ${letters.join(' ')}`,
      practice: true
    };
  }

  /* ===================== 3. test state, rendering & caret ===================== */
  let T = null;          // the running test
  let timer = null;
  let lineH = 0;

  function newTest(spec) {
    clearInterval(timer);
    timer = null;
    spec = spec || buildSpec();
    T = {
      spec: { ...spec, words: [...spec.words] },
      words: [...spec.words],
      timed: spec.timed || 0,
      label: spec.label,
      typed: [''], idx: 0,
      started: false, done: false, t0: 0,
      keys: 0, okKeys: 0, secKeys: 0, secErr: 0,
      samples: [], keyStats: {}
    };
    document.body.classList.remove('typing');
    el.results.hidden = true;
    el.stage.hidden = false;
    el.input.value = '';
    renderAll();
    updateLive();
    focusInput();
  }

  function lettersHTML(word, typed) {
    let h = '';
    const n = Math.max(word.length, typed.length);
    for (let j = 0; j < n; j++) {
      if (j < word.length) {
        const c = j < typed.length ? (typed[j] === word[j] ? ' ok' : ' bad') : '';
        h += `<span class="l${c}">${esc(word[j])}</span>`;
      } else {
        h += `<span class="l bad extra">${esc(typed[j])}</span>`;
      }
    }
    return h;
  }

  function renderAll() {
    el.list.innerHTML = T.words.map(w => `<div class="word">${lettersHTML(w, '')}</div>`).join('');
    el.inner.style.transform = 'translateY(0)';
    measure();
    updateCaret(true);
  }

  function renderWord(i) {
    const node = el.list.children[i];
    if (!node) return;
    const typed = T.typed[i] || '';
    node.innerHTML = lettersHTML(T.words[i], typed);
    node.classList.toggle('miss', i < T.idx && typed !== T.words[i]);
  }

  function appendWords(n) {
    const more = genWords(n, WORDS, settings.punctuation, settings.numbers, false);
    T.words.push(...more);
    el.list.insertAdjacentHTML('beforeend', more.map(w => `<div class="word">${lettersHTML(w, '')}</div>`).join(''));
  }

  function measure() {
    const first = el.list.children[0];
    if (!first) return;
    const cs = getComputedStyle(first);
    lineH = first.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
    el.box.style.height = (lineH * 3) + 'px';
  }

  function updateCaret(instant) {
    const node = el.list.children[T.idx];
    if (!node) return;
    const L = (T.typed[T.idx] || '').length;
    const spans = node.children;
    let x, y, h;
    if (L < spans.length) {
      const s = spans[L]; x = s.offsetLeft; y = s.offsetTop; h = s.offsetHeight;
    } else {
      const s = spans[spans.length - 1]; x = s.offsetLeft + s.offsetWidth; y = s.offsetTop; h = s.offsetHeight;
    }
    // keep the current line as the second visible line
    const top0 = el.list.children[0].offsetTop;
    const line = lineH ? Math.round((node.offsetTop - top0) / lineH) : 0;
    el.inner.style.transform = `translateY(${-Math.max(0, line - 1) * lineH}px)`;

    const ch = h * 0.82;
    el.caret.style.height = ch + 'px';
    if (instant) el.caret.classList.add('no-anim');
    el.caret.style.transform = `translate(${x - 1}px, ${y + (h - ch) / 2}px)`;
    if (instant) { void el.caret.offsetWidth; el.caret.classList.remove('no-anim'); }
    el.caret.classList.toggle('idle', !T.started);

    highlightNextKey();
  }

  /* ===================== 4. input handling ===================== */
  function focusInput() {
    if (!el.stage.hidden) el.input.focus({ preventScroll: true });
  }

  function recordKey(expected, ok) {
    T.keys++; T.secKeys++;
    if (ok) T.okKeys++; else T.secErr++;
    if (expected != null) {
      const k = baseKey(expected);
      const s = T.keyStats[k] || (T.keyStats[k] = { hit: 0, miss: 0 });
      ok ? s.hit++ : s.miss++;
    }
  }

  function start() {
    T.started = true;
    T.t0 = performance.now();
    document.body.classList.add('typing');
    el.live.classList.add('is-running');
    timer = setInterval(tick, 1000);
  }

  function tick() {
    if (!T || T.done) return;
    const sec = T.samples.length + 1;
    T.samples.push({ t: sec, wpm: round(correctChars() / 5 / (sec / 60)), raw: T.secKeys * 12, err: T.secErr });
    T.secKeys = 0; T.secErr = 0;
    if (T.timed && sec >= T.timed) { finish(); return; }
    updateLive();
  }

  function onInput() {
    if (!T || T.done) { el.input.value = ''; return; }
    let v = el.input.value;
    const word = T.words[T.idx];
    const prev = T.typed[T.idx] || '';

    const sp = v.indexOf(' ');
    if (sp !== -1) {
      const w = v.slice(0, sp);
      if (!w.length) { el.input.value = ''; return; }        // stray leading space
      if (!T.started) start();
      if (w.length > prev.length) for (let j = prev.length; j < w.length; j++) recordKey(word[j], w[j] === word[j]);
      recordKey(' ', w === word);
      T.typed[T.idx] = w;
      el.input.value = '';
      commitWord();
      return;
    }

    if (v.length > word.length + 12) { v = v.slice(0, word.length + 12); el.input.value = v; }
    if (!T.started && v.length) start();
    if (v.length > prev.length) {
      for (let j = prev.length; j < v.length; j++) recordKey(j < word.length ? word[j] : null, v[j] === word[j]);
    }
    T.typed[T.idx] = v;
    renderWord(T.idx);
    updateCaret();

    if (!T.timed && T.idx === T.words.length - 1 && v === word) { finish(); return; }
    updateLive();
  }

  function commitWord() {
    const i = T.idx;
    T.idx++;
    T.typed[T.idx] = '';
    renderWord(i);
    if (!T.timed && T.idx >= T.words.length) { finish(); return; }
    if (T.timed && T.words.length - T.idx < 40) appendWords(60);
    updateCaret();
    updateLive();
  }

  function onKeydown(e) {
    if (!T || T.done) return;
    if (e.key === 'Backspace' && el.input.value === '' && T.idx > 0) {
      const p = T.idx - 1;
      if (T.typed[p] !== T.words[p]) {
        e.preventDefault();
        T.typed.pop();
        T.idx = p;
        if (e.ctrlKey || e.altKey || e.metaKey) T.typed[p] = '';
        el.input.value = T.typed[p];
        renderWord(p + 1);
        renderWord(p);
        updateCaret();
        updateLive();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
    }
  }

  function correctChars() {
    let c = 0;
    for (let i = 0; i < T.idx; i++) if (T.typed[i] === T.words[i]) c += T.words[i].length + 1;
    const cur = T.typed[T.idx] || '', w = T.words[T.idx] || '';
    if (cur && w.startsWith(cur)) c += cur.length;
    return c;
  }

  function updateLive() {
    if (T.timed) {
      el.counter.textContent = T.started ? Math.max(0, T.timed - T.samples.length) : T.timed;
    } else {
      el.counter.textContent = `${Math.min(T.idx, T.words.length)}/${T.words.length}`;
    }
    if (T.started) {
      const min = (performance.now() - T.t0) / 60000;
      el.liveWpm.textContent = min > 0.03 ? round(correctChars() / 5 / min) : 0;
      el.liveAcc.textContent = T.keys ? round(T.okKeys / T.keys * 100) : 100;
    } else {
      el.live.classList.remove('is-running');
    }
  }

  /* ===================== 5. finishing & results ===================== */
  function consistencyOf(raws) {
    if (raws.length < 2) return 100;
    const m = mean(raws);
    if (!m) return 0;
    const sd = Math.sqrt(mean(raws.map(r => (r - m) ** 2)));
    const cv = sd / m;
    // same shape as the common "kogasa" curve: gentle near 0, flattens toward 0%
    return clamp(100 * (1 - Math.tanh(cv + cv ** 3 / 3 + cv ** 5 / 5)), 0, 100);
  }

  function finish() {
    if (T.done) return;
    T.done = true;
    clearInterval(timer);
    const now = performance.now();
    const elapsed = T.timed ? T.timed : Math.max(0.5, (now - T.t0) / 1000);
    const min = elapsed / 60;

    // add a final partial-second sample for word/quote tests
    const rem = elapsed - T.samples.length;
    if (!T.timed && rem > 0.3) {
      T.samples.push({ t: +elapsed.toFixed(1), wpm: round(correctChars() / 5 / min), raw: round(T.secKeys * 12 / rem), err: T.secErr });
    }

    let correct = 0, incorrect = 0, extra = 0, missed = 0, typedChars = 0;
    const last = Math.min(T.idx, T.words.length - 1);
    for (let i = 0; i <= last; i++) {
      const w = T.words[i], t = T.typed[i] || '';
      typedChars += t.length;
      for (let j = 0; j < Math.max(w.length, t.length); j++) {
        if (j < w.length) {
          if (j < t.length) t[j] === w[j] ? correct++ : incorrect++;
          else if (i < T.idx) missed++;
        } else extra++;
      }
    }
    typedChars += T.idx; // spaces

    const fullSecs = T.samples.filter(s => Number.isInteger(s.t)).map(s => s.raw);
    const r = {
      date: Date.now(),
      label: T.label,
      wpm: round(correctChars() / 5 / min),
      raw: round(typedChars / 5 / min),
      acc: T.keys ? Math.round(T.okKeys / T.keys * 1000) / 10 : 0,
      consistency: round(consistencyOf(fullSecs.length >= 2 ? fullSecs : T.samples.map(s => s.raw))),
      time: Math.round(elapsed * 10) / 10,
      chars: [correct, incorrect, extra, missed],
      practice: !!T.spec.practice
    };
    const valid = elapsed >= 3 && T.keys >= 5 && r.acc >= 40;
    const pb = valid ? saveResult(r) : null;
    showResults(r, valid, pb);
  }

  function saveResult(r) {
    const hist = store.get('tf-history', []);
    hist.push({ date: r.date, label: r.label, wpm: r.wpm, raw: r.raw, acc: r.acc, consistency: r.consistency, time: r.time, practice: r.practice });
    if (hist.length > 500) hist.splice(0, hist.length - 500);
    store.set('tf-history', hist);

    const keys = store.get('tf-keys', {});
    Object.entries(T.keyStats).forEach(([k, s]) => {
      const a = keys[k] || (keys[k] = { hit: 0, miss: 0 });
      a.hit += s.hit; a.miss += s.miss;
    });
    store.set('tf-keys', keys);

    if (r.practice) return null;
    const pbs = store.get('tf-pbs', {});
    const prev = pbs[r.label];
    if (!prev || r.wpm > prev.wpm) {
      pbs[r.label] = { wpm: r.wpm, acc: r.acc, date: r.date };
      store.set('tf-pbs', pbs);
      return { first: !prev, prev: prev ? prev.wpm : 0 };
    }
    return null;
  }

  function showResults(r, valid, pb) {
    document.body.classList.remove('typing');
    el.stage.hidden = true;
    el.results.hidden = false;

    $('#rWpm').textContent = r.wpm;
    $('#rAcc').textContent = `${Math.round(r.acc)}%`;
    $('#rType').textContent = r.label;
    $('#rRaw').textContent = r.raw;
    $('#rCons').textContent = `${r.consistency}%`;
    $('#rChars').textContent = r.chars.join('/');
    $('#rTime').textContent = `${r.time}s`;

    const pbEl = $('#rPb');
    pbEl.hidden = !pb;
    if (pb) $('#rPbText').textContent = pb.first ? 'First result for this test' : `New personal best (+${r.wpm - pb.prev})`;

    const note = $('#rNote');
    note.hidden = valid;
    if (!valid) note.textContent = 'This one was too short or too rough to count, so it was not saved to your progress.';

    const q = $('#rQuote');
    q.hidden = !T.spec.quote;
    if (T.spec.quote) q.innerHTML = `${esc(T.spec.quote.text)}<cite>${esc(T.spec.quote.source)}</cite>`;

    const missed = Object.entries(T.keyStats).filter(([, s]) => s.miss > 0).sort((a, b) => b[1].miss - a[1].miss).slice(0, 8);
    $('#rKeysWrap').hidden = !missed.length;
    $('#rKeys').innerHTML = missed.map(([k, s]) => `<span class="key-chip"><b>${k === ' ' ? 'space' : esc(k)}</b><small>×${s.miss}</small></span>`).join('');
    $('#practiceBtn').hidden = !missed.some(([k]) => /^[a-z]$/.test(k));

    lineChart($('#rChart'), {
      xs: T.samples.map(s => s.t),
      lines: [
        { name: 'wpm', values: T.samples.map(s => s.wpm), area: true },
        { name: 'raw', values: T.samples.map(s => s.raw) }
      ],
      errors: T.samples.map(s => s.err),
      xFmt: x => `${x}s`,
      tip: i => {
        const s = T.samples[i];
        return `${s.t}s<br>wpm ${s.wpm}<br>raw ${s.raw}${s.err ? `<br><span class="t-err">errors ${s.err}</span>` : ''}`;
      }
    });

    el.next.focus({ preventScroll: true });
  }

  /* ===================== 6. charts ===================== */
  function niceMax(v) {
    // a max that splits into four round ticks
    const unit = v > 200 ? 25 : v > 80 ? 10 : v > 20 ? 5 : 2.5;
    return Math.max(10, Math.ceil(v / (unit * 4)) * unit * 4);
  }

  function lineChart(box, cfg) {
    box._cfg = cfg;
    const W = Math.max(280, box.clientWidth - (box.classList.contains('tall') ? 0 : 16));
    const H = box.classList.contains('tall') ? 260 : 210;
    const P = { l: 34, r: 10, t: 12, b: 24 };
    const n = cfg.xs.length;

    if (!n) {
      box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}"><text class="empty-msg" x="${W / 2}" y="${H / 2}" text-anchor="middle">Not enough data yet</text></svg>`;
      return;
    }

    const maxY = niceMax(Math.max(...cfg.lines.flatMap(l => l.values), 0));
    const iw = W - P.l - P.r, ih = H - P.t - P.b;
    const x = i => P.l + (n === 1 ? iw / 2 : i * iw / (n - 1));
    const y = v => P.t + ih * (1 - v / maxY);

    let grid = '', axis = '';
    for (let k = 0; k <= 4; k++) {
      const v = maxY * k / 4, yy = y(v);
      grid += `<line x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}"/>`;
      axis += `<text x="${P.l - 8}" y="${yy + 4}" text-anchor="end">${round(v)}</text>`;
    }
    const ticks = Math.min(n, 7);
    const used = new Set();
    for (let k = 0; k < ticks; k++) {
      const i = ticks === 1 ? 0 : Math.round(k * (n - 1) / (ticks - 1));
      if (used.has(i)) continue;
      used.add(i);
      axis += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(cfg.xFmt ? cfg.xFmt(cfg.xs[i], i) : cfg.xs[i])}</text>`;
    }

    let paths = '';
    cfg.lines.forEach((ln, li) => {
      const pts = ln.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
      if (ln.area && n > 1) paths += `<path class="area" d="M${x(0)},${y(0)} L${pts.join(' L')} L${x(n - 1)},${y(0)} Z"/>`;
      paths += n > 1
        ? `<polyline class="line line-${li}" points="${pts.join(' ')}"/>`
        : `<circle cx="${x(0)}" cy="${y(ln.values[0])}" r="4" class="err" style="fill:var(--accent)"/>`;
    });

    let errs = '';
    if (cfg.errors) {
      cfg.errors.forEach((e, i) => {
        if (e > 0) errs += `<circle class="err" cx="${x(i)}" cy="${y(cfg.lines[0].values[i])}" r="${clamp(2.5 + e * 0.6, 3, 6)}"><title>${e} error${e > 1 ? 's' : ''}</title></circle>`;
      });
    }

    box.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" height="${H}" preserveAspectRatio="none">
        <defs><linearGradient id="tfArea" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="var(--accent)" stop-opacity=".22"/>
          <stop offset="1" stop-color="var(--accent)" stop-opacity="0"/>
        </linearGradient></defs>
        <g class="grid">${grid}</g>
        <g class="axis">${axis}</g>
        ${paths}${errs}
        <line class="guide" x1="0" x2="0" y1="${P.t}" y2="${H - P.b}"/>
        <circle class="hover-dot" r="4.5" cx="0" cy="0"/>
        <rect class="hit" x="${P.l}" y="0" width="${iw}" height="${H}" fill="transparent"/>
      </svg>
      <div class="tip"></div>`;

    if (!cfg.tip) return;
    const svg = box.querySelector('svg'), tip = box.querySelector('.tip');
    const guide = box.querySelector('.guide'), dot = box.querySelector('.hover-dot');
    const move = ev => {
      const rect = svg.getBoundingClientRect();
      const px = (ev.clientX - rect.left) * (W / rect.width);
      const i = clamp(n === 1 ? 0 : Math.round((px - P.l) / iw * (n - 1)), 0, n - 1);
      guide.setAttribute('x1', x(i)); guide.setAttribute('x2', x(i));
      dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(cfg.lines[0].values[i]));
      tip.innerHTML = cfg.tip(i);
      const left = x(i) / W * rect.width + (box.classList.contains('tall') ? 0 : 8);
      const tw = tip.offsetWidth;
      tip.style.left = clamp(left + 12, 0, box.clientWidth - tw) + 'px';
      if (left + 12 + tw > box.clientWidth) tip.style.left = Math.max(0, left - tw - 12) + 'px';
      box.classList.add('hovering');
    };
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerleave', () => box.classList.remove('hovering'));
  }

  /* ===================== 7. keyboard, heatmap & progress ===================== */
  const KB_ROWS = ['`1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./'];
  const SHIFTED = { '~': '`', '!': '1', '@': '2', '#': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', '_': '-', '+': '=', '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/' };
  const baseKey = ch => SHIFTED[ch] || ch.toLowerCase();

  function buildKeyboard(box) {
    box._keys = {};
    box.innerHTML = '';
    KB_ROWS.concat([' ']).forEach((row, ri) => {
      const r = document.createElement('div');
      r.className = `kb-row r${ri}`;
      [...row].forEach(k => {
        const s = document.createElement('span');
        s.className = 'key' + (k === ' ' ? ' space' : '');
        s.textContent = k === ' ' ? 'space' : k;
        box._keys[k] = s;
        r.appendChild(s);
      });
      box.appendChild(r);
    });
  }

  let litKey = null;
  function highlightNextKey() {
    if (el.kb.hidden || !el.kb._keys) return;
    if (litKey) litKey.classList.remove('next');
    litKey = null;
    if (!T || T.done) return;
    const w = T.words[T.idx] || '', t = T.typed[T.idx] || '';
    let ch;
    if (t.length < w.length && w.startsWith(t)) ch = w[t.length];
    else if (t === w) ch = ' ';
    else return; // there's a typo to fix first
    const k = el.kb._keys[baseKey(ch)];
    if (k) { k.classList.add('next'); litKey = k; }
  }

  function weakKeys(stats, min = 8) {
    return Object.entries(stats)
      .filter(([k, s]) => /^[a-z]$/.test(k) && s.hit + s.miss >= min && s.miss > 0)
      .map(([k, s]) => [k, s.miss / (s.hit + s.miss), s])
      .sort((a, b) => b[1] - a[1]);
  }

  function renderProgress() {
    const hist = store.get('tf-history', []);
    const empty = !hist.length;
    $('#progressEmpty').hidden = !empty;
    $('#progressBody').hidden = empty;
    if (empty) return;

    const recent = hist.slice(-10);
    const best = hist.reduce((b, h) => h.wpm > b.wpm ? h : b, hist[0]);
    const cards = [
      ['tests', hist.length, ''],
      ['time typing', fmtDuration(hist.reduce((s, h) => s + h.time, 0)), ''],
      ['best', best.wpm, 'wpm', true],
      ['avg last 10', round(mean(recent.map(h => h.wpm))), 'wpm'],
      ['accuracy last 10', round(mean(recent.map(h => h.acc))), '%']
    ];
    $('#statCards').innerHTML = cards.map(([k, v, u, hl]) =>
      `<div class="card${hl ? ' hl' : ''}"><div class="k">${k}</div><div class="v">${v}${u ? `<small>${u}</small>` : ''}</div></div>`).join('');

    const last = hist.slice(-50);
    const avg = last.map((_, i) => round(mean(last.slice(Math.max(0, i - 4), i + 1).map(h => h.wpm))));
    lineChart($('#historyChart'), {
      xs: last.map((h, i) => i + 1),
      lines: [{ name: 'wpm', values: last.map(h => h.wpm), area: true }, { name: 'avg', values: avg }],
      xFmt: (x, i) => fmtDate(last[i].date),
      tip: i => `${esc(last[i].label)}<br>${fmtDate(last[i].date, true)}<br>wpm ${last[i].wpm} · acc ${Math.round(last[i].acc)}%`
    });

    // heatmap
    const keys = store.get('tf-keys', {});
    const hk = $('#heatKeyboard');
    if (!hk._keys) buildKeyboard(hk);
    Object.entries(hk._keys).forEach(([k, node]) => {
      const s = keys[k];
      const total = s ? s.hit + s.miss : 0;
      node.classList.toggle('has-data', total >= 5);
      if (total >= 5) {
        const rate = s.miss / total;
        const pct = round(clamp(rate * 6, 0, 1) * 85);
        node.style.background = `color-mix(in srgb, var(--error) ${pct}%, var(--surface-2))`;
        node.style.color = pct > 45 ? 'var(--on-accent)' : '';
        node.title = `${k === ' ' ? 'space' : k}: ${(rate * 100).toFixed(1)}% missed of ${total}`;
      } else {
        node.style.background = ''; node.style.color = ''; node.title = `${k === ' ' ? 'space' : k}: not enough data`;
      }
    });
    const weak = weakKeys(keys).slice(0, 6);
    $('#weakKeys').innerHTML = weak.length
      ? weak.map(([k, r]) => `<span class="key-chip"><b>${esc(k)}</b><small>${(r * 100).toFixed(1)}%</small></span>`).join('')
      : '<span class="none">Not enough misses yet to call out any keys.</span>';
    $('#practiceWeakBtn').hidden = !weak.length;

    // personal bests
    const pbs = Object.entries(store.get('tf-pbs', {})).sort((a, b) => b[1].wpm - a[1].wpm);
    $('#pbTable tbody').innerHTML = pbs.length
      ? pbs.map(([k, p]) => `<tr><td>${esc(k)}</td><td class="num strong">${p.wpm}</td><td class="num">${Math.round(p.acc)}%</td><td class="num dim">${fmtDate(p.date)}</td></tr>`).join('')
      : '<tr><td colspan="4" class="dim">Personal bests show up after your first full test.</td></tr>';

    // recent
    $('#recentTable tbody').innerHTML = hist.slice(-15).reverse().map(h =>
      `<tr><td class="dim">${fmtDate(h.date, true)}</td><td>${esc(h.label)}</td><td class="num strong">${h.wpm}</td><td class="num">${h.raw}</td><td class="num">${Math.round(h.acc)}%</td><td class="num">${h.consistency}%</td></tr>`).join('');
  }

  /* ===================== 8. wiring ===================== */
  let view = 'test';
  function showView(name) {
    if (!['test', 'progress', 'about'].includes(name)) name = 'test';
    view = name;
    document.body.dataset.view = name;
    $$('.view').forEach(v => { v.hidden = v.id !== `view-${name}`; });
    $$('.nav-link').forEach(a => a.dataset.view === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    document.body.classList.remove('typing');
    if (name === 'progress') renderProgress();
    if (name === 'test') {
      if (!T || (T.started && !T.done) || (T.done && el.results.hidden)) newTest();
      else if (!el.stage.hidden) { requestAnimationFrame(() => { measure(); updateCaret(true); focusInput(); }); }
    } else if (T && T.started && !T.done) {
      clearInterval(timer); T.done = true; // abandon a running test when leaving
    }
    window.scrollTo({ top: 0 });
  }

  function syncConfig() {
    $$('[data-toggle]').forEach(b => b.setAttribute('aria-pressed', !!settings[b.dataset.toggle]));
    $$('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === settings.mode));
    $$('[data-time]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.time === settings.time));
    $$('[data-words]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.words === settings.words));
    $$('[data-quote]').forEach(b => b.setAttribute('aria-pressed', b.dataset.quote === settings.quote));
    $$('.opts').forEach(g => { g.hidden = g.dataset.for !== settings.mode; });
    const noFlags = settings.mode === 'quote' || settings.mode === 'custom';
    $$('[data-toggle="punctuation"], [data-toggle="numbers"]').forEach(b => { b.disabled = noFlags; });
    el.kb.hidden = !settings.keyboard;
    if (settings.keyboard && !el.kb._keys) buildKeyboard(el.kb);
    $$('.swatch').forEach(b => b.setAttribute('aria-pressed', b.dataset.theme === settings.theme));
  }

  function applyTheme(t) {
    settings.theme = t;
    document.documentElement.dataset.theme = t;
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    $('meta[name="theme-color"]').setAttribute('content', bg);
    saveSettings();
    syncConfig();
    // charts read CSS variables, but redraw so the tooltip colors etc. match
    redrawCharts();
  }

  function redrawCharts() {
    ['#rChart', '#historyChart'].forEach(sel => {
      const b = $(sel);
      if (b._cfg && b.offsetParent) lineChart(b, b._cfg);
    });
  }

  function openCustom() {
    const d = $('#customDialog');
    $('#customText').value = settings.custom || '';
    if (typeof d.showModal === 'function') d.showModal();
    else { const t = prompt('Custom text', settings.custom); if (t != null) useCustom(t); }
    setTimeout(() => $('#customText').focus(), 30);
  }
  function useCustom(text) {
    const clean = String(text).replace(/\s+/g, ' ').trim();
    if (!clean) { toast('Add some text first.'); return; }
    settings.custom = clean.slice(0, 5000);
    settings.mode = 'custom';
    saveSettings(); syncConfig(); newTest();
  }

  // config clicks
  $('#config').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.action === 'custom') { openCustom(); return; }
    if (d.toggle) settings[d.toggle] = !settings[d.toggle];
    else if (d.mode) settings.mode = d.mode;
    else if (d.time) settings.time = +d.time;
    else if (d.words) settings.words = +d.words;
    else if (d.quote) settings.quote = d.quote;
    saveSettings();
    syncConfig();
    if (d.toggle === 'keyboard') { if (el.results.hidden) { updateCaret(true); focusInput(); } return; }
    newTest();
  });

  $('#customForm').addEventListener('submit', e => {
    if (e.submitter && e.submitter.value === 'ok') useCustom($('#customText').value);
  });
  $('#customDialog').addEventListener('close', () => { if (view === 'test') focusInput(); });

  $$('.swatch').forEach(b => b.addEventListener('click', () => applyTheme(b.dataset.theme)));

  el.input.addEventListener('input', onInput);
  el.input.addEventListener('keydown', onKeydown);
  el.input.addEventListener('paste', e => e.preventDefault());
  el.input.addEventListener('focus', () => el.wrap.classList.remove('is-unfocused'));
  el.input.addEventListener('blur', () => el.wrap.classList.add('is-unfocused'));
  el.wrap.addEventListener('mousedown', e => { e.preventDefault(); focusInput(); });

  el.restart.addEventListener('click', () => newTest());
  el.next.addEventListener('click', () => newTest());
  $('#repeatBtn').addEventListener('click', () => newTest({ ...T.spec }));
  $('#practiceBtn').addEventListener('click', () => {
    const keys = Object.entries(T.keyStats).filter(([, s]) => s.miss > 0).sort((a, b) => b[1].miss - a[1].miss).map(x => x[0]);
    const spec = practiceSpec(keys);
    if (spec) newTest(spec);
  });
  $('#practiceWeakBtn').addEventListener('click', () => {
    const spec = practiceSpec(weakKeys(store.get('tf-keys', {})).map(x => x[0]));
    if (spec) { location.hash = '#test'; showView('test'); newTest(spec); }
  });
  $('#clearBtn').addEventListener('click', () => {
    if (!confirm('Clear all saved tests, personal bests and key stats from this browser?')) return;
    ['tf-history', 'tf-pbs', 'tf-keys'].forEach(store.del);
    renderProgress();
    toast('History cleared');
  });

  // views via hash
  window.addEventListener('hashchange', () => showView(location.hash.slice(1)));

  // global shortcuts
  document.addEventListener('keydown', e => {
    if (view !== 'test' || document.querySelector('dialog[open]')) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      (el.results.hidden ? el.restart : el.next).focus();
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); newTest(); return; }
    if (!el.results.hidden) return;
    const t = e.target;
    const inControl = t && t !== el.input && (t.matches('input, textarea, select') || (t.matches('button, a') && (e.key === 'Enter' || e.key === ' ')));
    if (t !== el.input && !inControl && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key.length === 1 || e.key === 'Backspace')) {
      focusInput();
    }
  });

  // show the chrome again when the mouse moves
  let lastMove = 0;
  document.addEventListener('mousemove', e => {
    if (!document.body.classList.contains('typing')) return;
    const now = performance.now();
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 3 && now - lastMove > 50) document.body.classList.remove('typing');
    lastMove = now;
  });

  let rz;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      if (T && !el.stage.hidden) { measure(); updateCaret(true); }
      redrawCharts();
    }, 120);
  });

  // fonts change glyph widths: re-measure once they load
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (T && !el.stage.hidden) { measure(); updateCaret(true); } });

  // boot
  document.documentElement.dataset.theme = settings.theme;
  syncConfig();
  showView(location.hash.slice(1) || 'test');
  if (!T) newTest();

  // tiny hook for automated tests
  window.TypeFast = { get test() { return T; }, newTest, settings };
})();
