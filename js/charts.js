/* Small SVG charts: an interactive line chart and a practice calendar. */
(() => {
  'use strict';
  const TF = window.TF;
  const { esc, clamp } = TF;

  function niceMax(v) {
    const unit = v > 200 ? 25 : v > 80 ? 10 : v > 20 ? 5 : 2.5;
    return Math.max(10, Math.ceil(v / (unit * 4)) * unit * 4);
  }

  /**
   * cfg: { xs, lines: [{ values, area? }], errors?, xFmt?(x,i), tip?(i), height?, target? }
   */
  TF.lineChart = (box, cfg) => {
    box._cfg = cfg;
    const pad = parseFloat(getComputedStyle(box).paddingLeft) * 2 || 0;
    const W = Math.max(260, box.clientWidth - pad);
    const H = cfg.height || 210;
    const P = { l: 34, r: 10, t: 12, b: 24 };
    const n = cfg.xs.length;
    if (!n) {
      box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}"><text class="empty-msg" x="${W / 2}" y="${H / 2}" text-anchor="middle">Not enough data yet</text></svg>`;
      return;
    }
    const maxY = niceMax(Math.max(...cfg.lines.flatMap(l => l.values), cfg.target || 0, 0));
    const iw = W - P.l - P.r, ih = H - P.t - P.b;
    const x = i => P.l + (n === 1 ? iw / 2 : i * iw / (n - 1));
    const y = v => P.t + ih * (1 - v / maxY);

    let grid = '', axis = '';
    for (let k = 0; k <= 4; k++) {
      const v = maxY * k / 4, yy = y(v);
      grid += `<line x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}"/>`;
      axis += `<text x="${P.l - 8}" y="${yy + 4}" text-anchor="end">${Math.round(v)}</text>`;
    }
    const ticks = Math.min(n, 7), used = new Set();
    for (let k = 0; k < ticks; k++) {
      const i = ticks === 1 ? 0 : Math.round(k * (n - 1) / (ticks - 1));
      if (used.has(i)) continue;
      used.add(i);
      axis += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(cfg.xFmt ? cfg.xFmt(cfg.xs[i], i) : cfg.xs[i])}</text>`;
    }

    let paths = '';
    if (cfg.target) paths += `<line class="target" x1="${P.l}" x2="${W - P.r}" y1="${y(cfg.target)}" y2="${y(cfg.target)}"/><text class="target-label" x="${W - P.r}" y="${y(cfg.target) - 5}" text-anchor="end">target ${cfg.target}</text>`;
    cfg.lines.forEach((ln, li) => {
      const pts = ln.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
      if (ln.area && n > 1) paths += `<path class="area" d="M${x(0)},${y(0)} L${pts.join(' L')} L${x(n - 1)},${y(0)} Z"/>`;
      paths += n > 1
        ? `<polyline class="line line-${li}" points="${pts.join(' ')}"/>`
        : `<circle cx="${x(0)}" cy="${y(ln.values[0])}" r="4" class="pt"/>`;
    });
    let errs = '';
    (cfg.errors || []).forEach((e, i) => {
      if (e > 0) errs += `<circle class="err" cx="${x(i)}" cy="${y(cfg.lines[0].values[i])}" r="${clamp(2.5 + e * 0.6, 3, 6)}"/>`;
    });

    const gid = 'g' + Math.random().toString(36).slice(2, 8);
    box.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" height="${H}">
        <defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="var(--accent)" stop-opacity=".22"/>
          <stop offset="1" stop-color="var(--accent)" stop-opacity="0"/>
        </linearGradient></defs>
        <g class="grid">${grid}</g><g class="axis">${axis}</g>
        ${paths.replace('class="area"', `class="area" fill="url(#${gid})"`)}${errs}
        <line class="guide" x1="0" x2="0" y1="${P.t}" y2="${H - P.b}"/>
        <circle class="hover-dot" r="4.5" cx="0" cy="0"/>
      </svg>
      <div class="tip"></div>`;
    if (!cfg.tip) return;
    const svg = box.querySelector('svg'), tip = box.querySelector('.tip');
    const guide = box.querySelector('.guide'), dot = box.querySelector('.hover-dot');
    svg.addEventListener('pointermove', ev => {
      const rect = svg.getBoundingClientRect();
      const px = (ev.clientX - rect.left) * (W / rect.width);
      const i = clamp(n === 1 ? 0 : Math.round((px - P.l) / iw * (n - 1)), 0, n - 1);
      guide.setAttribute('x1', x(i)); guide.setAttribute('x2', x(i));
      dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(cfg.lines[0].values[i]));
      tip.innerHTML = cfg.tip(i);
      const left = x(i) / W * rect.width + (rect.left - box.getBoundingClientRect().left);
      const tw = tip.offsetWidth;
      tip.style.left = (left + 14 + tw > box.clientWidth ? Math.max(0, left - tw - 14) : left + 14) + 'px';
      box.classList.add('hovering');
    });
    svg.addEventListener('pointerleave', () => box.classList.remove('hovering'));
  };

  TF.redrawCharts = () => TF.$$('.chart').forEach(b => { if (b._cfg && b.offsetParent) TF.lineChart(b, b._cfg); });

  /** GitHub-style calendar of practice minutes for the last `weeks` weeks. */
  TF.calendar = (box, days, goalMin = 10, weeks = 20) => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    start.setDate(start.getDate() - (weeks * 7 - 1) - today.getDay());
    const cell = 13, gap = 3;
    let rects = '', months = '', lastMonth = -1;
    const d = new Date(start);
    for (let w = 0; w <= weeks; w++) {
      for (let dow = 0; dow < 7; dow++) {
        if (d > today) break;
        const sec = days[TF.dayKey(d)] || 0;
        const lvl = sec <= 0 ? 0 : sec < goalMin * 15 ? 1 : sec < goalMin * 30 ? 2 : sec < goalMin * 60 ? 3 : 4;
        const label = `${d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}: ${sec ? TF.fmtDuration(sec) : 'no practice'}`;
        rects += `<rect class="cal l${lvl}" x="${w * (cell + gap) + 26}" y="${dow * (cell + gap) + 16}" width="${cell}" height="${cell}" rx="3"><title>${esc(label)}</title></rect>`;
        if (dow === 0 && d.getMonth() !== lastMonth) {
          lastMonth = d.getMonth();
          months += `<text x="${w * (cell + gap) + 26}" y="10">${d.toLocaleDateString(undefined, { month: 'short' })}</text>`;
        }
        d.setDate(d.getDate() + 1);
      }
    }
    const W = (weeks + 1) * (cell + gap) + 26, H = 7 * (cell + gap) + 16;
    const dl = ['', 'Mon', '', 'Wed', '', 'Fri', ''].map((t, i) => t ? `<text x="0" y="${i * (cell + gap) + 26}">${t}</text>` : '').join('');
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="calendar">${months}${dl}${rects}</svg>`;
  };
})();
