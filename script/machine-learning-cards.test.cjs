const {loadCatalog} = require('./lib/knowledge_catalog.cjs');
// Built-page checks for the machine-learning-foundations cards. Requires jsdom and a built site.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const id = 'applied-sciences/artificial-intelligence/machine-learning-foundations';
const siteRoot = process.env.KNOWLEDGE_SITE_DIR || '_site';
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const sources = JSON.parse(fs.readFileSync('_data/knowledge_sources.yml', 'utf8').split('\n').slice(1).join('\n'));
const translations = read('_data/knowledge_sources_localized/es.json');
const copy = read('_data/site_copy/extra_es.json');
const search = fs.readFileSync('js/knowledge-topic-search.js', 'utf8');
let english;
for (const locale of ['en', 'es']) {
  const catalog = loadCatalog(locale);
  const topic = catalog.entries.find(e => e.id === id);
  const cards = topic.chunks;
  assert.equal(topic.parent_id, 'applied-sciences/artificial-intelligence');
  assert.ok(cards.length >= 126);
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length);
  assert.equal(new Set(cards.map(c => c.question)).size, cards.length);
  const structure = cards.map(c => [c.id, c.type, c.source_ids, c.prerequisite_ids]);
  if (english) assert.deepEqual(structure, english);
  english = structure;
  const seen = new Set();
  for (const card of cards) {
    assert.ok(Array.isArray(card.prerequisite_ids), card.id);
    for (const pre of card.prerequisite_ids) assert.ok(seen.has(pre), `${card.id} needs earlier ${pre}`);
    seen.add(card.id);
    assert.ok(card.source_ids.length, card.id);
    for (const source of card.source_ids) {
      assert.ok(sources[source] && translations[source], source);
      assert.match(sources[source].url, /^https?:\/\//);
      assert.match(sources[source].accessed, /^\d{4}-\d{2}-\d{2}$/);
      for (const field of ['title', 'locator']) assert.equal(copy[`citation:${source}:${field}`], translations[source][field]);
    }
    // Regression guards supplement editorial review; they do not prove recall quality.
    assert.ok(card.question.split(/\s+/).length <= 42, card.id);
    assert.ok(card.answer.split(/\s+/).length <= 42, card.id);
    if (card.type === 'cloze') assert.equal((card.text.match(/\{\{blank\}\}/g) || []).length, 1);
  }
  for (const core of ['machine-learning','supervised','unsupervised','self-supervised','reinforcement','gradient-descent','generalization','test-set','leakage','standardization','precision','recall','calibration','neural-network','distribution-shift']) assert.ok(seen.has(core), core);
  for (const [exercise, prerequisite] of [['loss-example','mean-squared-error'],['update-example','update-rule'],['one-hot-example','one-hot'],['scaling-example','standardization'],['precision-example','precision'],['recall-example','recall']]) {
    assert.ok(cards.find(c => c.id === exercise).prerequisite_ids.includes(prerequisite), exercise);
  }
  const learnerText = c => ['question','answer','term','text','alt'].map(k => c[k] || '').join(' ');
  for (const c of cards) {
    for (const token of learnerText(c).match(/\b[A-Z]{2,}\b/g) || []) assert.fail(`${c.id}: review unexplained acronym ${token}`);
    for (const field of ['question','answer']) {
      for (const sentence of c[field].split(/(?<=[.!?])\s+/)) assert.ok(sentence.split(/\s+/).length <= 25, `${c.id}: ${field} sentence too long`);
    }
  }
  const dom = new JSDOM(fs.readFileSync(`${siteRoot}${topic.url}index.html`, 'utf8'), {runScripts: 'outside-only'});
  const {document, Event} = dom.window;
  assert.deepEqual([...document.querySelectorAll('.knowledge-chunk')].map(c => c.id), cards.map(c => 'chunk-'+c.id));
  assert.equal(document.querySelectorAll('.knowledge-chunk details[open]').length, 0);
  assert.equal(document.querySelectorAll('.knowledge-chunk img').length, 0);
  assert.ok(!document.body.textContent.includes('@@citation:'));
  for (const card of cards) {
    const article = document.getElementById('chunk-'+card.id);
    assert.equal(article.querySelector('h2').textContent, card.question);
    assert.ok(article.querySelector('details p').textContent.includes(card.answer));
    for (const source of card.source_ids) {
      const link = article.querySelector(`details a[href="#reference-${source}"]`);
      assert.ok(link, `${card.id}: hidden numbered citation`);
      assert.match(link.textContent, /\d/);
      assert.ok(document.getElementById('reference-'+source));
    }
    if (card.type === 'image') {
      const img = article.querySelector('img');
      assert.equal(img.alt, card.alt);
      assert.equal(img.getAttribute('src'), (locale === 'es' ? '/img/es/knowledge/' : '/img/knowledge/') + card.image.split('/').pop());
      assert.ok(fs.existsSync(siteRoot+img.getAttribute('src')));
    }
  }
  dom.window.eval(search);
  const input = document.querySelector('input[type=search]');
  const query = value => {input.value = value; input.dispatchEvent(new Event('input'));};
  const visible = () => [...document.querySelectorAll('.knowledge-chunks > li')].filter(li => !li.hidden);
  query(locale === 'en' ? 'generalization' : 'generalizacion');
  assert.ok(visible().some(li => li.querySelector('#chunk-generalization')));
  assert.ok(visible().length < cards.length);
  query(locale === 'en' ? '0.9' : '0,9');
  assert.ok(visible().some(li => li.querySelector('#chunk-accuracy-example')));
  assert.equal(document.querySelectorAll('details[open]').length, 0);
  query('no-matching-distributed-card-xyz');
  assert.equal(visible().length, 0);
  document.querySelector('.knowledge-search-clear').click();
  assert.equal(visible().length, cards.length);
  const disclosure = document.querySelector('#chunk-test-set details');
  disclosure.open = true;
  query('0.9'); query('');
  assert.equal(disclosure.open, true, 'Filtering preserves user disclosure state');
  const parent = new JSDOM(fs.readFileSync(`${siteRoot}${topic.url.replace('machine-learning-foundations/','')}index.html`, 'utf8'));
  assert.ok(parent.window.document.querySelector(`.knowledge-card a[href="${topic.url}"]`));
  parent.window.close(); dom.window.close();
}
console.log('Machine Learning Foundations: bilingual prerequisites, source metadata, built cards, citations, navigation, and search pass.');
