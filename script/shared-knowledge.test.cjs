const assert = require('node:assert/strict');
const fs = require('node:fs');
const {JSDOM} = require('jsdom');
const {loadCatalog} = require('./lib/knowledge_catalog.cjs');
const site = process.env.KNOWLEDGE_SITE_DIR || '_site';
const history = fs.readFileSync('js/knowledge-practice-history.js', 'utf8');
const search = fs.readFileSync('js/knowledge-search.js', 'utf8');
for (const locale of ['en','es']) {
  const catalog = loadCatalog(locale);
  const topics = catalog.entries.filter(t => t.kind === 'topic' && t.chunks.length);
  for (const topic of topics) {
    const dom = new JSDOM(fs.readFileSync(`${site}${topic.url}index.html`, 'utf8'));
    for (const chunk of topic.chunks) {
      const card = dom.window.document.getElementById('chunk-'+chunk.id);
      assert.equal(card.dataset.canonicalId, chunk.canonical_id);
      assert.equal(card.querySelector('h2').textContent, chunk.question);
      assert.equal(card.querySelector('[data-answer-text]').textContent, chunk.answer);
      assert.deepEqual(JSON.parse(card.dataset.reviewAliases), chunk.review_aliases);
      assert.equal(card.querySelector('details').open, false);
    }
    dom.window.close();
  }
  const ai = topics.find(t => t.id.endsWith('/what-ai-is'));
  const ml = topics.find(t => t.id.endsWith('/machine-learning-foundations'));
  const create = topic => {
    const dom = new JSDOM(fs.readFileSync(`${site}${topic.url}index.html`, 'utf8'), {runScripts:'outside-only', url:'http://localhost:4077'+topic.url});
    dom.window.HTMLDialogElement.prototype.showModal = function () {this.open = true;};
    dom.window.eval(history);
    return dom;
  };
  const first = create(ai);
  const base = {card:'chunk-overfitting', mode:'recall', text:'My answer', outcome:'checked', updatedAt:new Date().toISOString(), startedAt:new Date().toISOString(), elapsedMs:1000, wpm:30, accuracy:50};
  // A real old record without canonical identity, from another topic.
  const legacy = {...base, id:'old', topic:ai.id, locale};
  first.window.localStorage.setItem('knowledge-practice-history-v1', JSON.stringify([legacy]));
  first.window.knowledgePracticeHistory.save({...base, id:'new'});
  const stored = first.window.localStorage.getItem('knowledge-practice-history-v1');
  assert.equal(JSON.parse(stored)[1].canonicalId, 'ml-overfitting');
  const second = create(ml);
  second.window.localStorage.setItem('knowledge-practice-history-v1', stored);
  second.window.document.querySelector('#chunk-overfitting .knowledge-history-button').click();
  assert.equal(second.window.document.querySelectorAll('.knowledge-history-list > li').length, 2, 'Shared history includes current and legacy attempts from another topic');
  second.window.document.documentElement.lang = locale === 'en' ? 'es' : 'en';
  second.window.dispatchEvent(new second.window.Event('storage'));
  assert.equal(second.window.document.querySelectorAll('.knowledge-history-list > li').length, 0, 'Language histories stay separate');
  first.window.close(); second.window.close();

  const prefix = locale === 'es' ? '/es' : '';
  for (const scope of ['', '/applied-sciences/artificial-intelligence']) {
    const dom = new JSDOM(fs.readFileSync(`${site}${prefix}/knowledge${scope}/index.html`, 'utf8'), {runScripts:'outside-only'});
    const script = dom.window.document.createElement('script');
    script.dataset.baseurl = '';
    Object.defineProperty(dom.window.document, 'currentScript', {value:script});
    dom.window.eval(search);
    const input = dom.window.document.querySelector('input');
    input.value = locale === 'en' ? 'What is overfitting?' : catalog.entries.find(t => t.id === ai.id).chunks.find(c => c.id === 'overfitting').question;
    input.dispatchEvent(new dom.window.Event('input'));
    const links = [...dom.window.document.querySelectorAll('#knowledge-grid a')].filter(a => a.getAttribute('href').endsWith('#chunk-overfitting'));
    assert.equal(links.length, 1, 'One search result per shared concept');
    dom.window.close();
  }
}
console.log('Shared chunks: bilingual rendering/anchors, one search result, cross-topic history, legacy records and locale isolation pass.');
