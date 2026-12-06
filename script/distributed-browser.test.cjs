// Run against the local Jekyll server after building. Screenshots stay outside the repo.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const base = process.env.KNOWLEDGE_BASE_URL || 'http://127.0.0.1:4077';
const shots = process.env.KNOWLEDGE_SCREENSHOTS || '/tmp/distributed-review';
const diagrams = ['happens-before-diagram', 'quorum-diagram', 'partition-diagram', 'fanout-diagram'];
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
        const parent = `${base}${prefix}/knowledge/applied-sciences/engineering/software-engineering/`;
        assert.equal((await page.goto(parent)).status(), 200);
        await page.locator('.knowledge-card a[href$="/distributed-systems/"]').click();
        await page.waitForURL('**/distributed-systems/');
        await page.locator('.knowledge-chunk').first().waitFor();
        assert.ok(await page.locator('.knowledge-chunk').count() >= 277);
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        assert.equal(overflow, false, `${locale}/${width}: horizontal overflow`);
        await page.screenshot({path: `${shots}/${locale}-${width}.png`});
        const summary = page.locator('#chunk-cap-theorem summary');
        await summary.focus();
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('#chunk-cap-theorem details').getAttribute('open'), '');
        await page.keyboard.press('Space');
        assert.equal(await page.locator('#chunk-cap-theorem details').getAttribute('open'), null);
        const input = page.locator('input[type=search]');
        await input.fill('TrueTime');
        assert.ok(await page.locator('#chunk-truetime').isVisible());
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);
        await page.locator('.knowledge-search-clear').click();
        for (const id of diagrams) {
          const card = page.locator('#chunk-' + id);
          const img = card.locator('img');
          await img.scrollIntoViewIfNeeded();
          await img.evaluate(el => el.decode());
          assert.ok(await img.evaluate(el => el.complete && el.naturalWidth > 0));
          const bounds = await img.boundingBox();
          assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width, `${id}: fits viewport`);
          await card.screenshot({path: `${shots}/${locale}-${width}-${id}.png`});
        }
        assert.deepEqual(errors, []);
        await page.close();
      }
    }
    console.log(`Distributed systems browser checks pass: English/Spanish, 390/1280px, Enter/Space, search, diagrams. Screenshots: ${shots}`);
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
