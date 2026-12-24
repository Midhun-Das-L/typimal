const AxeBuilder = require('@axe-core/playwright').default;
const { test, expect } = require('./fixtures');

const VIEWS = ['sprint', 'learn', 'test', 'leaderboard', 'progress', 'about'];

for (const view of VIEWS) {
  test(`${view} page has no serious accessibility violations`, async ({ page }) => {
    await page.goto(`/#${view}`);
    await page.waitForTimeout(400); // let entrance animations settle
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      // untyped words are deliberately dim (raise them with Settings → High-contrast text);
      // their contrast is covered by tests/unit/contrast.test.js instead
      .exclude('.words').exclude('.replay-view')
      .analyze();
    const serious = results.violations.filter(v => ['serious', 'critical'].includes(v.impact));
    expect(serious.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
}

test('the command palette works from the keyboard alone', async ({ page }) => {
  await page.goto('/#test');
  await page.keyboard.press('Control+k');
  const input = page.locator('#paletteInput');
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.type('aurora');
  await expect(input).toHaveAttribute('aria-activedescendant', 'pal-0');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'aurora');
});

test('the settings drawer traps focus and returns it on Escape', async ({ page }) => {
  await page.goto('/#about');
  const opener = page.locator('#settingsBtn');
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#settingsClose')).toBeFocused();
  await expect(page.locator('#main')).toHaveAttribute('inert', '');
  for (let i = 0; i < 40; i++) await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement.closest('#settings'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#settings')).not.toHaveClass(/open/);
  await expect(opener).toBeFocused();
});

test('reduce-motion and high-contrast settings apply to the page', async ({ page }) => {
  await page.goto('/#about');
  await page.click('#settingsBtn');
  await page.getByLabel('Reduce motion').check();
  await page.getByLabel('High-contrast text').check();
  await expect(page.locator('html')).toHaveClass(/reduce-motion/);
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
});
