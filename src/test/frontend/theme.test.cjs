const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestPage, closeTestPage } = require('./browser-fixture.cjs');
const fs = require('node:fs/promises');
const path = require('node:path');
const staticDir = path.resolve(__dirname, '../../main/resources/static');

async function fixture(width, savedTheme) {
  const { context, page } = await createTestPage({ viewport: { width, height: 1000 },
    storageState: { cookies: [], origins: [{ origin: 'http://jobtracker.test', localStorage: savedTheme ? [{ name: 'theme', value: savedTheme }] : [] }] } });
  let signedIn = false;
  const requests = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('http://jobtracker.test/**', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname.startsWith('/api/')) {
      requests.push({ path: url.pathname, method: req.method(), body: req.postData() ? req.postDataJSON() : null });
      if (url.pathname === '/api/auth/me') return route.fulfill({ status: signedIn ? 200 : 401, json: signedIn ? { email: 'test@example.test' } : {} });
      if (url.pathname === '/api/auth/login') { signedIn = true; return route.fulfill({ json: { email: 'test@example.test' } }); }
      if (url.pathname === '/api/auth/logout') { signedIn = false; return route.fulfill({ status: 204 }); }
      if (url.pathname === '/api/apps') return route.fulfill({ json: [] });
      if (['register', 'forgot-password', 'resend-verification', 'reset-password'].some(s => url.pathname === '/api/auth/' + s)) return route.fulfill({ json: {} });
      throw new Error('Unexpected API request: ' + url.pathname);
    }
    const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    return route.fulfill({ body: await fs.readFile(path.join(staticDir, name)), contentType: name.endsWith('.js') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : 'text/html' });
  });
  return { context, page, requests, errors };
}

async function ready(page) {
  await page.locator('#t_emptyLogin').waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.querySelector('#sentCount')?.textContent.startsWith('0 '));
}
async function themeOf(page) { return page.locator('html').getAttribute('data-theme'); }
async function authSubmit(page) { await page.locator('#authForm button[type="submit"]').click(); }
async function credentials(page) {
  await page.locator('#authEmail').fill('test@example.test');
  await page.locator('#authPassword').fill('TestPassword123');
}

for (const theme of ['dark', 'light']) {
  for (const width of [375, 768, 1440]) {
    test(`theme persistence, auth dialogs, keyboard and contrast in ${theme} at ${width}px`, async () => {
      const { context, page, requests, errors } = await fixture(width, theme === 'light' ? 'light' : undefined);
      try {
        await page.goto('http://jobtracker.test/'); await ready(page);
        assert.equal(await themeOf(page), theme);
        assert.equal(await page.locator('#themeBtn').getAttribute('aria-label'), theme === 'dark' ? 'Bytt til lys modus' : 'Bytt til mørk modus');
        assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), theme === 'dark' ? 'rgb(15, 23, 42)' : 'rgb(241, 245, 249)');
        assert.equal(await page.locator('.card').first().evaluate(el => getComputedStyle(el).backgroundColor), theme === 'dark' ? 'rgb(30, 41, 59)' : 'rgb(255, 255, 255)');
        // Native keyboard activation, visible focus, and persistence across reloads.
        await page.locator('#themeBtn').focus();
        assert.equal(await page.locator('#themeBtn').evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
        await page.keyboard.press('Enter');
        assert.equal(await themeOf(page), theme === 'dark' ? 'light' : 'dark');
        await page.reload(); await ready(page);
        assert.equal(await themeOf(page), theme === 'dark' ? 'light' : 'dark');
        await page.locator('#themeBtn').click();
        assert.equal(await themeOf(page), theme);
        await page.locator('#langEn').click();
        assert.equal(await page.locator('html').getAttribute('lang'), 'en');
        assert.equal(await page.locator('#themeBtn').getAttribute('aria-label'), theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
        assert.equal(await page.locator('#copyrightYear').textContent(), String(new Date().getFullYear()));

        await page.locator('#loginBtn').click();
        await page.waitForFunction(() => document.activeElement.id === 'authEmail');
        assert.equal(await page.locator('.modalCard').evaluate(el => getComputedStyle(el).backgroundColor), theme === 'dark' ? 'rgb(30, 41, 59)' : 'rgb(255, 255, 255)');
        await page.locator('#closeAuth').focus();
        await page.keyboard.press('Shift+Tab');
        assert.equal(await page.locator('#authModal').evaluate(el => el.contains(document.activeElement)), true);
        await page.keyboard.press('Tab');
        assert.equal(await page.locator('#closeAuth').evaluate(el => el === document.activeElement), true);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#loginBtn').evaluate(el => el === document.activeElement), true);
        await page.locator('#loginBtn').click();
        // Register, recover, resend and login use the existing endpoints and payloads.
        await page.locator('#toggleAuthMode').click();
        await credentials(page);
        assert.equal(await page.locator('#authPassword').inputValue(), 'TestPassword123');
        assert.equal(await page.locator('#authForm').evaluate(el => el.checkValidity()), true);
        const registered = page.waitForResponse(response => response.url().endsWith('/api/auth/register') && response.request().method() === 'POST');
        await authSubmit(page);
        assert.equal((await registered).status(), 200);
        await page.waitForFunction(() => document.querySelector('#authMsg')?.classList.contains('ok'));
        assert.ok(requests.some(r => r.path === '/api/auth/register' && r.body.email === 'test@example.test' && r.method === 'POST'));
        await page.locator('[data-action="forgot"]').click();
        await page.locator('#fpEmail').fill('test@example.test'); await authSubmit(page);
        await page.waitForSelector('#authEmail');
        await page.locator('[data-action="resend"]').click();
        await page.locator('#rvEmail').fill('test@example.test'); await authSubmit(page);
        await page.waitForSelector('#authEmail');
        if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `dialog-${theme}-${width}.png`), fullPage: true });
        await credentials(page); await authSubmit(page);
        await page.waitForFunction(() => document.querySelector('#authModal').classList.contains('hidden'));
        assert.equal(await themeOf(page), theme);
        await page.reload(); await ready(page);
        await page.waitForSelector('#logoutBtn:visible');
        assert.equal(await themeOf(page), theme);
        await page.locator('#logoutBtn').click();
        await page.waitForSelector('#loginBtn:visible');
        assert.equal(await themeOf(page), theme);
        await page.reload(); await ready(page);
        assert.equal(await themeOf(page), theme);
        assert.ok(requests.some(r => r.path === '/api/auth/forgot-password'));
        assert.ok(requests.some(r => r.path === '/api/auth/resend-verification'));
        assert.ok(requests.some(r => r.path === '/api/auth/login'));
        assert.ok(requests.some(r => r.path === '/api/auth/logout'));
        // Reset dialog also keeps the theme and submits the original token contract.
        await page.goto('http://jobtracker.test/?token=local-test-reset-token');
        await page.waitForSelector('#rpNew');
        await page.locator('#rpNew').fill('TestPassword123');
        await page.locator('#rpConfirm').fill('TestPassword123'); await authSubmit(page);
        await page.waitForSelector('#authEmail');
        assert.equal(await themeOf(page), theme);
        assert.ok(requests.some(r => r.path === '/api/auth/reset-password' && r.body.token === 'local-test-reset-token'));
        await page.keyboard.press('Escape');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        assert.deepEqual(errors, []);
      } finally { await closeTestPage(context); }
    });
  }
}

test('saved theme is applied before stylesheet loads and falls back safely', async () => {
  const { context, page } = await fixture(768, 'light');
  let releaseCSS;
  try {
    const heldCSS = new Promise(resolve => { releaseCSS = resolve; });
    await page.route('**/styles.css', async route => {
      await heldCSS;
      await route.fulfill({ body: await fs.readFile(path.join(staticDir, 'styles.css')), contentType: 'text/css' });
    });
    const navigation = page.goto('http://jobtracker.test/');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
    assert.equal(await themeOf(page), 'light');
    releaseCSS(); await navigation; await ready(page);
    await page.evaluate(() => localStorage.setItem('theme', 'unknown-theme'));
    await page.reload(); await ready(page);
    assert.equal(await themeOf(page), 'dark');
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } }); });
    await page.reload(); await ready(page);
    await page.locator('#themeBtn').click();
    assert.equal(await themeOf(page), 'light');
  } finally {
    releaseCSS?.();
    await closeTestPage(context);
  }
});


test('copyright follows the current year automatically', async () => {
  const { context, page } = await fixture(768);
  try {
    await page.clock.setFixedTime(new Date('2031-06-15T12:00:00Z'));
    await page.goto('http://jobtracker.test/'); await ready(page);
    assert.equal(await page.locator('#t_footerCredit').textContent(), '© 2031 Anday S. Berhe');
    await page.locator('#langEn').click();
    assert.equal(await page.locator('#t_footerCredit').textContent(), '© 2031 Anday S. Berhe');
  } finally { await closeTestPage(context); }
});

test('dialog autofocus never steals focus after a view change', async () => {
  const { context, page } = await fixture(375);
  try {
    await page.goto('http://jobtracker.test/'); await ready(page);
    await page.clock.install({ time: new Date('2030-01-01T12:00:00Z') });
    await page.clock.pauseAt(new Date('2030-01-01T12:00:01Z'));
    // Keep the interactions in one event-loop turn to reproduce a delayed UI callback.
    await page.evaluate(() => {
      document.querySelector('#loginBtn').click();
      document.querySelector('#toggleAuthMode').click();
      document.querySelector('#authPassword').focus();
    });
    await page.clock.runFor(100);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'authPassword');
  } finally { await closeTestPage(context); }
});
