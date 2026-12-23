/* Keystroke sounds, synthesised with Web Audio so there are no files to load. */
(() => {
  'use strict';
  const TF = window.TF;
  let ctx = null, noise = null;

  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      noise = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  const PROFILES = {
    soft: { freq: 1800, q: 0.8, gain: 0.35, tone: 0 },
    click: { freq: 3800, q: 1.4, gain: 0.5, tone: 0 },
    typewriter: { freq: 1200, q: 2.5, gain: 0.6, tone: 190 }
  };

  TF.sound = {
    key(style = 'soft', volume = 0.5) {
      const a = audio();
      if (!a || volume <= 0) return;
      const p = PROFILES[style] || PROFILES.soft;
      const t = a.currentTime;
      const src = a.createBufferSource();
      src.buffer = noise;
      src.playbackRate.value = 0.9 + Math.random() * 0.25;
      const f = a.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = p.freq * (0.92 + Math.random() * 0.16); f.Q.value = p.q;
      const g = a.createGain();
      g.gain.value = p.gain * volume;
      src.connect(f).connect(g).connect(a.destination);
      src.start(t);
      if (p.tone) {
        const o = a.createOscillator(), og = a.createGain();
        o.frequency.value = p.tone; o.type = 'triangle';
        og.gain.setValueAtTime(0.12 * volume, t);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        o.connect(og).connect(a.destination);
        o.start(t); o.stop(t + 0.06);
      }
    },
    error(volume = 0.5) {
      const a = audio();
      if (!a || volume <= 0) return;
      const t = a.currentTime;
      const o = a.createOscillator(), g = a.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(220, t);
      o.frequency.exponentialRampToValueAtTime(130, t + 0.09);
      g.gain.setValueAtTime(0.18 * volume, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      o.connect(g).connect(a.destination);
      o.start(t); o.stop(t + 0.12);
    }
  };
})();
