const {loadCatalog} = require('./lib/knowledge_catalog.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const id = 'natural-sciences/chemistry/atomic-theory';
const siteRoot = process.env.KNOWLEDGE_SITE_DIR || '_site';
const sources = JSON.parse(fs.readFileSync('_data/knowledge_sources.yml', 'utf8').split('\n').slice(1).join('\n'));
const citationCopy = JSON.parse(fs.readFileSync('_data/site_copy/extra_es.json'));
const translatedSources = JSON.parse(fs.readFileSync('_data/knowledge_sources_localized/es.json'));
const search = fs.readFileSync('js/knowledge-topic-search.js', 'utf8');
let original;
for (const locale of ['en', 'es']) {
  const topic = loadCatalog(locale).entries.find(e => e.id === id);
  const chunks = topic.chunks;
  assert.ok(chunks.length >= 84, 'Broad curriculum remains available');
  assert.equal(new Set(chunks.map(c => c.id)).size, chunks.length);
  if (original) assert.deepEqual(chunks.map(c => [c.id, c.type, c.source_ids, c.prerequisite_ids]), original.map(c => [c.id, c.type, c.source_ids, c.prerequisite_ids]));
  original = chunks;
  const seen = new Set();
  for (const chunk of chunks) {
    assert.ok(Array.isArray(chunk.prerequisite_ids), `Declare prerequisites: ${chunk.id}`);
    for (const prerequisite of chunk.prerequisite_ids) {
      assert.ok(seen.has(prerequisite), `${chunk.id} precedes its prerequisite ${prerequisite}`);
    }
    seen.add(chunk.id);
  }
  for (const region of ['atom', 'atomic-number', 'isotope', 'ion', 'average-mass', 'dalton', 'foil-inference', 'quantized', 'orbital', 'pauli', 'hund', 'valence']) {
    assert.ok(chunks.some(c => c.id === region), `Core coverage: ${region}`);
  }
  assert.equal(new Set(chunks.map(c => c.question)).size, chunks.length, 'Distinct prompts');
  for (const chunk of chunks) {
    // Length is a regression guard, not a substitute for reviewing the single recall target.
    assert.ok(chunk.question.split(/\s+/).length <= 35, `Focused prompt: ${chunk.id}`);
    assert.ok(chunk.answer.split(/\s+/).length <= 40, `Concise answer: ${chunk.id}`);
    if (chunk.type === 'cloze') assert.equal((chunk.text.match(/\{\{blank\}\}/g) || []).length, 1);
    for (const source of chunk.source_ids) {
      assert.match(sources[source].accessed, /^\d{4}-\d{2}-\d{2}$/);
      assert.match(sources[source].url, /^https:\/\//);
    }
  }
  const dom = new JSDOM(fs.readFileSync(`${siteRoot}${topic.url}index.html`, 'utf8'), {runScripts: 'outside-only'});
  const {document, Event} = dom.window;
  assert.equal(document.querySelectorAll('.knowledge-chunk').length, chunks.length);
  assert.deepEqual([...document.querySelectorAll('.knowledge-chunk')].map(c => c.id), chunks.map(c => 'chunk-' + c.id), 'Rendered reading order preserves prerequisites');
  assert.equal(document.querySelectorAll('.knowledge-chunk details[open]').length, 0);
  assert.equal(document.querySelectorAll('.knowledge-chunk img').length, 1);
  assert.ok(!document.body.textContent.includes('@@citation:'));
  for (const chunk of chunks) {
    assert.ok(chunk.source_ids.length, `Missing source: ${chunk.id}`);
    const article = document.getElementById(`chunk-${chunk.id}`);
    assert.equal(article.querySelector('h2').textContent, chunk.question);
    assert.ok(article.querySelector('details p').textContent.includes(chunk.answer));
    for (const ref of chunk.source_ids) {
      assert.equal(citationCopy[`citation:${ref}:title`], translatedSources[ref].title);
      assert.equal(citationCopy[`citation:${ref}:locator`], translatedSources[ref].locator);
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
  query(locale === 'en' ? 'isotopes' : 'isótopos');
  assert.ok(visible().some(li => li.querySelector('#chunk-isotope')));
  assert.ok(visible().length < chunks.length);
  query(locale === 'en' ? 'reign-does-not-exist' : 'sin-coincidencia-inventada');
  assert.equal(visible().length, 0);
  document.querySelector('.knowledge-search-clear').click();
  assert.equal(visible().length, chunks.length);
  assert.equal(document.querySelectorAll('details[open]').length, 0, 'Searching never opens answers');
  dom.window.close();
}
console.log('Atomic Theory: bilingual coverage, sourced hidden answers, citations, and topic search pass.');

for (const file of ['AGENTS.md', 'CLAUDE.md', 'KNOWLEDGE.md']) assert.ok(!fs.existsSync(`${siteRoot}/${file}`), `${file} is development documentation, not published content`);
