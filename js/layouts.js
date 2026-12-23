/*
 * Keyboard layouts and finger assignments.
 * Fingers follow the physical key position, so they are the same for every layout.
 * To add a layout: add four rows (number row, top, home, bottom) with the same lengths.
 */
(() => {
  'use strict';
  const TF = window.TF;

  TF.LAYOUTS = {
    qwerty: { name: 'QWERTY', rows: ['`1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./'] },
    dvorak: { name: 'Dvorak', rows: ['`1234567890[]', "',.pyfgcrl/=\\", 'aoeuidhtns-', ';qjkxbmwvz'] },
    colemak: { name: 'Colemak', rows: ['`1234567890-=', 'qwfpgjluy;[]\\', "arstdhneio'", 'zxcvbkm,./'] }
  };

  // finger per column, per row (lp = left pinky ... rp = right pinky, th = thumb)
  const FINGER_COLS = [
    ['lp', 'lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp', 'rp'],
    ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp', 'rp', 'rp'],
    ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp'],
    ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp']
  ];
  TF.FINGERS = {
    lp: 'left pinky', lr: 'left ring', lm: 'left middle', li: 'left index',
    ri: 'right index', rm: 'right middle', rr: 'right ring', rp: 'right pinky', th: 'thumb'
  };
  TF.FINGER_ORDER = ['lp', 'lr', 'lm', 'li', 'ri', 'rm', 'rr', 'rp'];

  const SHIFTED = { '~': '`', '!': '1', '@': '2', '#': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', '_': '-', '+': '=', '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/' };
  TF.baseKey = ch => ch === '\n' ? 'enter' : (SHIFTED[ch] || ch.toLowerCase());
  TF.needsShift = ch => !!SHIFTED[ch] || (ch !== ch.toLowerCase());

  TF.fingerMap = layoutId => {
    const L = TF.LAYOUTS[layoutId] || TF.LAYOUTS.qwerty;
    const map = { ' ': 'th' };
    L.rows.forEach((row, ri) => [...row].forEach((k, ci) => { map[k] = FINGER_COLS[ri][ci]; }));
    return map;
  };
  TF.fingerOf = (ch, layoutId) => TF.fingerMap(layoutId)[TF.baseKey(ch)] || null;

  /**
   * Draw a keyboard into `box`. Returns nothing; stores box._keys = { char: element }.
   * opts.fingers colours keys by finger zone.
   */
  TF.renderKeyboard = (box, layoutId = 'qwerty', opts = {}) => {
    const L = TF.LAYOUTS[layoutId] || TF.LAYOUTS.qwerty;
    box._keys = {};
    box._layout = layoutId;
    box.innerHTML = '';
    box.classList.toggle('show-fingers', !!opts.fingers);
    L.rows.forEach((row, ri) => {
      const r = document.createElement('div');
      r.className = `kb-row r${ri}`;
      [...row].forEach((k, ci) => {
        const s = document.createElement('span');
        const f = FINGER_COLS[ri][ci];
        s.className = `key f-${f}` + (ri === 2 && (ci === 3 || ci === 6) ? ' home' : '');
        s.textContent = k;
        s.dataset.f = f;
        box._keys[k] = s;
        r.appendChild(s);
      });
      box.appendChild(r);
    });
    const r = document.createElement('div');
    r.className = 'kb-row r4';
    const sp = document.createElement('span');
    sp.className = 'key space f-th';
    sp.textContent = 'space';
    sp.dataset.f = 'th';
    box._keys[' '] = sp;
    r.appendChild(sp);
    box.appendChild(r);
  };

  /** Light up the key for `ch` (and shift if needed). Returns the finger name or ''. */
  TF.lightKey = (box, ch) => {
    if (!box || !box._keys) return '';
    if (box._lit) box._lit.forEach(k => k.classList.remove('next'));
    box._lit = [];
    if (ch == null) return '';
    const k = box._keys[TF.baseKey(ch)];
    if (!k) return '';
    k.classList.add('next');
    box._lit.push(k);
    return TF.FINGERS[k.dataset.f] || '';
  };
})();
