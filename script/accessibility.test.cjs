// Build first, then: node script/accessibility.test.cjs [build-directory]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');

const root = path.resolve(process.argv[2] || '_site');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let file = path.resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  try {
    if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    res.end(fs.readFileSync(file));
  } catch { res.writeHead(404).end(); }
});

(async () => {
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch();
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    // Keep this regression suite reproducible without third-party requests.
    await page.route('https://**', route => route.abort());
    const visit = async url => {
      const response = await page.goto(origin + url);
      assert.equal(response.status(), 200, url);
    };
    const pages = ['/', '/work/', '/projects/', '/resume/', '/resume/print/',
      '/resume/staff-engineer/', '/resume/ai-engineer/', '/resume/instructor/', '/resume/tpm/',
      '/resume/ai-engineer/print/', '/knowledge/',
      '/knowledge/natural-sciences/physics/classical-mechanics/',
      '/knowledge/formal-sciences/computer-science/algorithms-and-analysis/binary-search/',
      '/es/knowledge/', '/es/knowledge/humanities/arts-and-music/music-fundamentals/'];
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme });
      for (const width of [320, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        for (const url of pages) {
          await visit(url);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${url}: reflow at ${width}, ${colorScheme}`);
        }
      }
      await visit('/work/');
      assert.ok(await page.locator('.interest-category a').evaluateAll(links => links.every(link => getComputedStyle(link).textDecorationLine.includes('underline'))), 'Prose links must be distinguishable without color');
    }
    await page.setViewportSize({ width: 568, height: 320 });
    await visit('/');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('class'), 'skip-link');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'main-content');
    await page.locator('#nav-toggle').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#nav-toggle').getAttribute('aria-expanded'), 'true');
    const links = page.locator('#nav-links a');
    for (let i = 0; i < await links.count(); i++) {
      assert.ok(await links.nth(i).evaluate(el => el === document.activeElement), `Menu link ${i} receives keyboard focus`);
      if (i + 1 < await links.count()) await page.keyboard.press('Tab');
    }
    assert.ok(await links.last().evaluate(el => {
      const rect = el.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight;
    }), 'Last menu link scrolls into the viewport');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#nav-toggle').getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'nav-toggle');
    await page.locator('#nav-toggle').click();
    await page.locator('#nav-links').evaluate(el => { el.scrollTop = el.scrollHeight; });
    assert.ok(await links.last().evaluate(el => el.getBoundingClientRect().bottom <= innerHeight), 'Pointer users can scroll to the last menu link');
    console.log('Accessibility regression checks passed (40 page/theme/width cases, links, skip link, keyboard navigation, short-screen menu).');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
