// Run with Playwright available: node --test src/test/frontend/status.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');

const statuses = ['PLANLAGT', 'SOKT', 'INTERVJU', 'INTERVJU_AVSLATT', 'AVSLATT', 'TILBUD'];
const staticDir = path.resolve(__dirname, '../../main/resources/static');

for (const width of [375, 768, 1440]) {
  test(`status filters, updates, translations and layout at ${width}px`, async () => {
    const browser = await chromium.launch({
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
    });
    try {
      const page = await browser.newPage({ viewport: { width, height: 1000 } });
      let apps = statuses.map((status, id) => ({ id, status, company: 'Test company',
        role: 'A long job title to verify wrapping on smaller screens', deadline: '2020-01-01' }));
      let updateCount = 0;
      await page.route('http://jobtracker.test/**', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.pathname === '/api/auth/me') return route.fulfill({ json: { email: 'test@example.test' } });
        if (url.pathname === '/api/apps') return route.fulfill({ json: apps });
        if (request.method() === 'PUT') {
          const id = Number(url.pathname.split('/')[3]);
          const status = request.postDataJSON().status;
          assert.equal(status, 'INTERVJU_AVSLATT');
          apps = apps.map(app => app.id === id ? { ...app, status } : app);
          updateCount++;
          return route.fulfill({ json: apps.find(app => app.id === id) });
        }
        const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
        return route.fulfill({ body: await fs.readFile(path.join(staticDir, name)),
          contentType: name.endsWith('.js') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : 'text/html' });
      });
      await page.goto('http://jobtracker.test/');
      await page.waitForFunction(() => document.querySelectorAll('.item').length === 6);
      assert.deepEqual(await page.locator('.filter').evaluateAll(els => els.map(el => el.dataset.filter)), ['ALL', ...statuses]);
      assert.deepEqual(await page.locator('.item').first().locator('option').evaluateAll(els => els.map(el => el.value)), statuses);
      await page.locator('[data-filter="INTERVJU_AVSLATT"]').click();
      assert.equal(await page.locator('.item').count(), 1);
      assert.equal(await page.locator('.item.overdue').count(), 0);
      assert.match(await page.locator('.status-intervju-avslatt').textContent(), /Intervju-Avslått/);
      assert.match(await page.locator('#stats').textContent(), /Intervju-Avslått: 1.*Avslått: 1.*Total: 6/);
      await page.locator('#langBtn').click();
      assert.equal(await page.locator('[data-filter="INTERVJU_AVSLATT"]').textContent(), 'Rejected after interview');
      assert.match(await page.locator('.status-intervju-avslatt').textContent(), /Rejected after interview/);
      assert.match(await page.locator('#stats').textContent(), /Rejected after interview: 1/);
      for (const language of ['en', 'no']) {
        if (language === 'no') await page.locator('#langBtn').click();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'page must fit viewport');
        assert.equal(await page.locator('.item select').evaluate(el => el.clientWidth >= el.scrollWidth), true, 'selected status must fit');
      }
      await page.locator('[data-filter="INTERVJU"]').click();
      await page.locator('.item select').selectOption('INTERVJU_AVSLATT');
      await page.waitForFunction(() => document.querySelectorAll('.item').length === 0);
      assert.equal(updateCount, 1);
      await page.locator('[data-filter="INTERVJU_AVSLATT"]').click();
      assert.equal(await page.locator('.item').count(), 2);
      assert.match(await page.locator('#stats').textContent(), /Intervju: 0.*Intervju-Avslått: 2.*Avslått: 1.*Total: 6/);
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `status-${width}.png`), fullPage: true });
      await page.reload();
      await page.waitForFunction(() => document.querySelectorAll('.item').length === 6);
      assert.equal(await page.locator('.status-intervju-avslatt').count(), 2);
    } finally {
      await browser.close();
    }
  });
}
