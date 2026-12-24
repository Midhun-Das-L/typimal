// Checks every theme's colours against WCAG contrast ratios.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '../../css/styles.css'), 'utf8');

function themes() {
  const out = {};
  const re = /\[data-theme="([a-z]+)"\]\s*\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(css))) {
    const vars = {};
    for (const [, k, v] of m[2].matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)) vars[k] = v;
    out[m[1]] = vars;
  }
  return out;
}

function luminance(hex) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// [foreground, background, minimum ratio, why]
const RULES = [
  ['text', 'bg', 7, 'body text (WCAG AAA)'],
  ['text', 'surface', 7, 'body text on cards'],
  ['muted', 'bg', 4.5, 'secondary text (WCAG AA)'],
  ['muted', 'surface', 4.5, 'secondary text on cards'],
  ['accent', 'bg', 3, 'accent UI and large text (WCAG AA, non-text)'],
  ['error', 'bg', 3, 'error highlights'],
  ['muted', 'surface-2', 4.5, 'inactive tabs and chips (WCAG AA)'],
  ['sub', 'bg', 4.5, 'small labels and captions (WCAG AA)'],
  ['sub', 'surface', 4.5, 'small labels on cards (WCAG AA)'],
  ['faint', 'bg', 1.9, 'untyped words: intentionally dim, raised by the high-contrast setting']
];

const all = themes();

test('all six themes are found', () => {
  assert.deepEqual(Object.keys(all).sort(), ['aurora', 'dune', 'ink', 'lagoon', 'paper', 'sakura']);
});

for (const [name, vars] of Object.entries(all)) {
  test(`theme "${name}" meets contrast targets`, () => {
    for (const [fg, bg, min, why] of RULES) {
      const r = ratio(vars[fg], vars[bg]);
      assert.ok(r >= min, `${name}: --${fg} on --${bg} is ${r.toFixed(2)}:1, needs ${min}:1 for ${why}`);
    }
  });
}
