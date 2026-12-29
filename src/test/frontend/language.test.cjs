const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestPage, closeTestPage } = require('./browser-fixture.cjs');
const fs = require('node:fs/promises');
const path = require('node:path');
const staticDir = path.resolve(__dirname, '../../main/resources/static');

for (const theme of ['dark', 'light']) {
  for (const width of [375, 768, 1440]) {
    test(`language selector, persistence, keyboard and contrast in ${theme} at ${width}px`, async () => {
      const { context, page } = await createTestPage({ viewport: { width, height: 1000 }, storageState: {
          cookies: [], origins: [{ origin: 'http://jobtracker.test', localStorage: [{ name: 'theme', value: theme }] }],
        } });
      try {
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.route('http://jobtracker.test/**', async route => {
          const req = route.request();
          const url = new URL(req.url());
          if (url.pathname.startsWith('/api/')) {
            assert.equal(req.method(), 'GET', 'language switching must not submit API changes');
            return route.fulfill({ status: url.pathname === '/api/auth/me' ? 401 : 200, json: [] });
          }
          const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
          return route.fulfill({ body: await fs.readFile(path.join(staticDir, name)),
            contentType: name.endsWith('.js') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : 'text/html' });
        });
        await page.goto('http://jobtracker.test/');
        await page.locator('#t_emptyLogin').waitFor({ state: 'detached' });
        const no = page.getByRole('button', { name: 'Norsk', exact: true });
        const en = page.getByRole('button', { name: 'English', exact: true });
        assert.equal(await no.getAttribute('aria-pressed'), 'true');
        assert.equal(await en.getAttribute('aria-pressed'), 'false');
        assert.equal(await page.locator('#languageSelector').getAttribute('aria-label'), 'Språk');
        assert.equal(await page.locator('#languageSelector svg[aria-hidden="true"]').count(), 1);
        assert.equal(await page.locator('.languageDivider[aria-hidden="true"]').count(), 1);
        assert.deepEqual(await page.locator('.headerRight > *').evaluateAll(els => els.map(el => el.id)), ['loginBtn', 'whoami', 'logoutBtn', 'languageSelector', 'themeBtn']);
        const contrast = await page.locator('.languageOption').evaluateAll(els => {
          const luminance = color => {
            const c = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => v / 255)
              .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
            return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
          };
          return els.map(el => {
            const style = getComputedStyle(el);
            const bg = el.getAttribute('aria-pressed') === 'true' ? style.backgroundColor : getComputedStyle(el.parentElement).backgroundColor;
            const a = luminance(style.color), b = luminance(bg);
            return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          });
        });
        contrast.forEach(ratio => assert.ok(ratio >= 4.5, `text contrast: ${ratio}`));
        if (process.env.SCREENSHOT_DIR) {
          await page.locator('.header').screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `language-header-${theme}-${width}.png`) });
          await page.locator('#languageSelector').screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `language-selector-${theme}-${width}.png`) });
        }
        // Selecting the active choice again must not toggle to the other language.
        await no.click();
        assert.equal(await no.getAttribute('aria-pressed'), 'true');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab');
        assert.equal(await no.evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
        await page.keyboard.press('Tab');
        assert.equal(await en.evaluate(el => el === document.activeElement), true);
        await page.keyboard.press('Enter');
        assert.equal(await en.getAttribute('aria-pressed'), 'true');
        assert.equal(await no.getAttribute('aria-pressed'), 'false');
        assert.equal(await page.locator('#languageSelector').getAttribute('aria-label'), 'Language');
        assert.equal(await page.locator('#t_newAppTitle').textContent(), 'New application');
        assert.equal(await page.evaluate(() => localStorage.getItem('lang')), 'en');
        await en.click();
        assert.equal(await page.locator('html').getAttribute('lang'), 'en');
        await page.reload();
        await page.locator('#t_emptyLogin').waitFor({ state: 'detached' });
        assert.equal(await en.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
        await page.keyboard.press('Tab'); // Native tab order remains usable after reload.
        await no.focus(); await page.keyboard.press('Space');
        assert.equal(await no.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('html').getAttribute('lang'), 'nb');
        await page.reload();
        await page.locator('#t_emptyLogin').waitFor({ state: 'detached' });
        assert.equal(await no.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        assert.deepEqual(errors, []);
      } finally { await closeTestPage(context); }
    });
  }
}
