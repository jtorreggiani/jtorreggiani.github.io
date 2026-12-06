const siteRoot = process.env.KNOWLEDGE_SITE_DIR || '_site';
const {loadCatalog} = require('./lib/knowledge_catalog.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const id = 'humanities/philosophy/critical-thinking';
const sources = JSON.parse(fs.readFileSync('_data/knowledge_sources.yml', 'utf8').split('\n').slice(1).join('\n'));
const translatedSources = JSON.parse(fs.readFileSync('_data/knowledge_sources_localized/es.json'));
const search = fs.readFileSync('js/knowledge-topic-search.js', 'utf8');
let original;
for (const locale of ['en', 'es']) {
  const topic = loadCatalog(locale).entries.find(e => e.id === id);
  const chunks = topic.chunks;
  assert.ok(chunks.length >= 140, 'Broad curriculum remains available');
  assert.equal(new Set(chunks.map(c => c.id)).size, chunks.length);
  if (original) assert.deepEqual(chunks.map(c => [c.id, c.type, c.source_ids]), original.map(c => [c.id, c.type, c.source_ids]));
  original = chunks;
  for (const region of ['ambiguity', 'bridge-premise', 'validity', 'abduction', 'lateral-reading', 'straw-man', 'base-rate-example', 'random-assignment', 'counterfactual', 'confirmation-bias', 'expected-value', 'is-ought', 'preregistration']) {
    assert.ok(chunks.some(c => c.id === region), `Curriculum coverage: ${region}`);
  }
  const dom = new JSDOM(fs.readFileSync(`${siteRoot}${topic.url}index.html`, 'utf8'), {runScripts: 'outside-only'});
  const {document, Event} = dom.window;
  assert.equal(document.querySelectorAll('.knowledge-chunk').length, chunks.length);
  assert.equal(document.querySelectorAll('.knowledge-chunk details[open]').length, 0);
  assert.equal(document.querySelectorAll('.knowledge-chunk img').length, 4);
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
  query(locale === 'en' ? 'confirmation' : 'confirmacion');
  assert.ok(visible().some(li => li.querySelector('#chunk-confirmation-bias')));
  assert.ok(visible().length < chunks.length);
  query(locale === 'en' ? 'reign-does-not-exist' : 'sin-coincidencia-inventada');
  assert.equal(visible().length, 0);
  document.querySelector('.knowledge-search-clear').click();
  assert.equal(visible().length, chunks.length);
  assert.equal(document.querySelectorAll('details[open]').length, 0, 'Searching never opens answers');
  dom.window.close();
}
console.log('Critical Thinking: bilingual coverage, sourced hidden answers, images, citations, and topic search pass.');

// Independently compute the answers to the authored numerical exercises.
const topic = loadCatalog('en').entries.find(e => e.id === id);
const answer = key => topic.chunks.find(c => c.id === key).answer;
const sample = [2, 3, 3, 4, 38];
const mean = sample.reduce((sum, n) => sum + n, 0) / sample.length;
assert.ok(answer('mean-median').includes(`mean is ${mean}`));
assert.ok(answer('mean-median').includes(`median is ${sample[2]}`));
const alarms = 9 + 99;
assert.ok(answer('base-rate-example').includes(`9 of ${alarms}`));
assert.ok(answer('alarm-table-image').includes(`${(100 * 9 / alarms).toFixed(1)}%`));
const increase = (105 - 100) / 100 * 100;
assert.ok(answer('truncated-chart-image').includes(`${increase}%`));
assert.ok(answer('percentage-points').includes(`${(4 - 2) / 4 * 100}%`));
assert.ok(answer('expected-example').includes(`= ${0.25 * 12 + 0.75 * -4} points`));
console.log('Numerical exercises: mean, median, base rates, chart scale, relative change, and expected value pass.');
