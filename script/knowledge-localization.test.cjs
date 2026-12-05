// Run after a development Jekyll build. Tests real rendered language behavior.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const routes = JSON.parse(fs.readFileSync('_data/knowledge_routes.json'));
const ref = 'humanities/arts-and-music/music-fundamentals';
const read = url => new JSDOM(fs.readFileSync('_site' + url + 'index.html', 'utf8'), {
  url: 'https://example.test' + url, runScripts: 'outside-only'
});
for (const [locale, entries] of Object.entries(routes)) {
  for (const [id, url] of Object.entries(entries)) {
    const dom = read(url), d = dom.window.document;
    assert.equal(d.documentElement.lang, locale, url);
    assert.equal(d.querySelector('link[rel="canonical"]').href, 'https://joetorreggiani.com' + url);
    for (const a of d.querySelectorAll('.knowledge-languages a')) {
      assert.equal(a.getAttribute('href'), routes[a.hreflang][id]);
      assert.ok(fs.existsSync('_site' + a.getAttribute('href') + 'index.html'));
    }
    const alternate = d.querySelector('link[hreflang="es"]');
    assert.equal(!!alternate, !!routes.es[id], url);
    // Locale initialization must not leak template expressions into prose.
    assert.doesNotMatch(d.querySelector('main').textContent, /kb_ui\.|\{% include/);
    dom.window.close();
  }
}
const spanish = read(routes.es[ref]);
const d = spanish.window.document;
assert.equal(d.querySelector('h1').textContent, 'Fundamentos de la música');
assert.match(d.querySelector('.topic-notes').textContent, /¿Pueden dos ritmos utilizar las mismas alturas\?/);
assert.match(d.querySelector('.topic-step').textContent, /Paso 3 de 6 en/);
assert.equal(d.querySelector('.breadcrumb a').getAttribute('href'), '/es/knowledge/');
assert.equal(d.querySelector('.knowledge-languages a[hreflang="en"]').getAttribute('href'), routes.en[ref]);
assert.match(d.querySelector('.knowledge-languages p').textContent, /solo están disponibles en inglés/);
// Production's citation policy is unchanged: unsourced translated cards cannot enter review.
d.querySelector('dialog').showModal = function () { this.open = true; };
spanish.window.eval(fs.readFileSync('js/knowledge-review.js', 'utf8'));
assert.match(d.querySelector('.review-eligibility').textContent, /No hay elementos listos para repasar/);
assert.equal(d.querySelectorAll('.item-trigger').length, 0);
assert.equal(spanish.window.localStorage.length, 0);
spanish.window.close();
const arts = read('/es/knowledge/humanities/arts-and-music/');
assert.equal(arts.window.document.querySelector('.note-method time').textContent, '25/11/2026');
arts.window.close();
const landing = read('/es/knowledge/');
assert.equal(landing.window.document.querySelector('h1').textContent, 'Conocimiento');
assert.ok(landing.window.document.querySelector('a[href="' + routes.es[ref] + '"]'));
landing.window.close();
const overview = read('/es/knowledge/humanities/');
const w = overview.window, od = w.document;
w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
w.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new w.Event('close')); };
w.HTMLElement.prototype.scrollIntoView = function () {};
const englishKey = 'knowledge-review:v2:/knowledge/humanities/';
w.localStorage.setItem(englishKey, '{"existing":"English history"}');
w.eval(fs.readFileSync('js/knowledge-review.js', 'utf8'));
od.querySelector('[data-review-start="all"]').click();
assert.equal(od.querySelector('[data-review-reveal]').textContent, 'Mostrar respuesta');
od.querySelector('[data-review-reveal]').click();
od.querySelector('[data-review-grade="good"]').click();
assert.equal(w.localStorage.getItem(englishKey), '{"existing":"English history"}');
assert.equal(Object.keys(JSON.parse(w.localStorage.getItem('knowledge-review:v2:/es/knowledge/humanities/'))).length, 1);
assert.match(od.querySelector('[data-review-total]').textContent, /tarjetas repasadas/);
overview.window.close();
console.log('Verified English/Spanish routes, metadata, language switching, fallback, and citation-gated Spanish review.');
