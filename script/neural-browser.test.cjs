// Run against the local Jekyll preview; screenshots stay outside the repository.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const base = process.env.KNOWLEDGE_BASE_URL || 'http://127.0.0.1:4077';
const shots = process.env.KNOWLEDGE_SCREENSHOTS || '/tmp/neural-review';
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
        await page.locator('.knowledge-card a[href$="/neural-networks-and-deep-learning/"]').click();
        await page.waitForURL('**/neural-networks-and-deep-learning/');
        assert.equal(await page.locator('.knowledge-chunk').count(), 137);
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.screenshot({path: `${shots}/${locale}-${width}.png`});
        const disclosure = page.locator('#chunk-model summary');
        await disclosure.focus();
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 1);
        await page.keyboard.press('Space');
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);
        const input = page.locator('input[type=search]');
        await input.fill(locale === 'en' ? 'backpropagation' : 'retropropagacion');
        assert.ok(await page.locator('#chunk-backpropagation').isVisible());
        assert.ok(!(await page.locator('#chunk-model').isVisible()));
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);
        await input.fill('zz-no-ai-topic-match-zz');
        assert.equal(await page.locator('.knowledge-chunk:visible').count(), 0);
        await page.locator('.knowledge-search-clear').click();
        assert.equal(await page.locator('.knowledge-chunk:visible').count(), 137);
        for (const id of ['forward-example','chain-example','convolution-example']) {
          const card = page.locator('#chunk-'+id);
          await card.scrollIntoViewIfNeeded();
          const img = card.locator('img');
          await img.evaluate(el => el.decode());
          assert.ok(await img.evaluate(el => el.naturalWidth > 0));
          if (locale === 'es') assert.match(await img.getAttribute('src'), /\/img\/es\/knowledge\//);
          await card.screenshot({path: `${shots}/${locale}-${width}-${id}.png`});
        }
        assert.deepEqual(errors, []);
        await page.close();
      }
    }
    console.log('Neural Networks browser checks pass: bilingual pages, mobile/desktop, keyboard, search, and diagrams.');
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
