// Built-page checks for the Linear Algebra cards. Requires jsdom and a built site.
const { loadCatalog } = require('./lib/knowledge_catalog.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');

const id = 'formal-sciences/mathematics/linear-algebra';
const siteRoot = process.env.KNOWLEDGE_SITE_DIR || '_site';
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const sources = JSON.parse(fs.readFileSync('_data/knowledge_sources.yml', 'utf8').split('\n').slice(1).join('\n'));
const translations = read('_data/knowledge_sources_localized/es.json');
const copy = read('_data/site_copy/extra_es.json');
const search = fs.readFileSync('js/knowledge-topic-search.js', 'utf8');

// Exercises must follow the card that introduces the method they use.
const sequenced = [
  ['combination-diagram', 'linear-combination-example'],
  ['matrix-vector-example', 'matrix-vector-product'],
  ['parametric-example', 'parametric-form'],
  ['coordinates-example', 'coordinates-term'],
  ['rank-example', 'rank-theorem'],
  ['shear-diagram', 'standard-matrix'],
  ['matrix-product-example', 'matrix-product-entry'],
  ['inverse-2x2-example', 'inverse-2x2'],
  ['determinant-3x3-example', 'cofactor-expansion'],
  ['area-diagram', 'determinant-area'],
  ['eigenvalue-example', 'characteristic-polynomial-term'],
  ['eigenvector-example', 'eigenspace-term'],
  ['steady-state-example', 'steady-state'],
  ['projection-example', 'projection-line'],
  ['projection-diagram', 'projection-example'],
  ['least-squares-example', 'normal-equations'],
  ['svd', 'singular-values'],
];
const core = ['vector-term', 'span-term', 'linear-equation', 'matrix-term', 'row-operations',
  'null-space', 'column-space', 'independence-term', 'basis-term', 'dimension-term', 'rank-term',
  'linear-transformation-term', 'matrix-product-definition', 'inverse-term', 'determinant-term',
  'eigenvector-term', 'diagonalizable-term', 'dot-product-term', 'orthogonal-term',
  'projection-line', 'normal-equations', 'symmetric-term', 'svd'];

let english;
for (const locale of ['en', 'es']) {
  const catalog = loadCatalog(locale);
  const topic = catalog.entries.find(e => e.id === id);
  const cards = topic.chunks;
  assert.equal(topic.parent_id, 'formal-sciences/mathematics');
  assert.ok(cards.length >= 198, `card count ${cards.length}`);
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length);
  assert.equal(new Set(cards.map(c => c.question)).size, cards.length);

  const structure = cards.map(c => [c.id, c.type, c.source_ids, c.prerequisite_ids]);
  if (english) assert.deepEqual(structure, english, 'English and Spanish placements must match');
  english = structure;

  const seen = new Set();
  for (const card of cards) {
    for (const pre of card.prerequisite_ids) assert.ok(seen.has(pre), `${card.id} needs earlier ${pre}`);
    seen.add(card.id);
    assert.ok(card.source_ids.length, card.id);
    for (const source of card.source_ids) {
      assert.ok(sources[source] && translations[source], source);
      assert.match(sources[source].url, /^https?:\/\//);
      assert.match(sources[source].accessed, /^\d{4}-\d{2}-\d{2}$/);
      for (const field of ['title', 'locator']) {
        assert.equal(copy[`citation:${source}:${field}`], translations[source][field], `${source}.${field}`);
      }
    }
    // Regression guards supplement editorial review; they do not prove recall quality.
    assert.ok(card.question.split(/\s+/).length <= 42, card.id);
    assert.ok(card.answer.split(/\s+/).length <= 42, card.id);
    for (const field of ['question', 'answer']) {
      for (const sentence of card[field].split(/(?<=[.!?])\s+/)) {
        assert.ok(sentence.split(/\s+/).length <= 25, `${card.id}: ${field} sentence too long`);
      }
    }
    assert.ok(!/\$|\\\(|\\frac|\\begin/.test(card.answer + card.question), `${card.id}: unrendered LaTeX`);
    if (card.type === 'cloze') assert.equal((card.text.match(/\{\{blank\}\}/g) || []).length, 1);
    if (card.type === 'term') assert.ok(card.term && card.term.length, card.id);
  }
  for (const key of core.concat(['equation', 'variable', 'equation-solution'])) assert.ok(seen.has(key), `missing core card ${key}`);
  for (const [exercise, prerequisite] of sequenced) {
    const card = cards.find(c => c.id === exercise);
    assert.ok(card, exercise);
    assert.ok(card.prerequisite_ids.includes(prerequisite), `${exercise} must require ${prerequisite}`);
  }
  // Alt text has to describe the figure without naming the hidden conclusion.
  for (const card of cards.filter(c => c.type === 'image')) {
    assert.ok(card.alt.length > 60, `${card.id}: alt text too thin`);
    assert.ok(!card.alt.includes(card.answer.split('.')[0]), `${card.id}: alt text reveals the answer`);
  }

  const dom = new JSDOM(fs.readFileSync(`${siteRoot}${topic.url}index.html`, 'utf8'), { runScripts: 'outside-only' });
  const { document, Event } = dom.window;
  assert.deepEqual([...document.querySelectorAll('.knowledge-chunk')].map(c => c.id), cards.map(c => 'chunk-' + c.id));
  assert.equal(document.querySelectorAll('.knowledge-chunk details[open]').length, 0, 'answers start hidden');
  assert.ok(!document.body.textContent.includes('@@citation:'));
  assert.equal(document.querySelectorAll('.knowledge-chunk img').length, 4);

  for (const card of cards) {
    const article = document.getElementById('chunk-' + card.id);
    assert.equal(article.querySelector('h2').textContent, card.question);
    assert.ok(article.querySelector('details p').textContent.includes(card.answer), card.id);
    for (const source of card.source_ids) {
      const link = article.querySelector(`details a[href="#reference-${source}"]`);
      assert.ok(link, `${card.id}: hidden numbered citation`);
      assert.match(link.textContent, /\d/);
      assert.ok(document.getElementById('reference-' + source));
    }
    if (card.type === 'image') {
      const img = article.querySelector('img');
      assert.equal(img.alt, card.alt);
      const expected = (locale === 'es' ? '/img/es/knowledge/' : '/img/knowledge/') + card.image.split('/').pop();
      assert.equal(img.getAttribute('src'), expected);
      assert.ok(fs.existsSync(siteRoot + expected), expected);
    }
  }

  dom.window.eval(search);
  const input = document.querySelector('input[type=search]');
  const query = value => { input.value = value; input.dispatchEvent(new Event('input')); };
  const visible = () => [...document.querySelectorAll('.knowledge-chunks > li')].filter(li => !li.hidden);

  query(locale === 'en' ? 'eigenvalue' : 'valor propio');
  assert.ok(visible().some(li => li.querySelector('#chunk-eigenvalue-term')), 'term search');
  assert.ok(visible().length < cards.length);
  query('(4, 2)');  // hidden inside the projection diagram's answer
  assert.ok(visible().some(li => li.querySelector('#chunk-projection-diagram')), 'answers are searchable');
  assert.equal(document.querySelectorAll('details[open]').length, 0, 'results never reveal answers');
  query('no-matching-linear-algebra-card-xyz');
  assert.equal(visible().length, 0);
  document.querySelector('.knowledge-search-clear').click();
  assert.equal(visible().length, cards.length);

  const disclosure = document.querySelector('#chunk-rank-term details');
  disclosure.open = true;
  query('rank'); query('');
  assert.equal(disclosure.open, true, 'filtering preserves disclosure state');

  const parent = new JSDOM(fs.readFileSync(`${siteRoot}${topic.url.replace('linear-algebra/', '')}index.html`, 'utf8'));
  assert.ok(parent.window.document.querySelector(`.knowledge-card a[href="${topic.url}"]`), 'subject page links the topic');
  parent.window.close();
  dom.window.close();
}
console.log('Linear Algebra: bilingual prerequisites, source metadata, built cards, diagrams, citations, navigation, and search pass.');
