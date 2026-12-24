const fs = require('node:fs');
const { test, expect, seed } = require('./fixtures');

test('damaged saved data is recovered without breaking the app', async ({ page }) => {
  await seed(page, { 'tf-schema': '3', 'tf-history': '{"broken": ', 'tf-meta': { xp: 250, days: {}, ach: {} } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/#progress');
  await expect(page.locator('.toast', { hasText: 'damaged' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('tf-corrupt-tf-history'))).toBe('{"broken": ');
  await expect(page.locator('#statCards')).toContainText('level');
  expect(errors).toEqual([]);
});

test('export, then import into a fresh browser, with a backup to restore', async ({ page, browser }, testInfo) => {
  await seed(page, {
    'tf-schema': '3',
    'tf-history': [{ date: Date.now(), label: 'time 30', kind: 'test', wpm: 66, raw: 70, acc: 97, consistency: 80, time: 30 }],
    'tf-meta': { xp: 420, goal: 10, days: {}, ach: {}, creatures: {} }
  });
  await page.goto('/#progress');
  await page.click('#settingsBtn');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export progress' }).click()]);
  const file = testInfo.outputPath('export.json');
  await download.saveAs(file);
  const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(exported.app).toBe('typimal');
  expect(exported.hist[0].wpm).toBe(66);

  const other = await (await browser.newContext()).newPage();
  await other.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await other.goto('/#progress');

  // an invalid file is rejected with a clear message and changes nothing
  const bad = testInfo.outputPath('bad.json');
  fs.writeFileSync(bad, JSON.stringify({ app: 'someone-else' }));
  await other.setInputFiles('#importFile', bad);
  await expect(other.locator('.toast', { hasText: 'not a Typimal export' })).toBeVisible();

  await other.setInputFiles('#importFile', file);
  await expect(other.locator('.toast', { hasText: 'Progress imported' })).toBeVisible();
  expect(await other.evaluate(() => window.Typimal.profile.meta().xp)).toBe(420);

  // the import made a backup of what was there before, offered in settings
  await other.click('#settingsBtn');
  await expect(other.getByRole('button', { name: 'Restore' })).toBeVisible();
});
