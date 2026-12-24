const { test, expect, typeWords } = require('./fixtures');

test.describe('one-minute test', () => {
  test('shows three lines of text so the next line is always visible', async ({ page }) => {
    await page.goto('/#sprint');
    const lines = await page.evaluate(() => {
      const box = document.querySelector('#sprintEngine .words');
      const first = box.querySelector('.word');
      const cs = getComputedStyle(first);
      const lineH = first.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
      const visibleTops = new Set([...box.querySelectorAll('.word')]
        .filter(w => w.offsetTop + w.offsetHeight <= box.clientHeight + 1).map(w => w.offsetTop));
      return { ratio: box.clientHeight / lineH, visibleLines: visibleTops.size };
    });
    expect(Math.round(lines.ratio)).toBe(3);
    expect(lines.visibleLines).toBe(3);
  });

  test('a full minute ends in a creature result that can be raced on the same words', async ({ page, context }) => {
    await page.clock.install();
    await page.goto('/#sprint');
    const words = await page.evaluate(() => window.Typimal.sprint.test.words.slice(0, 40));

    await typeWords(page, 'sprint', 25, { delay: 5, mistakeEvery: 7 });
    await expect(page.locator('#sprintCard')).toHaveClass(/running/);
    await page.clock.runFor(61_000);

    const result = page.locator('#sprintResult');
    await expect(result).toBeVisible();
    await expect(page.locator('#srTitle')).toHaveText(/^an? (Precise |Wild |Chaotic )?(Sloth|Tortoise|Penguin|T-Rex|Octopus|Hummingbird|Cheetah|Falcon|Dragon)$/);
    expect(Number(await page.locator('#srWpm').textContent())).toBeGreaterThan(0);
    await expect(page.locator('#srStatus')).toContainText('You type like');

    // typing after the timer ends must not restart the test
    await page.keyboard.type('late keys ');
    await expect(result).toBeVisible();

    // the challenge link reproduces the exact same words for a friend
    const share = await page.locator('#srX').getAttribute('href');
    const link = new URL(share).searchParams.get('url');
    const friend = await context.newPage();
    await friend.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await friend.goto(link.replace(/^https?:\/\/[^/]+\/[^#]*/, '/'));
    await expect(friend.locator('#sprintBanner')).toBeVisible();
    expect(await friend.evaluate(() => window.Typimal.sprint.test.words.slice(0, 40))).toEqual(words);
    await expect(friend.locator('#sprintEngine .caret.pace')).toBeVisible();
  });
});
