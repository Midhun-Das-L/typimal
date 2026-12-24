/* Typimal — shared helpers. Everything hangs off window.TF. */
(() => {
  'use strict';
  const TF = window.TF = window.TF || {};
  TF.VERSION = '2.3.0';

  TF.$ = (s, r = document) => r.querySelector(s);
  TF.$$ = (s, r = document) => [...r.querySelectorAll(s)];

  TF.store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  TF.esc = s => String(s).replace(/[&<>"']/g, c => ESC[c]);

  // Seeded random numbers, so a test can be replayed exactly from a challenge link.
  TF.mulberry32 = seed => () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  TF.rng = Math.random;
  TF.newSeed = () => (Math.random() * 2 ** 31) | 0;
  TF.useSeed = seed => { TF.rng = TF.mulberry32(seed); return seed; };
  TF.pick = (a, r = TF.rng) => a[Math.floor(r() * a.length)];
  TF.weightedPick = (entries, r = TF.rng) => {
    let total = 0;
    for (const e of entries) total += e[1];
    let x = r() * total;
    for (const e of entries) { x -= e[1]; if (x <= 0) return e[0]; }
    return entries[entries.length - 1][0];
  };

  TF.clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  TF.mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
  TF.round = Math.round;
  TF.msToWpm = ms => ms > 0 ? 12000 / ms : 0;   // one character = 1/5 word
  TF.wpmToMs = wpm => 12000 / wpm;

  TF.dayKey = (d = new Date()) => {
    const x = new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  };
  TF.fmtDuration = sec => {
    sec = Math.round(sec);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h) return `${h}h ${m}m`;
    if (m) return `${m}m ${s}s`;
    return `${s}s`;
  };
  TF.fmtDate = (ts, withTime) => new Date(ts).toLocaleString(undefined, withTime
    ? { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { month: 'short', day: 'numeric' });

  // URL-safe base64 for JSON (handles any unicode)
  TF.encode = obj => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  TF.decode = str => {
    try {
      const b = str.replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4)))));
    } catch (e) { return null; }
  };

  // tiny event bus
  const handlers = {};
  TF.on = (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); };
  TF.emit = (ev, data) => (handlers[ev] || []).forEach(fn => fn(data));

  // toasts stack in the corner
  TF.toast = (msg, opts = {}) => {
    let host = TF.$('#toasts');
    if (!host) return;
    const t = document.createElement('div');
    t.className = 'toast' + (opts.kind ? ' ' + opts.kind : '');
    t.innerHTML = (opts.icon ? `<span class="toast-icon">${opts.icon}</span>` : '') + `<span>${opts.html ? msg : TF.esc(msg)}</span>`;
    host.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, opts.ms || 2600);
  };

  TF.reducedMotion = () => document.documentElement.classList.contains('reduce-motion') ||
    !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // polite screen-reader announcements
  TF.announce = msg => {
    const n = TF.$('#srStatus');
    if (!n) return;
    n.textContent = '';
    setTimeout(() => { n.textContent = msg; }, 50);
  };

  // celebratory burst for unlocks and personal bests
  TF.confetti = (x = innerWidth / 2, y = innerHeight / 3) => {
    if (TF.reducedMotion()) return;
    const c = document.createElement('canvas');
    c.className = 'confetti';
    const dpr = Math.min(2, devicePixelRatio || 1);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    document.body.appendChild(c);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const css = getComputedStyle(document.documentElement);
    const colors = ['--accent', '--good', '--warn', '--error', '--text'].map(v => css.getPropertyValue(v).trim() || '#888');
    const parts = Array.from({ length: 90 }, () => ({
      x, y, vx: (Math.random() - 0.5) * 11, vy: -Math.random() * 11 - 3,
      r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      w: 5 + Math.random() * 5, h: 3 + Math.random() * 4, c: colors[Math.floor(Math.random() * colors.length)]
    }));
    const t0 = performance.now();
    (function frame(now) {
      const dt = now - t0;
      g.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of parts) {
        p.vy += 0.32; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r);
        g.globalAlpha = Math.max(0, 1 - dt / 1800);
        g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        g.restore();
      }
      if (dt < 1800) requestAnimationFrame(frame); else c.remove();
    })(t0);
  };
})();
