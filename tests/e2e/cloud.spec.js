// Accounts, sync and the leaderboard, against a simulated Supabase project.
const { test, expect, seed, typeWords } = require('./fixtures');

const USER = { id: '11111111-1111-1111-1111-111111111111', email: 'ada@example.com', user_metadata: { full_name: 'Ada Lovelace', avatar_url: '' } };
const ROWS = [
  { rank: 1, username: 'lightning', display_name: null, avatar_url: null, wpm: 131, accuracy: 99.1, creature: 'dragon', achieved_at: new Date().toISOString(), is_me: false },
  { rank: 2, username: 'ada', display_name: 'Ada', avatar_url: null, wpm: 88, accuracy: 98, creature: 'cheetah', achieved_at: new Date().toISOString(), is_me: true },
  { rank: 3, username: 'slowpoke', display_name: null, avatar_url: null, wpm: 18, accuracy: 92, creature: 'sloth', achieved_at: new Date().toISOString(), is_me: false }
];
const REMOTE = {
  app: 'typimal', schema: 3,
  hist: [{ date: 1700000000000, label: 'time 30', kind: 'test', wpm: 77, raw: 80, acc: 97, consistency: 81, time: 30 }],
  meta: { xp: 900, goal: 10, ach: { first: 1 }, days: {}, creatures: { cheetah: 1 } }
};

/** Pretend to be Supabase. Returns the requests it saw. */
async function mockSupabase(page, { session = false } = {}) {
  const seen = [];
  await page.route(/supabase\.co/, async route => {
    const req = route.request();
    const url = new URL(req.url());
    const body = req.postData() ? JSON.parse(req.postData()) : null;
    seen.push({ method: req.method(), path: url.pathname, search: url.search, body, auth: req.headers()['authorization'] || '' });
    const json = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    const p = url.pathname;
    if (p === '/auth/v1/authorize') {
      const back = new URL(url.searchParams.get('redirect_to'));
      back.searchParams.set('code', 'test-code');
      return route.fulfill({ status: 302, headers: { location: back.toString() } });
    }
    if (p === '/auth/v1/token') return json({ access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3600, user: USER });
    if (p === '/auth/v1/logout') return route.fulfill({ status: 204 });
    if (p === '/rest/v1/profiles' && req.method() === 'GET') return json([{ username: 'ada', display_name: 'Ada', avatar_url: null, is_public: true }]);
    if (p === '/rest/v1/profiles' && req.method() === 'PATCH') return json([{ username: body.username || 'ada', display_name: 'Ada', avatar_url: null, is_public: body.is_public ?? true }]);
    if (p === '/rest/v1/progress' && req.method() === 'GET') return json([{ data: REMOTE, updated_at: new Date().toISOString() }]);
    if (p === '/rest/v1/progress' && req.method() === 'POST') return route.fulfill({ status: 201, body: '' });
    if (p === '/rest/v1/rpc/get_leaderboard') return json(ROWS);
    if (p === '/rest/v1/rpc/my_rank') return json([{ rank: 2, wpm: 88, total: 3 }]);
    if (p === '/rest/v1/rpc/submit_sprint') return json(42);
    return json({ message: 'unexpected request ' + p }, 404);
  });
  if (session) {
    await seed(page, {
      'tf-schema': '3', 'tf-settings': { introSeen: true },
      'tf-auth': { access_token: 'access-1', refresh_token: 'refresh-1', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: USER.id, email: USER.email, name: 'Ada Lovelace', avatar: '' } }
    });
  }
  return seen;
}

test('the leaderboard shows public scores and invites guests to sign in', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('/#leaderboard');
  await expect(page.locator('.lb-row:not(.skeleton)')).toHaveCount(3);
  await expect(page.locator('.lb-row').first()).toContainText('@lightning');
  await expect(page.locator('.lb-row.top1 .lb-rank')).toHaveText('1');
  await expect(page.locator('#lbMe')).toContainText('Sign in');
  await expect(page.locator('#accountBtn')).toHaveText(/Sign in/);
});

test('Google sign-in completes, then progress from the cloud merges with this device', async ({ page }) => {
  const seen = await mockSupabase(page);
  await seed(page, {
    'tf-schema': '3', 'tf-settings': { introSeen: true },
    'tf-history': [{ date: 1800000000000, label: 'words 25', kind: 'test', wpm: 64, raw: 66, acc: 98, consistency: 80, time: 20 }]
  });
  await page.goto('/#progress');
  await page.click('#accountBtn');

  // back from "Google": the app swaps the one-time code for a session
  await expect(page.locator('#accountBtn')).toHaveClass(/signed-in/);
  await expect(page.locator('#accLabel')).toHaveText('ada');
  expect(page.url()).toMatch(/#progress$/);
  expect(page.url()).not.toContain('code=');
  const authorize = seen.find(r => r.path === '/auth/v1/authorize');
  expect(authorize.search).toContain('provider=google');
  expect(authorize.search).toContain('code_challenge_method=s256');
  const token = seen.find(r => r.path === '/auth/v1/token');
  expect(token.body.auth_code).toBe('test-code');
  expect(token.body.code_verifier).toMatch(/^[A-Za-z0-9_-]{43,}$/);

  // sync: the device and the cloud copy are merged, saved here and pushed back
  await expect.poll(() => seen.filter(r => r.path === '/rest/v1/progress' && r.method === 'POST').length).toBe(1);
  const push = seen.find(r => r.path === '/rest/v1/progress' && r.method === 'POST');
  expect(push.auth).toBe('Bearer access-1');
  expect(push.body.user_id).toBe(USER.id);
  expect(push.body.data.hist.map(h => h.wpm).sort()).toEqual([64, 77]);
  expect(await page.evaluate(() => window.Typimal.profile.history().length)).toBe(2);
  expect(await page.evaluate(() => window.Typimal.profile.meta().xp)).toBe(900);
  await expect(page.locator('#syncDot')).toHaveAttribute('data-state', 'synced');
});

test('a signed-in one-minute score is submitted and ranked', async ({ page }) => {
  const seen = await mockSupabase(page, { session: true });
  await page.clock.install();
  await page.goto('/#sprint');
  await typeWords(page, 'sprint', 20, { delay: 5 });
  await page.clock.runFor(61_000);
  await expect(page.locator('#sprintResult')).toBeVisible();
  await expect(page.locator('#srRank')).toContainText('#2');
  const submit = seen.find(r => r.path === '/rest/v1/rpc/submit_sprint');
  const wpm = Number(await page.locator('#srWpm').textContent());
  expect(submit.body.p_wpm).toBe(wpm);
  expect(Math.abs(submit.body.p_cpm - wpm * 5)).toBeLessThanOrEqual(5);
  expect(submit.body.p_keystrokes).toBeGreaterThanOrEqual(submit.body.p_cpm);
  expect(submit.body.p_creature).toMatch(/^[a-z]+$/);
});

test('guests are offered sign-in on their result instead of a silent failure', async ({ page }) => {
  await mockSupabase(page);
  await page.clock.install();
  await page.goto('/#sprint');
  await typeWords(page, 'sprint', 20, { delay: 5 });
  await page.clock.runFor(61_000);
  await expect(page.locator('#srRank')).toContainText('Sign in with Google');
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('tf-pending-score')).wpm)).toBeGreaterThan(0);
});

test('the account dialog changes the username and signs out', async ({ page }) => {
  const seen = await mockSupabase(page, { session: true });
  await page.goto('/#about');
  await expect(page.locator('#accLabel')).toHaveText('ada');
  await page.click('#accountBtn');
  await expect(page.locator('#accountDialog')).toBeVisible();
  await page.fill('#usernameInput', 'ada_types');
  await page.click('#usernameForm button[type=submit]');
  await expect(page.locator('#accLabel')).toHaveText('ada_types');
  expect(seen.find(r => r.method === 'PATCH').body).toEqual({ username: 'ada_types' });
  await page.click('#signOut');
  await expect(page.locator('#accountBtn')).not.toHaveClass(/signed-in/);
  expect(await page.evaluate(() => localStorage.getItem('tf-auth'))).toBeNull();
});
