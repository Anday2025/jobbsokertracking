// Run with Playwright available: node --test src/test/frontend/status.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');

const statuses = ['PLANLAGT', 'SOKT', 'INTERVJU', 'INTERVJU_AVSLATT', 'AVSLATT', 'TILBUD'];
const footerNo = 'Jobbsøkertracking er en moderne webapplikasjon under kontinuerlig utvikling, med fokus på funksjonalitet, brukervennlighet, sikkerhet og ytelse.';
const footerEn = 'Jobbsøkertracking is a modern web application under continuous development, with a focus on functionality, usability, security and performance.';
const staticDir = path.resolve(__dirname, '../../main/resources/static');

for (const theme of ["dark", "light"]) {
for (const width of [375, 768, 1440]) {
  test(`status filters, updates, translations and layout in ${theme} at ${width}px`, async () => {
    const browser = await chromium.launch({
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
    });
    try {
      const page = await browser.newPage({ viewport: { width, height: 1000 },
        storageState: { cookies: [], origins: [{ origin: "http://jobtracker.test", localStorage: [{ name: "theme", value: theme }] }] } });
      let apps = statuses.map((status, id) => ({ id, status, company: ['DNB', 'Telenor', 'Sopra Steria', 'NAV', 'Bekk', 'Capgemini'][id],
        role: ['Junior systemutvikler', 'IT-konsulent', 'Systemutvikler med ansvar for digitale tjenester og moderne skyplattformer', 'Frontend-utvikler', 'Fullstack-utvikler', 'Backend-utvikler'][id], deadline: '2020-01-01' }));
      let updateCount = 0;
      let nextId = 6;
      await page.route('http://jobtracker.test/**', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.pathname === '/api/auth/me') return route.fulfill({ json: { email: 'test@example.test' } });
        if (url.pathname === '/api/apps' && request.method() === 'POST') {
          const app = { ...request.postDataJSON(), id: nextId++, status: 'PLANLAGT' };
          apps.unshift(app);
          return route.fulfill({ json: app });
        }
        if (url.pathname === '/api/apps') return route.fulfill({ json: apps });
        if (request.method() === 'DELETE') {
          const id = Number(url.pathname.split('/')[3]);
          apps = apps.filter(app => app.id !== id);
          return route.fulfill({ status: 204 });
        }
        if (request.method() === 'PUT') {
          const id = Number(url.pathname.split('/')[3]);
          const status = request.postDataJSON().status;
          assert.ok(statuses.includes(status));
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
      assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
      const contrast = await page.evaluate(() => {
        const luminance = color => {
          const rgb = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => v / 255)
            .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
        };
        return Array.from(document.querySelectorAll('.badge, .btn.primary, .sentSummary, .item'))
          .map(el => {
            const style = getComputedStyle(el);
            const a = luminance(style.color), b = luminance(style.backgroundColor);
            return { element: el.className, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
          });
      });
      for (const result of contrast) assert.ok(result.ratio >= 4.5, `${result.element}: contrast ${result.ratio}`);
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `dashboard-${theme}-${width}.png`), fullPage: true });
      assert.equal(await page.locator('#sentCount').textContent(), '5 søknader sendt');
      assert.equal(await page.locator('#t_footerDescription').textContent(), footerNo);
      assert.equal(await page.locator('#t_footerCredit').textContent(), `© ${new Date().getFullYear()} Anday S. Berhe`);
      assert.equal(await page.locator('[role="progressbar"], .progressBar, #progressPct, #progressLabel').count(), 0);
      assert.doesNotMatch(await page.locator('#rightCard').textContent(), /mål: 100|goal: 100|\d+\s*%/);
      assert.deepEqual(await page.locator('.filter').evaluateAll(els => els.map(el => el.dataset.filter)), ['ALL', ...statuses]);
      assert.deepEqual(await page.locator('.item').first().locator('option').evaluateAll(els => els.map(el => el.value)), statuses);
      await page.locator('[data-filter="INTERVJU_AVSLATT"]').click();
      assert.equal(await page.locator('.item').count(), 1);
      assert.equal(await page.locator('.item.overdue').count(), 0);
      assert.match(await page.locator('.status-intervju-avslatt').textContent(), /Intervju-Avslått/);
      assert.match(await page.locator('#stats').textContent(), /Intervju-Avslått: 1.*Avslått: 1.*Total: 6/);
      await page.locator('#langBtn').click();
      assert.equal(await page.locator('#sentCount').textContent(), '5 applications sent');
      assert.equal(await page.locator('#t_footerDescription').textContent(), footerEn);
      assert.equal(await page.locator('#t_footerCredit').textContent(), `© ${new Date().getFullYear()} Anday S. Berhe`);
      assert.equal(await page.locator('[data-filter="INTERVJU_AVSLATT"]').textContent(), 'Rejected after interview');
      assert.match(await page.locator('.status-intervju-avslatt').textContent(), /Rejected after interview/);
      assert.match(await page.locator('#stats').textContent(), /Rejected after interview: 1/);
      for (const language of ['en', 'no']) {
        if (language === 'no') await page.locator('#langBtn').click();
        assert.equal(await page.locator('#sentCount').textContent(), language === 'no' ? '5 søknader sendt' : '5 applications sent');
        assert.equal(await page.locator('#t_footerDescription').textContent(), language === 'no' ? footerNo : footerEn);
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
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `status-${theme}-${width}.png`), fullPage: true });
      await page.reload();
      await page.waitForFunction(() => document.querySelectorAll('.item').length === 6);
      assert.equal(await page.locator('.status-intervju-avslatt').count(), 2);

      // The sent total uses all applications and remains unchanged by filters.
      for (const filter of ['ALL', ...statuses]) {
        await page.locator(`[data-filter="${filter}"]`).click();
        assert.equal(await page.locator('#sentCount').textContent(), '5 søknader sendt');
      }
      await page.locator('[data-filter="ALL"]').click();
      await page.locator('[name="company"]').fill('New application');
      await page.locator('[name="role"]').fill('Developer');
      await page.locator('#createForm button[type="submit"]').click();
      await page.waitForFunction(() => document.querySelectorAll('.item').length === 7);
      assert.equal(await page.locator('#sentCount').textContent(), '5 søknader sendt');
      const created = page.locator('.item').filter({ hasText: 'New application' });
      await created.locator('select').selectOption('SOKT');
      await page.waitForFunction(() => document.querySelector('#sentCount').textContent === '6 søknader sendt');
      await created.locator('select').selectOption('PLANLAGT');
      await page.waitForFunction(() => document.querySelector('#sentCount').textContent === '5 søknader sendt');
      await created.locator('button').click();
      await page.waitForFunction(() => document.querySelectorAll('.item').length === 6);
      assert.equal(await page.locator('#sentCount').textContent(), '5 søknader sendt');
      await page.locator('[data-filter="SOKT"]').click();
      await page.locator('.item button').click();
      await page.waitForFunction(() => document.querySelector('#sentCount').textContent === '4 søknader sendt');
      assert.equal(await page.locator('.item').count(), 0);
      await page.locator('[data-filter="ALL"]').click();
      for (let remaining = 5; remaining > 0; remaining--) {
        await page.locator('.item button').first().click();
        await page.waitForFunction(count => document.querySelectorAll('.item').length === count, remaining - 1);
      }
      assert.equal(await page.locator('#sentCount').textContent(), '0 søknader sendt');
      await page.locator('#langBtn').click();
      assert.equal(await page.locator('#sentCount').textContent(), '0 applications sent');
      assert.equal(await page.locator('#t_footerCredit').textContent(), `© ${new Date().getFullYear()} Anday S. Berhe`);
    } finally {
      await browser.close();
    }
  });
}
}
