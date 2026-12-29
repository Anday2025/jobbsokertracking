const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTestPage, closeTestPage } = require('./browser-fixture.cjs');
const fs = require('node:fs/promises');
const path = require('node:path');
const staticDir = path.resolve(__dirname, '../../main/resources/static');

for (const theme of ['dark', 'light']) {
  for (const width of [375, 768, 1440]) {
    test(`sticky header, normal flow and modal layering in ${theme} at ${width}px`, async () => {
      const { context, page } = await createTestPage({ viewport: { width, height: 1000 }, storageState: {
          cookies: [], origins: [{ origin: 'http://jobtracker.test', localStorage: [{ name: 'theme', value: theme }] }],
        } });
      try {
        let signedIn = true;
        const apps = Array.from({ length: 40 }, (_, id) => ({ id, company: `Eksempelfirma ${id + 1}`, role: 'Systemutvikler', status: 'SOKT', deadline: '2027-06-01' }));
        await page.route('http://jobtracker.test/**', async route => {
          const req = route.request();
          const url = new URL(req.url());
          if (url.pathname === '/api/auth/me') return route.fulfill({ status: signedIn ? 200 : 401, json: { email: 'preview@example.test' } });
          if (url.pathname === '/api/apps') return route.fulfill({ json: apps });
          if (url.pathname === '/api/auth/logout') { signedIn = false; return route.fulfill({ status: 204 }); }
          assert.equal(req.method(), 'GET');
          const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
          return route.fulfill({ body: await fs.readFile(path.join(staticDir, name)), contentType: name.endsWith('.js') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : 'text/html' });
        });
        await page.goto('http://jobtracker.test/');
        await page.waitForFunction(() => document.querySelectorAll('.item').length === 40);
        const header = page.locator('.header');
        const before = await header.boundingBox();
        const contentBefore = await page.locator('#main').boundingBox();
        assert.ok(contentBefore.y >= before.y + before.height, 'header must reserve its normal-flow space');
        for (const scrollY of [500, 1400, 2500]) {
          await page.evaluate(y => window.scrollTo(0, y), scrollY);
          await page.waitForFunction(() => window.scrollY > 0);
          const after = await header.boundingBox();
          assert.ok(Math.abs(after.y) < 1, 'header stays at viewport top');
          assert.equal(after.height, before.height, 'scrolling must not resize the header');
          const mainTop = await page.locator('#main').evaluate(el => el.getBoundingClientRect().top + scrollY);
          assert.ok(Math.abs(mainTop - contentBefore.y) < 1, 'scrolling must not shift document layout');
          for (const selector of ['.brand', '#t_subtitle', '#whoami', '#logoutBtn', '#languageSelector', '#themeBtn']) {
            const bounds = await page.locator(selector).boundingBox();
            assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= after.height + 1, `${selector} remains inside visible header`);
          }
        }
        assert.equal(await header.evaluate(el => getComputedStyle(el).backgroundColor), theme === 'dark' ? 'rgb(15, 23, 42)' : 'rgb(241, 245, 249)');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `sticky-${theme}-${width}.png`) });
        await page.locator('#themeBtn').click();
        assert.equal(await header.evaluate(el => getComputedStyle(el).backgroundColor), theme === 'dark' ? 'rgb(241, 245, 249)' : 'rgb(15, 23, 42)');
        await page.locator('#themeBtn').click();
        await page.locator('#langEn').click();
        assert.equal(await page.locator('#langEn').getAttribute('aria-pressed'), 'true');
        await page.locator('#logoutBtn').click();
        await page.waitForSelector('#loginBtn:visible');
        // A real pointer click succeeds only when the modal is above the sticky header.
        await page.locator('#loginBtn').click();
        await page.waitForSelector('#authEmail:visible');
        assert.equal(await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, 20)?.closest('#authModal')), true);
        assert.ok(Number(await page.locator('#authModal').evaluate(el => getComputedStyle(el).zIndex)) > Number(await header.evaluate(el => getComputedStyle(el).zIndex)));
        await page.locator('#authEmail').fill('test@example.test');
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#authModal').isVisible(), false);
        assert.equal(await page.locator('#loginBtn').evaluate(el => document.activeElement === el), true);
      } finally { await closeTestPage(context); }
    });
  }
}
