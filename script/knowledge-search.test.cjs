const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const code = fs.readFileSync('js/knowledge-search.js', 'utf8');
for (const locale of ['en', 'es']) {
  const prefix = locale === 'en' ? '' : 'es/';
  const html = fs.readFileSync(`_site/${prefix}knowledge/index.html`, 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  const { document, Event } = dom.window;
  assert.equal(document.querySelectorAll('.knowledge-card').length, 7, 'Grid works without JavaScript');
  assert.equal(document.querySelectorAll('.knowledge-card a').length, 7, 'Each discipline links to its new catalog page');
  assert.equal(document.querySelector('#knowledge-scope'), null, 'No discipline counts');
  assert.ok(!document.querySelector('.site-nav').textContent.includes(locale === 'en' ? 'Knowledge' : 'Conocimiento'));
  Object.defineProperty(document, 'currentScript', { value: { dataset: { baseurl: '/preview' } } });
  // A future topic record must be searchable but absent from the default discipline grid.
  const data = document.querySelector('[data-search-catalog]');
  const catalog = JSON.parse(data.textContent);
  catalog.entries.push({ id: 'test-topic', kind: 'topic', parent_id: 'formal-sciences', title: 'Future Topic', summary: 'Extended catalog', keywords: ['needle'], url: '/knowledge/future/' });
  data.textContent = JSON.stringify(catalog);
  dom.window.eval(code);
  assert.equal(document.querySelector('.knowledge-search').hidden, false);
  const input = document.querySelector('input[type=search]');
  function search(query) { input.value = query; input.dispatchEvent(new Event('input')); }
  search(locale === 'en' ? '  BIOLOGY  ' : 'BIOLOGIA');
  assert.ok(document.querySelectorAll('.knowledge-card').length >= 2);
  assert.match(document.querySelector('.knowledge-card h3').textContent, locale === 'en' ? /Biology/ : /Biología/);
  assert.match(document.querySelector('.knowledge-card-context').textContent, locale === 'en' ? /Natural Sciences/ : /Ciencias naturales/);
  search(locale === 'en' ? 'electrical' : 'eléctrica');
  assert.ok(document.querySelector('.knowledge-card-context').textContent.includes(locale === 'en' ? 'Engineering' : 'Ingeniería'));
  search('nonexistent-word');
  assert.equal(document.querySelectorAll('.knowledge-card').length, 0);
  assert.equal(document.querySelector('[data-search-empty]').hidden, false);
  search('needle');
  assert.equal(document.querySelector('.knowledge-card a').getAttribute('href'), '/preview/knowledge/future/');
  search('<script>alert(1)</script>');
  assert.equal(document.querySelectorAll('.knowledge-card').length, 0);
  document.querySelector('.knowledge-search-clear').click();
  assert.equal(input.value, '');
  assert.equal(document.activeElement, input);
  search('   ');
  assert.equal(document.querySelectorAll('.knowledge-card').length, 7);
  assert.equal(document.querySelector('[data-search-empty]').hidden, true);
  dom.window.close();
}
console.log('Knowledge index: bilingual grid, search, accent handling, empty/reset states, future topics, and base paths pass.');

for (const locale of ['en', 'es']) {
  const catalog = JSON.parse(fs.readFileSync(`_data/knowledge_catalog/${locale}.json`));
  for (const discipline of catalog.entries.filter(entry => entry.kind === 'discipline')) {
    const dom = new JSDOM(fs.readFileSync(`_site${discipline.url}index.html`, 'utf8'), { runScripts: 'outside-only' });
    const { document, Event } = dom.window;
    assert.equal(document.querySelector('h1').textContent, discipline.title);
    const expected = catalog.entries.filter(entry => entry.parent_id === discipline.id && ['subdiscipline', 'group'].includes(entry.kind));
    assert.equal(document.querySelectorAll('.knowledge-card').length, expected.length);
    assert.equal(document.querySelector('.knowledge-back').getAttribute('href'), locale === 'en' ? '/knowledge/' : '/es/knowledge/');
    Object.defineProperty(document, 'currentScript', { value: { dataset: {} } });
    dom.window.eval(code);
    const input = document.querySelector('input[type=search]');
    input.value = expected[0].title;
    input.dispatchEvent(new Event('input'));
    assert.equal(document.querySelector('.knowledge-card h3').textContent, expected[0].title);
    input.value = 'nonexistent-word';
    input.dispatchEvent(new Event('input'));
    assert.equal(document.querySelectorAll('.knowledge-card').length, 0);
    document.querySelector('.knowledge-search-clear').click();
    assert.equal(document.querySelectorAll('.knowledge-card').length, expected.length);
    assert.equal(document.querySelector('[data-results-heading]').textContent, catalog.browse_subjects);
    dom.window.close();
  }
}
console.log('All 12 discipline pages: headings, scoped search, grids, clear/reset and return links pass.');
for (const locale of ['en', 'es']) {
  const catalog = JSON.parse(fs.readFileSync(`_data/knowledge_catalog/${locale}.json`));
  for (const subject of catalog.entries.filter(entry => ['subdiscipline', 'group'].includes(entry.kind))) {
    const dom = new JSDOM(fs.readFileSync(`_site${subject.url}index.html`, 'utf8'), { runScripts: 'outside-only' });
    const { document, Event } = dom.window;
    assert.equal(document.querySelector('h1').textContent, subject.title);
    const parent = catalog.entries.find(entry => entry.id === subject.parent_id);
    assert.equal(document.querySelector('.knowledge-back').getAttribute('href'), parent.url);
    const children = catalog.entries.filter(entry => entry.parent_id === subject.id);
    assert.equal(document.querySelectorAll('.knowledge-card').length, children.length);
    for (const link of document.querySelectorAll('.knowledge-card a')) {
      assert.ok(fs.existsSync(`_site${link.getAttribute('href')}index.html`), 'Card destinations exist');
    }
    const alternate = document.querySelector(`link[hreflang="${locale === 'en' ? 'es' : 'en'}"]`);
    assert.ok(alternate, 'Subject language counterpart is registered');
    Object.defineProperty(document, 'currentScript', { value: { dataset: {} } });
    dom.window.eval(code);
    const input = document.querySelector('input[type=search]');
    input.value = children[0].title;
    input.dispatchEvent(new Event('input'));
    assert.equal(document.querySelector('.knowledge-card h3').textContent, children[0].title);
    input.value = 'outside-scope-no-match';
    input.dispatchEvent(new Event('input'));
    assert.equal(document.querySelectorAll('.knowledge-card').length, 0);
    document.querySelector('.knowledge-search-clear').click();
    assert.equal(document.querySelectorAll('.knowledge-card').length, children.length);
    dom.window.close();
  }
}
console.log('All 68 subject pages and two Engineering group pages: grids, scoped search, back links and language routes pass.');

for (const locale of ['en', 'es']) {
  const prefix = locale === 'en' ? '' : '/es';
  const dom = new JSDOM(fs.readFileSync(`_site${prefix}/knowledge/interdisciplinary-fields/index.html`, 'utf8'), { runScripts: 'outside-only' });
  const { document, Event } = dom.window;
  assert.equal(document.querySelectorAll('.knowledge-card').length, 19);
  assert.equal(document.querySelector('.knowledge-back').getAttribute('href'), `${prefix}/knowledge/`);
  Object.defineProperty(document, 'currentScript', { value: { dataset: {} } });
  dom.window.eval(code);
  const input = document.querySelector('input');
  input.value = 'bioinform';
  input.dispatchEvent(new Event('input'));
  assert.equal(document.querySelectorAll('.knowledge-card').length, 1);
  assert.match(document.querySelector('.knowledge-card h3').textContent, /Bioinform/);
  document.querySelector('.knowledge-search-clear').click();
  assert.equal(document.querySelectorAll('.knowledge-card').length, 19);
  dom.window.close();
}
console.log('Interdisciplinary collection: both languages, field grid, search and reset pass.');

for (const locale of ['en', 'es']) {
  const catalog = JSON.parse(fs.readFileSync(`_data/knowledge_catalog/${locale}.json`));
  const ids = new Set(catalog.entries.map(entry => entry.id));
  assert.equal(ids.size, catalog.entries.length, 'Canonical records must not be duplicated');
  const fields = catalog.entries.filter(entry => entry.kind === 'field');
  assert.equal(fields.length, 18);
  const covered = new Set();
  for (const field of fields) {
    assert.ok(field.related_ids.length >= 2);
    for (const id of field.related_ids) {
      assert.ok(ids.has(id), `Unknown connection: ${id}`);
      covered.add(id.split('/')[0]);
    }
  }
  assert.equal(covered.size, 6, 'Collection spans all six top-level disciplines');
  const ai = catalog.entries.find(entry => entry.id === 'applied-sciences/artificial-intelligence');
  assert.ok(ai.collection_ids.includes('interdisciplinary-fields'));
}
