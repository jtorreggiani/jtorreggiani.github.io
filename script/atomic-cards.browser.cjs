const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(process.env.KNOWLEDGE_SITE_DIR || '_site');
(async () => {
  const browser = await chromium.launch({headless: true});
  try {
    for (const locale of ['en', 'es']) {
      for (const width of [390, 1280]) {
        const page = await browser.newPage({viewport: {width, height: 900}});
        await page.route('http://atomic.test/**', async route => {
          let urlPath = new URL(route.request().url()).pathname;
          if (urlPath.endsWith('/')) urlPath += 'index.html';
          const file = path.join(root, urlPath);
          if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
          await route.fulfill({path: file});
        });
        await page.goto(`http://atomic.test/${locale === 'es' ? 'es/' : ''}knowledge/natural-sciences/chemistry/atomic-theory/`);
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);
        const summary = page.locator('.knowledge-chunk summary').first();
        await summary.focus();
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 1);
        await page.keyboard.press('Space');
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal page overflow');
        await page.waitForFunction(() => [...document.querySelectorAll('.knowledge-chunk')].every(el => getComputedStyle(el.closest('.section')).opacity === '1'));
        await page.screenshot({path:`/tmp/atomic-${locale}-${width}.png`});
        const diagram = page.locator('#chunk-energy-diagram');
        await diagram.scrollIntoViewIfNeeded();
        await diagram.locator('img').evaluate(img => img.decode());
        assert.ok(await diagram.locator('img').evaluate(img => img.naturalWidth > 0));
        await diagram.screenshot({path:`/tmp/atomic-diagram-${locale}-${width}.png`});
        await page.close();
      }
    }
    console.log('Atomic Theory: English/Spanish desktop/mobile layout, images, and Enter/Space disclosure checks pass. Screenshots: /tmp/atomic-*.png');
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exit(1);});
