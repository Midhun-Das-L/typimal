const { test, expect, seed, typeWords } = require('./fixtures');

test('a word test reaches results, and Tab then Enter starts the next one', async ({ page }) => {
  await page.goto('/#test');
  await page.click('[data-mode="words"]');
  await page.click('[data-words="10"]');
  await typeWords(page, 'test', 10, { delay: 25, mistakeEvery: 4 });
  await expect(page.locator('#results')).toBeVisible();
  expect(Number(await page.locator('#rWpm').textContent())).toBeGreaterThan(0);
  await expect(page.locator('#rType')).toHaveText('words 10');
  await expect(page.locator('#srStatus')).toContainText('Test finished');

  const before = await page.evaluate(() => window.Typimal.test.test.words.join(' '));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('#testStage')).toBeVisible();
  expect(await page.evaluate(() => window.Typimal.test.test.words.join(' '))).not.toBe(before);
});

test('stop-on-error rejects a wrong key', async ({ page }) => {
  await page.goto('/#test');
  await page.click('#settingsBtn');
  await page.getByLabel('Stop on error').check();
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.Typimal.newTest());
  const first = await page.evaluate(() => window.Typimal.test.test.words[0]);
  await page.keyboard.type(first[0] + '#');
  expect(await page.evaluate(() => window.Typimal.test.test.typed[0])).toBe(first[0]);
});

test('backspace on an empty word returns to fix a mistyped previous word', async ({ page }) => {
  await page.goto('/#test');
  const w = await page.evaluate(() => window.Typimal.test.test.words[0]);
  await page.keyboard.type(w.slice(0, -1) + '# ');
  await page.keyboard.press('Backspace');
  expect(await page.evaluate(() => [window.Typimal.test.test.idx, window.Typimal.test.test.typed[0]]))
    .toEqual([0, w.slice(0, -1) + '#']);
});

test('code mode uses Enter for new lines and finishes', async ({ page }) => {
  await page.goto('/#test');
  await page.click('[data-mode="code"]');
  await page.click('[data-lang="sql"]');
  await typeWords(page, 'test', Infinity, { delay: 5 });
  await expect(page.locator('#results')).toBeVisible();
  await expect(page.locator('#rType')).toHaveText('code sql');
  await expect(page.locator('#rAcc')).toHaveText('100%');
});

test('Learn unlocks the next letter once every key is at target speed', async ({ page }) => {
  const fast = Object.fromEntries('enitrl'.split('').map(k => [k, { hit: 80, miss: 1, ms: 150, n: 30 }]));
  await seed(page, { 'tf-schema': '3', 'tf-keys': fast, 'tf-settings': { introSeen: true } });
  await page.goto('/#learn');
  await expect(page.locator('#keyStrip .kt:not(.locked)')).toHaveCount(6);
  // a lesson must last at least 2 seconds to count, so type at a (very fast) human pace
  await typeWords(page, 'learn', Infinity, { delay: 45 });
  await expect(page.locator('.toast', { hasText: 'New key unlocked' })).toBeVisible();
  await expect(page.locator('#keyStrip .kt:not(.locked)')).toHaveCount(7);
  expect(await page.evaluate(() => window.Typimal.profile.learn().count)).toBe(7);
});

test('keystroke handling stays fast during rapid typing', async ({ page }) => {
  await page.goto('/#test');
  await page.evaluate(() => { Object.assign(window.Typimal.settings, { mode: 'time', time: 120 }); window.Typimal.newTest(); });
  await typeWords(page, 'test', 60, { delay: 0 });
  const perf = await page.evaluate(() => window.Typimal.test.test.perf.slice());
  expect(perf.length).toBeGreaterThan(200);
  const sorted = [...perf].sort((a, b) => a - b);
  const mean = perf.reduce((s, x) => s + x, 0) / perf.length;
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  console.log(`keystroke handler: mean ${mean.toFixed(2)} ms, p95 ${p95.toFixed(2)} ms over ${perf.length} inputs`);
  expect(mean).toBeLessThan(6);
  expect(p95).toBeLessThan(16);
});
