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
for (const locale of ['en', 'es']) {
  const topicData = JSON.parse(fs.readFileSync(`_data/knowledge_catalog/${locale}.json`)).entries.find(e => e.id === 'formal-sciences/mathematics/arithmetic-and-number');
  const prefix = locale === 'en' ? '' : '/es';
  const path = `${prefix}/knowledge/formal-sciences/mathematics/arithmetic-and-number/`;
  const dom = new JSDOM(fs.readFileSync(`_site${path}index.html`, 'utf8'));
  const doc = dom.window.document;
  assert.equal(doc.querySelectorAll('[data-chunk-type]').length, topicData.chunks.length);
  assert.equal(doc.querySelectorAll('.knowledge-chunk details').length, topicData.chunks.length);
  assert.equal(doc.querySelectorAll('.knowledge-chunk details[open]').length, 0);
  assert.equal(doc.querySelectorAll('.knowledge-chunk-type').length, 0);
  assert.ok(doc.querySelector('.knowledge-cloze-prompt').textContent.includes('[…]'));
  for (const chunk of topicData.chunks) {
    assert.equal(doc.querySelector(`#chunk-${chunk.id} h2`).textContent, chunk.question);
  }
  for (const card of doc.querySelectorAll('.knowledge-chunk')) {
    assert.ok(card.querySelector('.knowledge-chunk-answer p'));
    assert.equal(card.querySelector('.knowledge-chunk-answer').open, false);
  }
  assert.ok(doc.querySelector('.knowledge-chunk img').alt);
  assert.ok(doc.querySelector('#reference-arithmetic-operations'));
  assert.ok(!doc.body.textContent.includes('@@citation:'));
  const index = new JSDOM(fs.readFileSync(`_site${prefix}/knowledge/index.html`, 'utf8'), {runScripts: 'outside-only'});
  const document = index.window.document;
  Object.defineProperty(document, 'currentScript', {value: {dataset: {}}});
  index.window.eval(code);
  const input = document.querySelector('input');
  input.value = locale === 'en' ? 'place-value diagram' : 'diagrama de valor';
  input.dispatchEvent(new index.window.Event('input'));
  const link = [...document.querySelectorAll('.knowledge-card a')].find(a => a.getAttribute('href') === path + '#chunk-place-value-diagram');
  assert.ok(link, 'Search finds a chunk and links to its topic anchor');
  for (const topic of JSON.parse(fs.readFileSync(`_data/knowledge_catalog/${locale}.json`)).entries.filter(e => e.kind === 'topic')) {
    assert.ok(fs.existsSync(`_site${topic.url}index.html`), `Topic route exists: ${topic.id}`);
  }
  dom.window.close(); index.window.close();
}
console.log('Topic/chunk pages: all catalog routes, four chunk renderers, references and searchable anchors pass.');
for (const locale of ['en', 'es']) {
  const prefix = locale === 'en' ? '' : '/es';
  const dom = new JSDOM(fs.readFileSync(`_site${prefix}/knowledge/formal-sciences/mathematics/arithmetic-and-number/index.html`, 'utf8'), { runScripts: 'outside-only' });
  const topicData = JSON.parse(fs.readFileSync(`_data/knowledge_catalog/${locale}.json`)).entries.find(e => e.id === 'formal-sciences/mathematics/arithmetic-and-number');
  const { document, Event } = dom.window;
  assert.equal(document.querySelectorAll('.knowledge-chunks > li').length, topicData.chunks.length, 'Cards render without JS');
  dom.window.eval(fs.readFileSync('js/knowledge-topic-search.js', 'utf8'));
  const input = document.querySelector('input[type=search]');
  const search = query => { input.value = query; input.dispatchEvent(new Event('input')); };
  const visible = () => [...document.querySelectorAll('.knowledge-chunks > li')].filter(card => !card.hidden);
  const details = document.querySelector('#chunk-identify-hundreds details');
  details.open = true;
  search(locale === 'en' ? 'SEVEN HUNDREDS' : 'SIETE CENTENAS');
  assert.equal(visible().length, 1, 'Search includes answer text');
  assert.ok(visible()[0].contains(details));
  search(locale === 'en' ? 'respective values' : 'valores respectivos');
  assert.equal(visible().length, 1, 'Search includes image alt text');
  assert.ok(visible()[0].querySelector('img'));
  search('does-not-exist');
  assert.equal(visible().length, 0);
  assert.equal(document.querySelector('[data-search-empty]').hidden, false);
  document.querySelector('.knowledge-search-clear').click();
  assert.equal(visible().length, topicData.chunks.length);
  assert.equal(document.activeElement, input);
  assert.equal(details.open, true, 'Filtering preserves answer disclosure state');
  search(locale === 'en' ? 'IMAGE' : 'IMAGEN');
  assert.equal(visible().length, topicData.chunks.filter(c => c.type === 'image').length, 'Card type is searchable, ignoring accents');
  dom.window.close();
}
console.log('Single-column topic cards: answer/graphic/type search, empty and reset states, and preserved disclosure state pass.');
