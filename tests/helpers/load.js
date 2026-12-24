// Loads the browser scripts into a Node VM with a fake localStorage,
// so the pure logic can be unit tested without a browser.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');

function memoryStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
    key: i => [...m.keys()][i] ?? null,
    clear: () => m.clear(),
    get length() { return m.size; },
    dump: () => Object.fromEntries(m)
  };
}

const DEFAULT_FILES = [
  'data/words.js', 'data/quotes.js', 'data/code.js', 'js/config.js',
  'js/util.js', 'js/storage.js', 'js/layouts.js', 'js/model.js', 'js/profile.js', 'js/scoring.js', 'js/creatures.js', 'js/engine.js', 'js/cloud.js'
];

/** Returns the TF namespace plus the storage used. Pass `storage` to start from saved data. */
function load({ storage = memoryStorage(), files = DEFAULT_FILES } = {}) {
  const ctx = {
    localStorage: storage, console, crypto: globalThis.crypto, TextEncoder, setTimeout, clearTimeout, setInterval, clearInterval, performance,
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    escape, unescape, encodeURIComponent, decodeURIComponent,
    matchMedia: () => ({ matches: false }),
    document: { documentElement: { classList: { contains: () => false } }, querySelector: () => null }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
  return { TF: ctx.TF, storage, ctx };
}

module.exports = { load, memoryStorage };
