// Run against the local Jekyll preview; screenshots stay outside the repository.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const base = process.env.KNOWLEDGE_BASE_URL || 'http://127.0.0.1:4077';
const shots = process.env.KNOWLEDGE_SCREENSHOTS || '/tmp/machine-learning-review';
(async () => {
  fs.mkdirSync(shots, {recursive: true});
  const browser = await chromium.launch({headless: true});
  try {
    for (const locale of ['en', 'es']) {
      for (const width of [390, 1280]) {
        const page = await browser.newPage({viewport: {width, height: 900}, reducedMotion: 'reduce'});
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const prefix = locale === 'es' ? '/es' : '';
        assert.equal((await page.goto(`${base}${prefix}/knowledge/applied-sciences/artificial-intelligence/`)).status(), 200);
        await page.locator('.knowledge-card a[href$="/machine-learning-foundations/"]').click();
        await page.waitForURL('**/machine-learning-foundations/');
        assert.equal(await page.locator('.knowledge-chunk').count(), 126);
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.screenshot({path: `${shots}/${locale}-${width}.png`});
        const disclosure = page.locator('#chunk-machine-learning summary');
        await disclosure.focus();
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 1);
        await page.keyboard.press('Space');
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);
        const input = page.locator('input[type=search]');
        await input.fill(locale === 'en' ? 'generalization' : 'generalizacion');
        assert.ok(await page.locator('#chunk-generalization').isVisible());
        assert.ok(!(await page.locator('#chunk-probability').isVisible()));
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);
        await input.fill('zz-no-ai-topic-match-zz');
        assert.equal(await page.locator('.knowledge-chunk:visible').count(), 0);
        await page.locator('.knowledge-search-clear').click();
        assert.equal(await page.locator('.knowledge-chunk:visible').count(), 126);
        assert.deepEqual(errors, []);
        await page.close();
      }
    }
    console.log('Machine Learning Foundations browser checks pass: bilingual pages, mobile/desktop, keyboard, and search.');
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
