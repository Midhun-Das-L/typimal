// Shared test setup: blocks web fonts (tests stay offline and fast) and adds typing helpers.
const base = require('@playwright/test');

const test = base.test.extend({
  page: async ({ page }, use) => {
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    // tests never reach the real Supabase project; cloud tests add their own mock on top
    await page.route(/supabase\.co/, r => r.abort());
    await use(page);
  }
});

/** Seed localStorage before the app loads. */
async function seed(page, data) {
  await page.addInitScript(d => {
    if (sessionStorage.getItem('seeded')) return;   // only on the first load
    sessionStorage.setItem('seeded', '1');
    for (const [k, v] of Object.entries(d)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  }, data);
}

/** Type the next `count` words of an engine ('sprint', 'learn' or 'test'), pressing Enter at code line ends. */
async function typeWords(page, engine, count = Infinity, { delay = 15, mistakeEvery = 0 } = {}) {
  const words = await page.evaluate(e => window.Typimal[e].test.words, engine);
  let typed = 0;
  for (let i = 0; i < words.length && typed < count; i++) {
    const w = words[i];
    if (w === '\n') continue;
    if (await page.evaluate(e => window.Typimal[e].test.done, engine)) break;
    if (mistakeEvery && typed % mistakeEvery === mistakeEvery - 1 && w.length > 2) {
      await page.keyboard.type(w.slice(0, 1) + '#', { delay });
      await page.keyboard.press('Backspace');
      await page.keyboard.type(w.slice(1), { delay });
    } else {
      await page.keyboard.type(w, { delay });
    }
    const next = words[i + 1];
    if (next === '\n') await page.keyboard.press('Enter');
    else if (next !== undefined) await page.keyboard.type(' ', { delay });
    typed++;
  }
  return typed;
}

module.exports = { test, expect: base.expect, seed, typeWords };
