const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright');
const base = process.env.KNOWLEDGE_BASE_URL || 'http://127.0.0.1:4079';
const shots = '/tmp/knowledge-cards-review';
(async () => {
  fs.mkdirSync(shots, {recursive:true});
  const browser = await chromium.launch({headless:true});
  try {
    for (const locale of ['en','es']) {
      const url = `${base}${locale === 'es' ? '/es' : ''}/knowledge/applied-sciences/artificial-intelligence/what-ai-is/`;
      for (const width of [390,1280]) {
        const page = await browser.newPage({viewport:{width,height:950}, reducedMotion:'reduce'});
        const errors = [];page.on('pageerror', e => errors.push(e.message));
        assert.equal((await page.goto(url)).status(),200);
        const card = page.locator('#chunk-artificial-intelligence');
        const details = card.locator('details');
        const recall = card.locator('.knowledge-recall textarea');
        const guided = card.locator('.knowledge-guided-input');
        await recall.waitFor({state:'visible'});
        const singleLine = await recall.evaluate(el => {
          const s = getComputedStyle(el);
          return parseFloat(s.lineHeight) + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom) + parseFloat(s.borderTopWidth) + parseFloat(s.borderBottomWidth);
        });
        assert.ok(Math.abs((await recall.boundingBox()).height-singleLine)<2, 'Empty input uses one line');
        await recall.fill('First line\nSecond line\nThird line');
        assert.ok((await recall.boundingBox()).height>singleLine+20, 'Input grows with typed lines');
        await recall.fill('');
        assert.ok(Math.abs((await recall.boundingBox()).height-singleLine)<2, 'Clearing returns to one line');
        assert.equal(await page.locator('details[open]').count(),0);
        assert.equal(await page.getByText(locale === 'en' ? 'Show answer' : 'Mostrar respuesta',{exact:true}).count(),0);
        const searchBox = await page.locator('.knowledge-search').boundingBox();
        const control = page.locator('[data-answer-visibility]');
        const controlBox = await control.boundingBox();
        assert.ok(Math.abs(searchBox.y-controlBox.y)<2,'Control shares the search row');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth));
        await page.screenshot({path:`${shots}/${locale}-${width}-hidden.png`});
        await recall.fill(locale === 'en' ? 'The study of computer systems.' : 'El estudio de sistemas informáticos.');
        assert.equal(await details.getAttribute('open'),null);
        assert.equal(await card.locator('.knowledge-comparison').isVisible(),false);
        const hiddenBox = await recall.boundingBox();
        assert.equal(await card.locator('.knowledge-recall label').evaluate(el => getComputedStyle(el).position),'absolute','Input label takes no visible space');
        await card.locator('summary').focus();await page.keyboard.press('Enter');
        await guided.waitFor({state:'visible'});
        await recall.waitFor({state:'hidden'});
        assert.equal(await recall.isVisible(),false);
        assert.equal(await card.locator('.knowledge-comparison').isVisible(),true);
        assert.equal(await control.inputValue(),'hidden');
        const shownBox = await guided.boundingBox();
        assert.ok(Math.abs(hiddenBox.y-shownBox.y)<2,'Input stays in the same vertical position');
        assert.ok(Math.abs(hiddenBox.x-shownBox.x)<2,'Input stays in the same horizontal position');
        const expected = (await card.locator('[data-answer-text]').textContent()).trim();
        await guided.click();
        assert.equal(await guided.evaluate(el => getComputedStyle(el).outlineStyle),'none','Typing adds no focus highlight');
        await page.keyboard.type('Z');
        assert.equal(await guided.inputValue(),'');
        assert.equal(await details.getAttribute('open'),'');
        await page.keyboard.type(expected.slice(0,12));
        assert.equal(await card.locator('.knowledge-typed-correct').textContent(),expected.slice(0,12));
        await guided.fill(expected);
        assert.equal(await card.locator('.is-complete').count(),1);
        await card.screenshot({path:`${shots}/${locale}-${width}-compared.png`});
        await card.locator('.knowledge-practice-restart').click();
        assert.equal(await guided.inputValue(),'');
        await guided.fill(expected.slice(0,12));
        await card.screenshot({path:`${shots}/${locale}-${width}-typing.png`});
        // Typing remains accessible in dark mode and has no horizontal overflow.
        await page.evaluate(() => document.documentElement.setAttribute('data-theme','dark'));
        await card.screenshot({path:`${shots}/${locale}-${width}-dark.png`});
        await page.evaluate(() => document.documentElement.setAttribute('data-theme','light'));
        const search = page.locator('input[type=search]');
        await search.fill('probability');
        await control.selectOption('shown');
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(),114);
        await search.fill('');
        await card.locator('summary').click();
        await recall.waitFor({state:'visible'});
        assert.equal(await control.inputValue(),'shown','A card override keeps the global choice');
        await control.selectOption('hidden');
        assert.equal(await page.locator('.knowledge-chunk details[open]').count(),0);
        await search.fill('model');
        await page.locator('.knowledge-search-clear').click();
        assert.ok((await recall.inputValue()).length>0,'Attempt survives filtering and global controls');
        // Clicking card padding works, as do native Space disclosure controls.
        await card.scrollIntoViewIfNeeded();await card.click({position:{x:5,y:5}});
        await guided.waitFor({state:'visible'});
        await card.locator('summary').focus();await page.keyboard.press('Space');
        await recall.waitFor({state:'visible'});
        assert.deepEqual(errors,[]);
        const records = await page.evaluate(() => JSON.parse(localStorage.getItem('knowledge-practice-history-v1')));
        assert.ok(records.some(record => record.mode === 'recall' && record.outcome === 'checked'));
        assert.ok(records.some(record => record.mode === 'guided' && record.errors > 0));
        await page.reload();
        const historyPanel = page.locator('.knowledge-history-drawer');
        await card.locator('.knowledge-history-button').click();
        assert.ok(await historyPanel.locator('li').count() > 0, 'History survives real browser reload');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'History fits mobile width');
        await historyPanel.screenshot({path:`${shots}/${locale}-${width}-history.png`});
        await page.keyboard.press('Escape');
        assert.equal(await historyPanel.isVisible(), false);
        assert.equal(await card.locator('.knowledge-history-button').evaluate(el => el === document.activeElement), true);
        await page.close();
      }
      // Native question disclosures remain usable without scripting.
      const fallback = await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:900}});
      await fallback.goto(url);
      assert.equal(await fallback.locator('[data-answer-visibility]').isVisible(),false);
      await fallback.locator('#chunk-artificial-intelligence summary').click();
      assert.equal(await fallback.locator('#chunk-artificial-intelligence details').getAttribute('open'),'');
      assert.equal(await fallback.locator('#chunk-artificial-intelligence [data-answer-text]').isVisible(),true);
      await fallback.close();
    }
    console.log('Card browser checks pass: both languages, mobile/desktop, blind comparison, strict typing, global controls, dark mode, keyboard, and no-JS disclosures.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
