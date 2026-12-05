// NODE_PATH=/path/to/node_modules node script/knowledge-citations.test.cjs [--strict] [site-dir]
// Structural coverage is distinct from editorial support. --strict fails on any pending citation.
const { JSDOM } = require('jsdom');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const root = process.argv.slice(2).find(a => !a.startsWith('--')) || '_site';
const sources = JSON.parse(readFileSync('_data/knowledge_sources.yml', 'utf8').replace(/^#.*\n/, ''));
const reviewCode = readFileSync('js/knowledge-review.js', 'utf8');
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : e.name === 'index.html' ? [join(dir, e.name)] : []);
}
let pages = 0, cited = 0, pending = 0, answers = 0, eligible = 0;
for (const file of [...files(join(root, 'knowledge')), ...files(join(root, 'es/knowledge'))]) {
  const dom = new JSDOM(readFileSync(file, 'utf8'), { url: 'https://example.test/' + file, runScripts: 'outside-only' });
  const d = dom.window.document, main = d.querySelector('main');
  if (!main || d.querySelector('meta[http-equiv="refresh"]')) { dom.window.close(); continue; }
  pages++;
  // The index is a site guide, not a collection of sourced recall material.
  if ([join(root, 'knowledge', 'index.html'), join(root, 'es/knowledge', 'index.html')].includes(file)) {
    assert.equal(main.querySelector('.knowledge-citation[data-citation-status="needed"]'), null,
      'The knowledge index must not display pending citation labels');
    assert.equal(d.querySelector('#knowledge-review-launch'), null,
      'The site guide must not offer recall review');
    if (process.argv.includes('--production')) {
      assert.equal(d.querySelector('script[src$="/js/knowledge-review.js"]'), null,
        'Production must not load usage tracking on the index');
    }
    dom.window.close();
    continue;
  }
  const numberedSources = new Map();
  assert.ok(!main.innerHTML.includes('@@citation:'), file + ': unresolved citation number');
  for (const citation of main.querySelectorAll('.knowledge-citation')) {
    assert.ok(['cited', 'needed'].includes(citation.dataset.citationStatus), file);
    if (citation.dataset.citationStatus === 'needed') {
      assert.ok(citation.hidden, file + ': missing references must be hidden');
      assert.equal(citation.textContent.trim(), '', file + ': missing references must have no visible label');
      pending++;
      continue;
    }
    cited++;
    const links = citation.querySelectorAll('a[data-source-id]');
    assert.ok(links.length, file + ' has no source link');
    for (const a of links) {
      const source = sources[a.dataset.sourceId];
      assert.ok(source, 'Unknown source: ' + a.dataset.sourceId);
      for (const field of ['title', 'author', 'work', 'publisher', 'locator', 'url', 'accessed']) assert.ok(source[field], `${a.dataset.sourceId}: missing ${field}`);
      assert.match(source.url, /^https?:\/\//);
      const id = a.dataset.sourceId;
      if (!numberedSources.has(id)) numberedSources.set(id, numberedSources.size + 1);
      const number = numberedSources.get(id);
      assert.equal(a.textContent, `[${number}]`, file + ': citation follows first-use order');
      assert.equal(a.getAttribute('href'), '#reference-' + id);
      const entry = d.getElementById('reference-' + id);
      assert.ok(entry, file + ': missing bibliography entry');
      assert.equal(entry.dataset.referenceNumber, String(number));
      assert.equal(entry.querySelector('a.reference-source').getAttribute('href'), source.url);
      assert.ok(citation.compareDocumentPosition(entry) & 4, file + ': references follow the text');
    }
  }
  assert.equal(main.querySelectorAll('.reference-list li').length, numberedSources.size,
    file + ': repeated citations share one bibliography entry');
  assert.equal(main.querySelector('.citation-label'), null, file + ': no full inline reference labels');
  let expectedCards = 0;
  for (const unit of main.querySelectorAll('dd, details.problem-steps')) {
    answers++;
    const refs = unit.querySelectorAll('.knowledge-citation');
    assert.ok(refs.length, file + ': answer/solution has no citation or explicit pending marker: ' + unit.textContent.slice(0,90));
    if ([...refs].every(ref => ref.dataset.citationStatus === 'cited')) {
      eligible++;
      expectedCards += unit.matches('dd') ? 1 : unit.querySelectorAll('li').length || 1;
    }
  }
  const launch = d.querySelector('#knowledge-review-launch');
  if (process.argv.includes('--production')) {
    assert.equal(launch, null, file + ': production must not offer review');
    assert.equal(d.querySelector('script[src$="/js/knowledge-review.js"]'), null, file + ': production must not load usage tracking');
  }
  if (launch) {
    dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; };
    dom.window.HTMLElement.prototype.scrollIntoView = function () {};
    dom.window.eval(reviewCode);
    assert.equal(launch.hidden, expectedCards === 0, file + ': review availability follows citations');
    for (const dd of main.querySelectorAll('dd')) {
      const isCited = [...dd.querySelectorAll('.knowledge-citation')].every(c => c.dataset.citationStatus === 'cited');
      assert.equal(!!dd.previousElementSibling.querySelector('.item-trigger'), isCited, file + ': uncited answer must not open a review card');
    }
    if (expectedCards) {
      d.querySelector('[data-review-start="all"]').click();
      assert.equal(d.querySelector('[data-review-meter]').max, expectedCards, file + ': citation-qualified queue');
      assert.ok(d.querySelector('[data-review-sources] a[data-source-id]'), 'active card carries its actual reference');
    }
  }
  // Prose must not silently escape coverage. Navigation, authored questions,
  // bibliography, and site furniture are not independent factual answers.
  for (const p of main.querySelectorAll('.topic-notes p, #definition p')) {
    if (p.closest('.source-list, .note-method, .topic-continuation, nav, aside, .problem-steps') ||
        p.matches('.note-method, .problem-ask, .problem-drills, .section-lead, .topic-step, .learning-path-requires')) continue;
    assert.ok(p.querySelector('.knowledge-citation'), file + ': prose lacks citation status: ' + p.textContent.slice(0,90));
  }
  dom.window.close();
}
console.log(`${pages} pages: ${cited} explicit citations; ${pending} citation-needed markers. ${eligible}/${answers} answers or complete solutions have references.`);
if (process.argv.includes('--strict')) assert.equal(pending, 0, 'Full sourcing is unfinished; resolve citation-needed markers.');
