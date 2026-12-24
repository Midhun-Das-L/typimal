/*
 * Phonetic word model for adaptive lessons.
 *
 * A letter-level Markov chain (two letters of context) is trained on the word list and quotes.
 * It then generates pronounceable pseudo-words that use only the letters the learner has
 * unlocked, so practice feels like language even with six letters, and it leans toward
 * the current focus letter.
 */
(() => {
  'use strict';
  const TF = window.TF;

  // English letters roughly from most to least useful to learn first
  TF.LEARN_ORDER = 'enitrlsauodychgmpbkvwfzxqj'.split('');

  const tri = {};   // 'ab' -> { c: count }
  const bi = {};    // 'b'  -> { c: count }

  function add(table, ctx, ch) {
    const t = table[ctx] || (table[ctx] = {});
    t[ch] = (t[ch] || 0) + 1;
  }

  function train(words) {
    for (const raw of words) {
      const w = raw.toLowerCase().replace(/[^a-z]/g, '');
      if (w.length < 2) continue;
      const s = '^^' + w + '$';
      for (let i = 2; i < s.length; i++) {
        add(tri, s.slice(i - 2, i), s[i]);
        add(bi, s[i - 1], s[i]);
      }
    }
  }

  const corpus = [...(window.TF_WORDS || [])];
  (window.TF_QUOTES || []).forEach(q => corpus.push(...q.text.split(/\s+/)));
  train(corpus);

  function nextChar(ctx, allowed, len, minLen, maxLen, r) {
    const canEnd = len >= minLen;
    const mustEnd = len >= maxLen;
    if (mustEnd) return '$';
    const filter = t => Object.entries(t || {}).filter(([c]) => c === '$' ? canEnd : allowed.has(c));
    let options = filter(tri[ctx]);
    if (!options.length) options = filter(bi[ctx[1]]);
    if (!options.length) {
      if (canEnd && r() < 0.35) return '$';
      return TF.pick([...allowed], r);
    }
    return TF.weightedPick(options, r);
  }

  /** One pronounceable pseudo-word using only `allowed` letters. */
  TF.pseudoWord = (allowed, r = TF.rng, minLen = 3, maxLen = 8) => {
    let ctx = '^^', out = '';
    for (let guard = 0; guard < 20; guard++) {
      const ch = nextChar(ctx, allowed, out.length, minLen, maxLen, r);
      if (ch === '$') break;
      out += ch;
      ctx = ctx[1] + ch;
    }
    return out.length ? out : TF.pick([...allowed], r);
  };

  /**
   * A lesson: n words from the unlocked letters, about half of them containing the focus letter.
   * Real dictionary words are mixed in when enough of them fit the unlocked letters.
   */
  TF.lessonWords = (letters, focus, n = 14, r = TF.rng) => {
    const allowed = new Set(letters);
    const real = (window.TF_WORDS || []).filter(w => w.length >= 2 && [...w].every(c => allowed.has(c)));
    const realFocus = focus ? real.filter(w => w.includes(focus)) : real;
    const out = [];
    let retries = 0;
    for (let i = 0; i < n; i++) {
      const wantFocus = focus && r() < 0.6;
      let w = '';
      if (real.length >= 12 && r() < 0.35) {
        w = TF.pick(wantFocus && realFocus.length ? realFocus : real, r);
      } else {
        for (let t = 0; t < 25; t++) {
          w = TF.pseudoWord(allowed, r, 3, 7);
          if (!wantFocus || w.includes(focus)) break;
        }
      }
      if (out.length && out[out.length - 1] === w && retries++ < 10) { i--; continue; }
      out.push(w);
    }
    return out;
  };
  /**
   * Words for a test from `pool`. With a seeded TF.rng the output is fully reproducible,
   * which is what makes challenge links give a friend the exact same text.
   * state carries sentence capitalisation across calls when more words are appended.
   */
  TF.testWords = (n, opts = {}) => {
    const { pool = window.TF_WORDS || [], punct = false, nums = false, endSentence = true, state = { capNext: true }, r = TF.rng } = opts;
    const out = [];
    for (let i = 0; i < n; i++) {
      let w = TF.pick(pool, r);
      if (out.length && out[out.length - 1].toLowerCase().includes(w)) w = TF.pick(pool, r);
      if (nums && r() < 0.1) {
        w = String(Math.floor(r() * (r() < 0.5 ? 100 : 10000)));
      } else if (punct) {
        if (state.capNext) w = w[0].toUpperCase() + w.slice(1);
        state.capNext = false;
        const x = r();
        if (x < 0.09) w += ',';
        else if (x < 0.15) { w += '.'; state.capNext = true; }
        else if (x < 0.17) { w += '?'; state.capNext = true; }
        else if (x < 0.18) { w += '!'; state.capNext = true; }
        else if (x < 0.20) w = `"${w}"`;
        else if (x < 0.21) w += ';';
        else if (x < 0.22) w += ':';
        else if (x < 0.23) w = `(${w})`;
      }
      out.push(w);
    }
    if (punct && endSentence && out.length) {
      const last = out.length - 1;
      if (!/[.?!]["')]?$/.test(out[last]) && !/^\d+$/.test(out[last])) out[last] = out[last].replace(/[,;:]$/, '') + '.';
    }
    return out;
  };
})();
