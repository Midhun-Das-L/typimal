/*
 * Scoring: pure functions shared by the typing engine and the tests.
 *
 * words  – the target tokens ('\n' marks a line break in code mode)
 * typed  – what was typed for each token
 * idx    – index of the word currently being typed
 */
(() => {
  'use strict';
  const TF = window.TF;
  const NL = '\n';

  /** Characters of correctly typed committed words, plus their spaces, plus a correct prefix of the current word. */
  function committedCorrect(words, typed, idx) {
    let c = 0;
    for (let i = 0; i < idx; i++) if (words[i] !== NL && typed[i] === words[i]) c += words[i].length + 1;
    return c;
  }

  function currentCorrect(words, typed, idx) {
    const cur = typed[idx] || '', w = words[idx] || '';
    return cur && w.startsWith(cur) ? cur.length : 0;
  }

  function correctChars(words, typed, idx) {
    return committedCorrect(words, typed, idx) + currentCorrect(words, typed, idx);
  }

  /** Per-character breakdown used on the results screen. */
  function charCounts(words, typed, idx) {
    let correct = 0, incorrect = 0, extra = 0, missed = 0, typedChars = 0;
    const last = Math.min(idx, words.length - 1);
    for (let i = 0; i <= last; i++) {
      const w = words[i];
      if (w === NL) continue;
      const t = typed[i] || '';
      typedChars += t.length + (i < idx ? 1 : 0);
      for (let j = 0; j < Math.max(w.length, t.length); j++) {
        if (j < w.length) {
          if (j < t.length) t[j] === w[j] ? correct++ : incorrect++;
          else if (i < idx) missed++;
        } else extra++;
      }
    }
    return { correct, incorrect, extra, missed, typedChars };
  }

  const perMinute = (chars, seconds) => seconds > 0 ? chars / (seconds / 60) : 0;
  const wpm = (chars, seconds) => Math.round(perMinute(chars, seconds) / 5);
  const cpm = (chars, seconds) => Math.round(perMinute(chars, seconds));
  const accuracy = (ok, total) => total ? Math.round(ok / total * 1000) / 10 : 0;

  /** 100 for a perfectly even per-second speed, falling toward 0 as it varies. */
  function consistency(raws) {
    if (raws.length < 2) return 100;
    const m = raws.reduce((s, x) => s + x, 0) / raws.length;
    if (!m) return 0;
    const sd = Math.sqrt(raws.reduce((s, r) => s + (r - m) ** 2, 0) / raws.length);
    const cv = sd / m;
    return Math.min(100, Math.max(0, 100 * (1 - Math.tanh(cv + cv ** 3 / 3 + cv ** 5 / 5))));
  }

  TF.scoring = { NL, committedCorrect, currentCorrect, correctChars, charCounts, wpm, cpm, accuracy, consistency };
})();
