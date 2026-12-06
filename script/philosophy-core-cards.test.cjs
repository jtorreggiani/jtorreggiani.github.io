const siteRoot = process.env.KNOWLEDGE_SITE_DIR || '_site';
const {loadCatalog} = require('./lib/knowledge_catalog.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const id = 'humanities/philosophy/what-philosophy-is';
const sources = JSON.parse(fs.readFileSync('_data/knowledge_sources.yml', 'utf8').split('\n').slice(1).join('\n'));
const translatedSources = JSON.parse(fs.readFileSync('_data/knowledge_sources_localized/es.json'));
const search = fs.readFileSync('js/knowledge-topic-search.js', 'utf8');
let original;
for (const locale of ['en', 'es']) {
  const topic = loadCatalog(locale).entries.find(e => e.id === id);
  const chunks = topic.chunks;
  assert.ok(chunks.length >= 60, 'Broad curriculum remains available');
  assert.equal(new Set(chunks.map(c => c.id)).size, chunks.length);
  if (original) assert.deepEqual(chunks.map(c => [c.id, c.type, c.source_ids]), original.map(c => [c.id, c.type, c.source_ids]));
  original = chunks;
  for (const region of ['philosophy', 'metaphysics', 'epistemology', 'ethics', 'logic', 'aesthetics', 'political-philosophy', 'thought-experiment', 'global-origins', 'indian-traditions', 'chinese-traditions', 'philosophical-progress', 'reading-question', 'connected-branches']) {
    assert.ok(chunks.some(c => c.id === region), `Core coverage: ${region}`);
  }
  const dom = new JSDOM(fs.readFileSync(`${siteRoot}${topic.url}index.html`, 'utf8'), {runScripts: 'outside-only'});
  const {document, Event} = dom.window;
  assert.equal(document.querySelectorAll('.knowledge-chunk').length, chunks.length);
  assert.equal(document.querySelectorAll('.knowledge-chunk details[open]').length, 0);
  assert.equal(document.querySelectorAll('.knowledge-chunk img').length, 0);
  assert.ok(!document.body.textContent.includes('@@citation:'));
  for (const chunk of chunks) {
    assert.ok(chunk.source_ids.length, `Missing source: ${chunk.id}`);
    const article = document.getElementById(`chunk-${chunk.id}`);
    assert.equal(article.querySelector('h2').textContent, chunk.question);
    assert.ok(article.querySelector('details p').textContent.includes(chunk.answer));
    for (const ref of chunk.source_ids) {
      assert.ok(sources[ref] && translatedSources[ref], `Missing reference or translation: ${ref}`);
      const citation = article.querySelector(`details a[href="#reference-${ref}"]`);
      assert.ok(citation, `Numbered reference stays with hidden answer: ${chunk.id}/${ref}`);
      assert.match(citation.textContent, /\d/);
      assert.ok(document.getElementById(`reference-${ref}`));
    }
    if (chunk.type === 'image') {
      assert.ok(fs.existsSync(`.${chunk.image}`));
      const renderedPath = article.querySelector('img').getAttribute('src');
      assert.ok(fs.existsSync(`${siteRoot}${renderedPath}`), `Localized rendered image exists: ${renderedPath}`);
      assert.equal(article.querySelector('img').alt, chunk.alt);
    }
  }
  dom.window.eval(search);
  const input = document.querySelector('input[type=search]');
  const query = text => {input.value = text; input.dispatchEvent(new Event('input'));};
  const visible = () => [...document.querySelectorAll('.knowledge-chunks > li')].filter(li => !li.hidden);
  query(locale === 'en' ? 'epistemology' : 'epistemologia');
  assert.ok(visible().some(li => li.querySelector('#chunk-epistemology')));
  assert.ok(visible().length < chunks.length);
  query(locale === 'en' ? 'reign-does-not-exist' : 'sin-coincidencia-inventada');
  assert.equal(visible().length, 0);
  document.querySelector('.knowledge-search-clear').click();
  assert.equal(visible().length, chunks.length);
  assert.equal(document.querySelectorAll('details[open]').length, 0, 'Searching never opens answers');
  dom.window.close();
}
console.log('What Philosophy Is: bilingual coverage, sourced hidden answers, citations, and topic search pass.');
