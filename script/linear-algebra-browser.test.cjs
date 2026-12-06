// Run against the local Jekyll preview; screenshots stay outside the repository.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const base = process.env.KNOWLEDGE_BASE_URL || 'http://127.0.0.1:4077';
const shots = process.env.KNOWLEDGE_SCREENSHOTS || '/tmp/linear-algebra-review';
const CARDS = 198;
const DIAGRAMS = ['combination-diagram', 'shear-diagram', 'area-diagram', 'projection-diagram'];
(async () => {
  fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    for (const locale of ['en', 'es']) {
      for (const width of [390, 1280]) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const prefix = locale === 'es' ? '/es' : '';
        assert.equal((await page.goto(`${base}${prefix}/knowledge/formal-sciences/mathematics/`)).status(), 200);
        await page.locator('.knowledge-card a[href$="/linear-algebra/"]').click();
        await page.waitForURL('**/linear-algebra/');
        assert.equal(await page.locator('.knowledge-chunk').count(), CARDS);
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `page scrolls sideways at ${width}px`);
        await page.screenshot({ path: `${shots}/${locale}-${width}.png` });

        const disclosure = page.locator('#chunk-vector-term summary');
        await disclosure.focus();
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 1);
        await page.keyboard.press('Space');
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);

        const input = page.locator('input[type=search]');
        await input.fill(locale === 'en' ? 'eigenvalue' : 'valor propio');
        assert.ok(await page.locator('#chunk-eigenvalue-term').isVisible());
        assert.ok(!(await page.locator('#chunk-vector-term').isVisible()));
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(), 0);
        await input.fill('zz-no-linear-algebra-match-zz');
        assert.equal(await page.locator('.knowledge-chunk:visible').count(), 0);
        await page.locator('.knowledge-search-clear').click();
        assert.equal(await page.locator('.knowledge-chunk:visible').count(), CARDS);

        for (const id of DIAGRAMS) {
          const card = page.locator('#chunk-' + id);
          await card.scrollIntoViewIfNeeded();
          const img = card.locator('img');
          await img.evaluate(el => el.decode());
          assert.ok(await img.evaluate(el => el.naturalWidth > 0), id);
          assert.ok(await img.evaluate(el => el.getBoundingClientRect().width <= el.parentElement.clientWidth + 1),
            `${id} overflows its card at ${width}px`);
          assert.match(await img.getAttribute('src'),
            locale === 'es' ? /\/img\/es\/knowledge\// : /^\/img\/knowledge\//);
          await card.screenshot({ path: `${shots}/${locale}-${width}-${id}.png` });
        }
        assert.deepEqual(errors, []);
        await page.close();
      }
    }
    console.log('Linear Algebra browser checks pass: bilingual pages, mobile/desktop, keyboard, search, and diagrams.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
