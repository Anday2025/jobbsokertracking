const { before, after } = require('node:test');
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

// Each test-file worker owns one browser. Tests still run concurrently across
// files, but each test gets a fresh context (cookies, storage and routes).
let browser;
const contexts = new Set();
before(async () => {
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  });
  if (process.env.CHROME_PATH) {
    const metadata = JSON.parse(fs.readFileSync(path.join(path.dirname(require.resolve('playwright-core/package.json')), 'browsers.json'), 'utf8'));
    const expected = metadata.browsers.find(entry => entry.name === 'chromium').browserVersion.split('.')[0];
    const actual = browser.version().split('.')[0];
    if (actual !== expected) {
      await browser.close();
      browser = undefined;
      throw new Error(`CHROME_PATH uses browser major ${actual}, but this Playwright runtime expects ${expected}. Unset CHROME_PATH and install the matching Chromium with the documented command.`);
    }
  }
});

async function closeTestPage(context) {
  // Navigation can finish before mocked API handlers do. Drain them before
  // closing their page so teardown never races an outstanding route.fulfill.
  for (const page of context.pages()) await page.unrouteAll({ behavior: 'wait' });
  await context.unrouteAll({ behavior: 'wait' });
  await context.close();
  contexts.delete(context);
}

after(async () => {
  try {
    for (const context of contexts) await closeTestPage(context);
  } finally {
    await browser?.close();
  }
});

async function createTestPage(options) {
  const context = await browser.newContext(options);
  contexts.add(context);
  try {
    return { context, page: await context.newPage() };
  } catch (error) {
    await closeTestPage(context);
    throw error;
  }
}

module.exports = { createTestPage, closeTestPage };
