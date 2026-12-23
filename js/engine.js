/*
 * TypeFast typing engine.
 *
 * One engine instance owns one typing surface (Learn and Test each have their own).
 * It renders words, moves the caret, records every keystroke with its timing,
 * and reports a result object when the run ends. It knows nothing about pages,
 * results screens or storage; the app wires those up through callbacks.
 *
 *   const eng = TF.createEngine(hostElement, {
 *     settings,                 // live settings object (caret, strict, blind, sound...)
 *     onStart(), onProgress(live), onFinish(result)
 *   });
 *   eng.load({ words, timed, label, kind, paceWpm, indent });
 */
(() => {
  'use strict';
  const TF = window.TF;
  const NL = '\n';
  const isLetter = c => c >= 'a' && c <= 'z';

  /** Turn a code snippet into tokens: words, '\n' line breaks, and an indent map. */
  TF.codeTokens = src => {
    const words = [], indent = {};
    src.split('\n').forEach(line => {
      const t = line.trim();
      if (!t) return;
      if (words.length) words.push(NL);
      const ind = line.length - line.trimStart().length;
      if (ind) indent[words.length] = ind;
      words.push(...t.split(/\s+/));
    });
    return { words, indent };
  };

  TF.createEngine = (host, opts) => {
    const S = opts.settings;
    host.classList.add('engine');
    host.innerHTML = `
      <div class="words-wrap is-unfocused">
        <input class="ghost-input" type="text" aria-label="Type the words shown"
               autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
        <div class="words" aria-hidden="true">
          <div class="words-inner">
            <div class="caret pace" hidden></div>
            <div class="caret main"></div>
            <div class="word-list"></div>
          </div>
        </div>
        <div class="focus-hint" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="15" height="15"><path d="M5 3l13 8-6 1.5L9 19z" fill="currentColor"/></svg>
          Click here or start typing
        </div>
      </div>`;
    const el = {
      wrap: host.querySelector('.words-wrap'), input: host.querySelector('.ghost-input'),
      box: host.querySelector('.words'), inner: host.querySelector('.words-inner'),
      list: host.querySelector('.word-list'), caret: host.querySelector('.caret.main'),
      pace: host.querySelector('.caret.pace')
    };

    let T = null, timer = null, raf = 0, lineH = 0;

    /* ---------- loading & rendering ---------- */
    function load(spec) {
      stop();
      T = {
        spec, words: [...spec.words], indent: spec.indent || {}, timed: spec.timed || 0,
        label: spec.label || '', kind: spec.kind || 'test',
        typed: [''], idx: 0, started: false, done: false, t0: 0,
        keys: 0, okKeys: 0, secKeys: 0, secErr: 0, samples: [],
        keyStats: {}, timings: {}, bigrams: {}, confusions: {},
        lastKeyAt: 0, lastOk: false, lastChar: '', frames: [],
        paceRate: spec.paceWpm ? spec.paceWpm * 5 / 60000 : 0, starts: []
      };
      el.input.value = '';
      applyClasses();
      render();
      computeStarts();
      el.pace.hidden = !T.paceRate;
      if (T.paceRate) placePace(0);
      emitProgress();
    }

    function applyClasses() {
      host.classList.toggle('blind', !!S.blind);
      host.classList.toggle('no-smooth', S.smoothCaret === false);
      el.caret.dataset.style = S.caret || 'line';
    }

    const letters = (word, typed) => {
      let h = '';
      const n = Math.max(word.length, typed.length);
      for (let j = 0; j < n; j++) {
        if (j < word.length) {
          const c = j < typed.length ? (typed[j] === word[j] ? ' ok' : ' bad') : '';
          h += `<span class="l${c}">${TF.esc(word[j])}</span>`;
        } else {
          h += `<span class="l bad extra">${TF.esc(typed[j])}</span>`;
        }
      }
      return h;
    };
    const wordHTML = (w, i) => {
      if (w === NL) return '<div class="word nl"></div>';
      const eol = T.words[i + 1] === NL ? ' eol' : '';
      const ind = T.indent[i] ? ` style="margin-left:${T.indent[i]}ch"` : '';
      return `<div class="word${eol}"${ind}>${letters(w, '')}</div>`;
    };

    function render() {
      el.list.innerHTML = T.words.map(wordHTML).join('');
      el.inner.style.transform = 'translateY(0)';
      measure();
      updateCaret(true);
    }

    function renderWord(i) {
      const node = el.list.children[i];
      if (!node || T.words[i] === NL) return;
      const typed = T.typed[i] || '';
      node.innerHTML = letters(T.words[i], typed);
      node.classList.toggle('miss', i < T.idx && typed !== T.words[i]);
    }

    function appendWords(more) {
      const start = T.words.length;
      T.words.push(...more);
      el.list.insertAdjacentHTML('beforeend', more.map((w, k) => wordHTML(w, start + k)).join(''));
      computeStarts();
    }

    function computeStarts() {
      let c = 0;
      T.starts = T.words.map(w => { const s = c; c += w === NL ? 0 : w.length + 1; return s; });
    }

    function measure() {
      const first = [...el.list.children].find(n => !n.classList.contains('nl'));
      if (!first || !first.offsetHeight) return;
      const cs = getComputedStyle(first);
      lineH = first.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
      el.box.style.height = (lineH * (S.lines || 3)) + 'px';
    }

    function spanBox(i, j) {
      const node = el.list.children[i];
      if (!node) return null;
      const spans = node.children;
      if (!spans.length) return null;
      if (j < spans.length) { const s = spans[j]; return { x: s.offsetLeft, y: s.offsetTop, w: s.offsetWidth, h: s.offsetHeight, node }; }
      const s = spans[spans.length - 1];
      return { x: s.offsetLeft + s.offsetWidth, y: s.offsetTop, w: s.offsetWidth, h: s.offsetHeight, node };
    }

    function placeCaret(c, b, instant) {
      const style = c.dataset.style || 'line';
      let x = b.x, y = b.y, w = 2, h = b.h * 0.82;
      if (style === 'block') { w = b.w; h = b.h * 0.9; }
      else if (style === 'underline') { w = b.w; h = 2; y = b.y + b.h * 0.92; }
      if (style === 'line') { x -= 1; y += (b.h - h) / 2; }
      else if (style === 'block') y += (b.h - h) / 2;
      if (instant) c.classList.add('no-anim');
      c.style.width = w + 'px';
      c.style.height = h + 'px';
      c.style.transform = `translate(${x}px, ${y}px)`;
      if (instant) { void c.offsetWidth; c.classList.remove('no-anim'); }
    }

    function updateCaret(instant) {
      const b = spanBox(T.idx, (T.typed[T.idx] || '').length);
      if (!b) return;
      const top0 = el.list.children[0].offsetTop;
      const line = lineH ? Math.round((b.node.offsetTop - top0) / lineH) : 0;
      el.inner.style.transform = `translateY(${-Math.max(0, line - 1) * lineH}px)`;
      placeCaret(el.caret, b, instant);
      el.caret.classList.toggle('idle', !T.started);
    }

    function placePace(chars) {
      const st = T.starts;
      let lo = 0, hi = st.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (st[mid] <= chars) lo = mid; else hi = mid - 1; }
      let i = lo;
      while (T.words[i] === NL && i < T.words.length - 1) i++;
      const j = Math.min(Math.max(0, Math.floor(chars - st[i])), T.words[i].length);
      const b = spanBox(i, j);
      if (b) placeCaret(el.pace, b, true);
    }

    function paceLoop() {
      if (!T || T.done || !T.started) return;
      placePace((performance.now() - T.t0) * T.paceRate);
      raf = requestAnimationFrame(paceLoop);
    }

    /* ---------- recording ---------- */
    function keystroke(expected, typedCh, now, okOverride) {
      const ok = okOverride != null ? okOverride : typedCh === expected;
      T.keys++; T.secKeys++;
      if (ok) T.okKeys++; else T.secErr++;
      if (expected != null) {
        const k = TF.baseKey(expected);
        const s = T.keyStats[k] || (T.keyStats[k] = { hit: 0, miss: 0 });
        ok ? s.hit++ : s.miss++;
        if (!ok && typedCh != null && typedCh !== expected) {
          const c = T.confusions[k] || (T.confusions[k] = {});
          const t = typedCh === NL ? 'enter' : typedCh.toLowerCase();
          c[t] = (c[t] || 0) + 1;
        }
        if (ok && T.lastOk && T.lastKeyAt) {
          const dt = now - T.lastKeyAt;
          if (dt > 0 && dt < 2500 && isLetter(k)) {
            (T.timings[k] = T.timings[k] || []).push(Math.round(dt));
            if (isLetter(T.lastChar)) (T.bigrams[T.lastChar + k] = T.bigrams[T.lastChar + k] || []).push(Math.round(dt));
          }
        }
        T.lastChar = k;
      } else {
        T.lastChar = '';
      }
      T.lastKeyAt = now;
      T.lastOk = ok;
      if (S.sound) ok ? TF.sound.key(S.soundStyle, S.volume) : TF.sound.error(S.volume);
      return ok;
    }

    const frame = now => { if (T.started) T.frames.push([Math.round(now - T.t0), T.idx, T.typed[T.idx] || '']); };

    function shake() {
      const node = el.list.children[T.idx];
      if (!node) return;
      node.classList.remove('shake');
      void node.offsetWidth;
      node.classList.add('shake');
    }

    /* ---------- run lifecycle ---------- */
    function start(now) {
      T.started = true;
      T.t0 = now;
      el.caret.classList.remove('idle');
      timer = setInterval(tick, 1000);
      if (T.paceRate) raf = requestAnimationFrame(paceLoop);
      opts.onStart && opts.onStart();
    }

    function stop() {
      clearInterval(timer); timer = null;
      cancelAnimationFrame(raf); raf = 0;
    }

    function tick() {
      if (!T || T.done) return;
      const sec = T.samples.length + 1;
      T.samples.push({ t: sec, wpm: Math.round(correctChars() / 5 / (sec / 60)), raw: T.secKeys * 12, err: T.secErr });
      T.secKeys = 0; T.secErr = 0;
      if (T.timed && sec >= T.timed) { finish(); return; }
      emitProgress();
    }

    function onInput() {
      if (!T || T.done) { el.input.value = ''; return; }
      const now = performance.now();
      let v = el.input.value;
      const word = T.words[T.idx];
      const prev = T.typed[T.idx] || '';

      const sp = v.indexOf(' ');
      if (sp !== -1) {
        const w = v.slice(0, sp);
        if (!w.length) { el.input.value = prev; return; }
        if (!T.started) start(now);
        for (let j = prev.length; j < w.length; j++) {
          const ok = keystroke(j < word.length ? word[j] : null, w[j], now);
          if (!ok && S.strict) { el.input.value = w.slice(0, j); T.typed[T.idx] = el.input.value; renderWord(T.idx); updateCaret(); shake(); return; }
        }
        commit(w, ' ', now);
        return;
      }

      if (v.length > word.length + 12) { v = v.slice(0, word.length + 12); el.input.value = v; }
      if (v.length > prev.length) {
        if (!T.started) start(now);
        for (let j = prev.length; j < v.length; j++) {
          const ok = keystroke(j < word.length ? word[j] : null, v[j], now);
          if (!ok && S.strict) { v = v.slice(0, j); el.input.value = v; shake(); break; }
        }
      }
      T.typed[T.idx] = v;
      renderWord(T.idx);
      updateCaret();
      frame(now);

      if (!T.timed && isLastWord() && v === word) { finish(); return; }
      emitProgress();
    }

    const isLastWord = () => T.idx === T.words.length - 1;

    function commit(w, trigger, now) {
      const word = T.words[T.idx];
      const expectTrig = T.words[T.idx + 1] === NL ? NL : ' ';
      if (S.strict && w !== word) {
        keystroke(expectTrig, trigger, now, false);
        el.input.value = w;
        T.typed[T.idx] = w;
        renderWord(T.idx);
        shake();
        return;
      }
      keystroke(expectTrig, trigger, now, trigger === expectTrig && w === word);
      T.typed[T.idx] = w;
      frame(now);
      const i = T.idx;
      T.idx++;
      while (T.words[T.idx] === NL) { T.typed[T.idx] = NL; T.idx++; }
      T.typed[T.idx] = '';
      el.input.value = '';
      renderWord(i);
      if (!T.timed && T.idx >= T.words.length) { finish(); return; }
      if (T.timed && T.words.length - T.idx < 40 && opts.moreWords) appendWords(opts.moreWords(60));
      updateCaret();
      frame(now);
      emitProgress();
    }

    function onKeydown(e) {
      if (!T || T.done) return;
      if (e.key === 'Backspace' && el.input.value === '' && T.idx > 0) {
        let p = T.idx - 1;
        while (p > 0 && T.words[p] === NL) p--;
        if (T.words[p] !== NL && T.typed[p] !== T.words[p] && !S.strict) {
          e.preventDefault();
          const old = T.idx;
          T.typed.length = p + 1;
          T.idx = p;
          if (e.ctrlKey || e.altKey || e.metaKey) T.typed[p] = '';
          el.input.value = T.typed[p];
          for (let i = p; i <= old; i++) renderWord(i);
          updateCaret();
          frame(performance.now());
          emitProgress();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (T.words[T.idx + 1] === NL && el.input.value.length) {
          const now = performance.now();
          if (!T.started) start(now);
          commit(el.input.value, NL, now);
        }
      }
    }

    function correctChars() {
      let c = 0;
      for (let i = 0; i < T.idx; i++) if (T.words[i] !== NL && T.typed[i] === T.words[i]) c += T.words[i].length + 1;
      const cur = T.typed[T.idx] || '', w = T.words[T.idx] || '';
      if (cur && w.startsWith(cur)) c += cur.length;
      return c;
    }

    const realCount = n => { let c = 0; for (let i = 0; i < n && i < T.words.length; i++) if (T.words[i] !== NL) c++; return c; };

    function emitProgress() {
      if (!opts.onProgress || !T) return;
      const min = T.started ? (performance.now() - T.t0) / 60000 : 0;
      opts.onProgress({
        started: T.started, timed: T.timed,
        remaining: T.timed ? Math.max(0, T.timed - T.samples.length) : 0,
        done: realCount(T.idx), total: realCount(T.words.length),
        wpm: min > 0.03 ? Math.round(correctChars() / 5 / min) : 0,
        acc: T.keys ? Math.round(T.okKeys / T.keys * 100) : 100,
        next: nextChar()
      });
    }

    function nextChar() {
      if (!T || T.done) return null;
      const w = T.words[T.idx] || '', t = T.typed[T.idx] || '';
      if (t.length < w.length && w.startsWith(t)) return w[t.length];
      if (t === w) return T.words[T.idx + 1] === NL ? NL : (T.idx < T.words.length - 1 || T.timed ? ' ' : null);
      return null;
    }

    function consistencyOf(raws) {
      if (raws.length < 2) return 100;
      const m = TF.mean(raws);
      if (!m) return 0;
      const cv = Math.sqrt(TF.mean(raws.map(r => (r - m) ** 2))) / m;
      return TF.clamp(100 * (1 - Math.tanh(cv + cv ** 3 / 3 + cv ** 5 / 5)), 0, 100);
    }

    function finish() {
      if (T.done) return;
      T.done = true;
      stop();
      const now = performance.now();
      const elapsed = T.timed ? T.timed : Math.max(0.5, (now - T.t0) / 1000);
      const min = elapsed / 60;
      const rem = elapsed - T.samples.length;
      if (!T.timed && rem > 0.3) {
        T.samples.push({ t: +elapsed.toFixed(1), wpm: Math.round(correctChars() / 5 / min), raw: Math.round(T.secKeys * 12 / rem), err: T.secErr });
      }
      let correct = 0, incorrect = 0, extra = 0, missed = 0, typedChars = 0;
      const last = Math.min(T.idx, T.words.length - 1);
      for (let i = 0; i <= last; i++) {
        const w = T.words[i];
        if (w === NL) continue;
        const t = T.typed[i] || '';
        typedChars += t.length + (i < T.idx ? 1 : 0);
        for (let j = 0; j < Math.max(w.length, t.length); j++) {
          if (j < w.length) {
            if (j < t.length) t[j] === w[j] ? correct++ : incorrect++;
            else if (i < T.idx) missed++;
          } else extra++;
        }
      }
      const full = T.samples.filter(s => Number.isInteger(s.t)).map(s => s.raw);
      const r = {
        date: Date.now(), label: T.label, kind: T.kind, timed: T.timed,
        wpm: Math.round(correctChars() / 5 / min),
        cpm: Math.round(correctChars() / min),
        raw: Math.round(typedChars / 5 / min),
        acc: T.keys ? Math.round(T.okKeys / T.keys * 1000) / 10 : 0,
        consistency: Math.round(consistencyOf(full.length >= 2 ? full : T.samples.map(s => s.raw))),
        time: Math.round(elapsed * 10) / 10,
        chars: [correct, incorrect, extra, missed],
        samples: T.samples, keyStats: T.keyStats, timings: T.timings, bigrams: T.bigrams, confusions: T.confusions,
        frames: T.frames, words: T.words.slice(0, Math.min(T.words.length, T.idx + 1)), indent: T.indent,
        spec: T.spec, keys: T.keys
      };
      r.valid = elapsed >= 2 && T.keys >= 5 && r.acc >= 40;
      opts.onFinish && opts.onFinish(r);
    }

    /* ---------- events ---------- */
    el.input.addEventListener('input', onInput);
    el.input.addEventListener('keydown', onKeydown);
    el.input.addEventListener('paste', e => e.preventDefault());
    el.input.addEventListener('focus', () => el.wrap.classList.remove('is-unfocused'));
    el.input.addEventListener('blur', () => el.wrap.classList.add('is-unfocused'));
    el.wrap.addEventListener('mousedown', e => { e.preventDefault(); api.focus(); });

    const api = {
      load,
      get test() { return T; },
      get input() { return el.input; },
      focus() { if (host.offsetParent !== null) el.input.focus({ preventScroll: true }); },
      refresh() { if (!T) return; applyClasses(); measure(); updateCaret(true); if (T.paceRate && !T.started) placePace(0); },
      abort() { if (T && !T.done) { T.done = true; stop(); } },
      isRunning: () => !!(T && T.started && !T.done),
      nextChar
    };
    return api;
  };

  /**
   * Replay a finished run inside `box` from its recorded frames.
   * Returns a stop() function.
   */
  TF.replay = (box, r, speed = 1, onEnd) => {
    const words = r.words;
    const typed = words.map(() => '');
    let idx = 0;
    const ind = r.indent || {};
    box.innerHTML = `<div class="replay-words">${words.map((w, i) => w === NL ? '<div class="word nl"></div>'
      : `<div class="word${words[i + 1] === NL ? ' eol' : ''}"${ind[i] ? ` style="margin-left:${ind[i]}ch"` : ''}></div>`).join('')}</div>`;
    const list = box.firstElementChild;
    const paint = i => {
      const n = list.children[i];
      const w = words[i];
      if (!n || w === NL) return;
      const t = typed[i] || '';
      let h = '';
      for (let j = 0; j < Math.max(w.length, t.length); j++) {
        if (j < w.length) h += `<span class="l${j < t.length ? (t[j] === w[j] ? ' ok' : ' bad') : ''}">${TF.esc(w[j])}</span>`;
        else h += `<span class="l bad extra">${TF.esc(t[j])}</span>`;
      }
      n.innerHTML = h;
      n.classList.toggle('miss', i < idx && t !== w);
      n.classList.toggle('current', i === idx);
    };
    words.forEach((_, i) => paint(i));
    const timers = [];
    r.frames.forEach(([t, i, v]) => {
      timers.push(setTimeout(() => {
        const old = idx;
        if (i < old) for (let k = i + 1; k <= old; k++) typed[k] = '';
        idx = i;
        if (i < typed.length) typed[i] = v;
        for (let k = Math.min(i, old); k <= Math.max(i, old); k++) paint(k);
        const n = list.children[i];
        if (n) box.scrollTop = Math.max(0, n.offsetTop - box.clientHeight / 2);
      }, t / speed));
    });
    const endAt = (r.frames.length ? r.frames[r.frames.length - 1][0] : 0) / speed + 300;
    timers.push(setTimeout(() => onEnd && onEnd(), endAt));
    return () => timers.forEach(clearTimeout);
  };
})();
