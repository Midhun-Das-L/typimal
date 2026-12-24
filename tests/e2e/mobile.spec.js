const { test, expect } = require('./fixtures');

for (const view of ['sprint', 'learn', 'test', 'leaderboard', 'progress', 'about']) {
  test(`${view} fits a phone screen without sideways scrolling`, async ({ page }) => {
    await page.goto(`/#${view}`);
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test('the one-minute test shows three lines on a phone and focuses the typing area on tap', async ({ page }) => {
  await page.goto('/#sprint');
  await page.locator('#sprintEngine .words-wrap').tap();
  await expect(page.locator('#sprintEngine .ghost-input')).toBeFocused();
  const ratio = await page.evaluate(() => {
    const box = document.querySelector('#sprintEngine .words');
    const w = box.querySelector('.word'); const cs = getComputedStyle(w);
    return box.clientHeight / (w.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom));
  });
  expect(Math.round(ratio)).toBe(3);
});
