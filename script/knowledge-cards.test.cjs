const {loadCatalog} = require('./lib/knowledge_catalog.cjs');
// Exercise the shared behavior independently of Jekyll and individual topics.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const behavior = fs.readFileSync('js/knowledge-cards.js', 'utf8');
const history = fs.readFileSync('js/knowledge-practice-history.js', 'utf8');
const search = fs.readFileSync('js/knowledge-topic-search.js', 'utf8');
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
(async () => {
  for (const locale of ['en', 'es']) {
    const catalog = loadCatalog(locale);
    const answer = locale === 'en' ? 'A model learns from data.' : 'Un modelo aprende de datos.';
    const records = [
      ['sentence', 'question', answer],
      ['accent', 'term', locale === 'en' ? 'It’s a useful model.' : 'La información está aquí.'],
      ['short', 'question', '42'],
      ['cloze', 'cloze', 'model'],
      ['diagram', 'image', 'This diagram shows a model.']
    ];
    const html = `<html lang="${locale}"><div data-topic-id="test/topic" data-topic-search data-count-label="{count} results">
      <div class="knowledge-search" hidden><input type="search"><button class="knowledge-search-clear">Clear</button></div>
      <label hidden><select data-answer-visibility><option value="hidden">Hide</option><option value="shown">Show</option></select></label>
      <script type="application/json" data-practice-copy>${JSON.stringify(catalog.practice)}</script>
      <p role="status"></p><ol class="knowledge-chunks">${records.map(([id,type,text]) => `<li><article class="knowledge-chunk" id="chunk-${id}" data-chunk-type="${type}" data-chunk-label="${type}" tabindex="-1">
      <details><summary><h2>Question about ${id}?</h2>${type === 'image' ? '<img alt="diagram of a model">' : ''}</summary>
      <p class="knowledge-answer-copy"><span data-answer-text>${escape(text)}</span> <a href="#reference-test">[1]</a></p></details></article></li>`).join('')}</ol><p data-search-empty hidden></p></div>`;
    const dom = new JSDOM(html, {runScripts:'outside-only', pretendToBeVisual:true, url:'http://localhost:4077/knowledge/test/'});
    const {document, Event, KeyboardEvent, CompositionEvent} = dom.window;
    const tick = () => new Promise(resolve => dom.window.setTimeout(resolve, 30));
    dom.window.eval(search); dom.window.eval(history); dom.window.eval(behavior);
    const saved = () => JSON.parse(dom.window.localStorage.getItem('knowledge-practice-history-v1') || '[]');
    const card = document.querySelector('#chunk-sentence');
    const details = card.querySelector('details');
    const recall = card.querySelector('.knowledge-recall textarea');
    const guided = card.querySelector('.knowledge-guided-input');
    const comparison = card.querySelector('.knowledge-comparison');
    const control = document.querySelector('[data-answer-visibility]');
    const type = (input, value) => {input.value = value; input.setSelectionRange(value.length, value.length); input.dispatchEvent(new Event('input', {bubbles:true}));};
    assert.equal(details.open, false);
    assert.equal(card.querySelector('.knowledge-recall').hidden, false);
    assert.equal(control.closest('label').hidden, false);
    assert.equal(document.querySelector('#chunk-short textarea'), null);
    assert.equal(document.querySelector('#chunk-cloze textarea'), null);
    assert.ok(document.querySelector('#chunk-diagram textarea'));
    recall.click(); assert.equal(details.open, false, 'Typing does not reveal');
    const attempt = answer.replace('model', 'modl');
    type(recall, attempt);
    assert.equal(comparison.hidden, true, 'No comparison or correctness hints while recalling');
    assert.equal(recall.hasAttribute('aria-invalid'), false);
    assert.equal(card.querySelector('.knowledge-compared-text').textContent, '');
    assert.equal(saved()[0].outcome, 'in-progress');
    assert.equal(saved()[0].accuracy, null);
    card.click(); await tick();
    assert.equal(saved()[0].outcome, 'checked');
    assert.ok(saved()[0].accuracy > 90 && saved()[0].accuracy < 100);
    assert.equal(saved()[0].topic, 'test/topic');
    assert.equal(saved()[0].locale, locale);
    assert.ok(saved()[0].elapsedMs >= 0);
    assert.ok(Number.isFinite(saved()[0].wpm));
    assert.ok(!Number.isNaN(Date.parse(saved()[0].startedAt)));
    assert.equal(details.open, true);
    assert.equal(comparison.hidden, false);
    assert.equal(card.querySelector('.knowledge-recall').hidden, true);
    assert.equal(card.querySelector('.knowledge-compare-missing').textContent, 'e');
    assert.equal(card.querySelectorAll('.knowledge-compare-incorrect').length, 0, 'An omission does not shift all remaining matches');
    assert.equal(control.value, 'hidden', 'Individual cards do not change the global control');
    guided.click(); assert.equal(details.open, true);
    type(guided, 'Z');
    assert.equal(guided.value, '', 'Wrong first character cannot advance');
    assert.equal(guided.getAttribute('aria-invalid'), 'true');
    type(guided, answer.slice(0, 4));
    assert.equal(card.querySelector('.knowledge-typed-correct').textContent, answer.slice(0, 4));
    type(guided, answer.slice(0, 4)+'Z');
    assert.equal(guided.value, answer.slice(0, 4));
    type(guided, answer.slice(0, 2));
    assert.equal(card.querySelector('.knowledge-typed-correct').textContent, answer.slice(0, 2), 'Backspace can undo progress');
    type(guided, answer);
    assert.ok(card.querySelector('.knowledge-typing-surface').classList.contains('is-complete'));
    assert.equal(card.querySelector('.knowledge-guided [role=status]').textContent, catalog.practice.complete);
    const guidedRecord = saved().find(record => record.mode === 'guided');
    assert.equal(guidedRecord.outcome, 'completed');
    assert.equal(guidedRecord.errors, 2);
    assert.ok(guidedRecord.accuracy < 100, 'Rejected errors survive completion');
    const count = saved().length;
    card.click(); await tick(); card.click(); await tick();
    assert.equal(saved().length, count, 'Unchanged recall is not checked twice');
    card.querySelector('.knowledge-practice-restart').click();
    assert.equal(guided.value, ''); assert.equal(document.activeElement, guided); assert.equal(details.open, true);
    const citation = card.querySelector('a');
    citation.addEventListener('click', e => e.preventDefault()); citation.click();
    assert.equal(details.open, true, 'Citations do not hide the answer');

    const accent = document.querySelector('#chunk-accent');
    accent.click(); await tick();
    const accentInput = accent.querySelector('.knowledge-guided-input');
    const equivalent = locale === 'en' ? "It's a useful model." : 'La información está aquí.'.normalize('NFD');
    accentInput.dispatchEvent(new CompositionEvent('compositionstart'));
    type(accentInput, equivalent);
    assert.equal(accentInput.value, equivalent, 'Do not interrupt composition');
    accentInput.dispatchEvent(new CompositionEvent('compositionend'));
    assert.ok(accent.querySelector('.is-complete'), 'Canonical accents and keyboard apostrophes match');

    const query = document.querySelector('input[type=search]');
    type(query, 'short');
    control.value = 'shown'; control.dispatchEvent(new Event('change')); await tick();
    assert.equal(document.querySelectorAll('details[open]').length, records.length, 'Show all includes filtered-out cards');
    card.click(); await tick();
    assert.equal(details.open, false);
    assert.equal(control.value, 'shown', 'Individual overrides also preserve Show all');
    control.value = 'hidden'; control.dispatchEvent(new Event('change')); await tick();
    assert.equal(document.querySelectorAll('details[open]').length, 0);
    assert.equal(recall.value, attempt, 'Global controls preserve attempts');
    document.querySelector('.knowledge-search-clear').click();
    assert.equal(recall.value, attempt);
    type(recall, '<img src=x onerror=alert(1)>');
    card.click(); await tick();
    assert.equal(comparison.querySelector('img'), null, 'Attempts are rendered as text');
    assert.ok(card.querySelectorAll('.knowledge-compare-incorrect').length > 0);
    type(query, 'onerror');
    assert.equal([...document.querySelectorAll('.knowledge-chunks > li')].filter(li => !li.hidden).length, 0, 'Attempts are never indexed by search');
    document.querySelector('.knowledge-search-clear').click();
    card.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    assert.equal(details.open, false, 'Keyboard activation of a focused anchor target works');
    const persisted = dom.window.localStorage.getItem('knowledge-practice-history-v1');
    const reload = new JSDOM(html, {runScripts:'outside-only', url:'http://localhost:4077/knowledge/test/'});
    reload.window.localStorage.setItem('knowledge-practice-history-v1', persisted);
    reload.window.eval(history);
    assert.equal(reload.window.document.querySelector('[data-topic-search] > details'), null);
    const drawer = reload.window.document.querySelector('dialog');
    drawer.showModal = () => { drawer.open = true; };
    reload.window.document.querySelector('#chunk-sentence .knowledge-history-button').click();
    assert.ok(drawer.querySelector('li'));
    reload.window.localStorage.setItem('knowledge-practice-history-v1', '{broken');
    reload.window.document.querySelector('#chunk-sentence .knowledge-history-button').click();
    assert.match(drawer.querySelector('[role=status]').textContent, locale === 'es' ? /No se pudo/ : /could not/);
    reload.window.close();
    const production = new JSDOM(html, {runScripts:'outside-only', url:'https://joetorreggiani.com/knowledge/test/'});
    production.window.eval(history);
    assert.equal(production.window.knowledgePracticeHistory, undefined);
    assert.equal(production.window.localStorage.length, 0);
    production.window.close();
    dom.window.close();
  }
  console.log('Knowledge cards: blind recall, aligned comparison, strict guided typing, composition, controls, search isolation, and safe text pass in both languages.');
})().catch(error => {console.error(error);process.exitCode=1;});
