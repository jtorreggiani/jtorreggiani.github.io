// Run after the Jekyll build with jsdom available on NODE_PATH.
const { JSDOM } = require('jsdom');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const code = readFileSync('js/knowledge-review.js', 'utf8');
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : e.name === 'index.html' ? [join(dir, e.name)] : []);
}
function open(file, stored, broken = false) {
  const dom = new JSDOM(readFileSync(file, 'utf8'), { url: 'https://example.test/' + file.replace('_site/', ''), runScripts: 'outside-only' });
  const w = dom.window;
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new w.Event('close')); };
  if (stored) Object.entries(stored).forEach(([key, value]) => w.localStorage.setItem(key, value));
  if (broken) Object.defineProperty(w, 'localStorage', { get() { throw new Error('Blocked'); } });
  w.eval(code);
  return dom;
}
let pages = 0, cards = 0;
for (const file of files('_site/knowledge').filter(file => file !== '_site/knowledge/index.html')) {
  const dom = open(file), d = dom.window.document;
  const launch = d.querySelector('#knowledge-review-launch');
  assert.equal(launch.hidden, false, file);
  assert.equal(launch.querySelector('[data-review-total], [data-review-storage]'), null);
  assert.ok(launch.parentElement.classList.contains('knowledge-header-grid'));
  d.querySelector('[data-review-start="all"]').click();
  const dialog = d.querySelector('dialog');
  const get = name => dialog.querySelector('[data-review-' + name + ']');
  const count = get('meter').max;
  assert.ok(count > 0, file);
  const expectedRecall = d.querySelectorAll('#main-content dt').length;
  let recalls = 0;
  const expectedExamples = d.querySelectorAll('#main-content details.problem-steps:not(:has(li))').length;
  const panel = d.querySelector('#review-details-panel');
  assert.equal(panel.hidden, true);
  get('details').click();
  assert.equal(panel.hidden, false);
  assert.equal(get('details').getAttribute('aria-expanded'), 'true');
  get('collapse').click();
  assert.equal(panel.hidden, true);
  assert.equal(get('details').getAttribute('aria-expanded'), 'false');
  for (let i = 0; i < count; i++) {
    if (!d.querySelector('.review-prompt-context')) recalls++;
    assert.equal(get('answer').hidden, true, file + ' starts with hidden answer');
    assert.equal(get('answer').textContent, '', 'answer is not inserted before reveal');
    assert.equal(get('mark').hidden, true);
    assert.equal(get('reveal').hidden, false);
    assert.ok(d.querySelector('#review-question').textContent.trim(), 'active recall prompt');
    if (file.includes('/formal-sciences/')) {
      assert.match(d.querySelector('#review-question').textContent, /\?|\[…\]/, 'question or cloze');
    }
    if (!get('reveal').hidden) {
      assert.equal(get('mark').disabled, true);
      get('reveal').click();
      assert.equal(get('answer').hidden, false);
    }
    get('next').click();
  }
  assert.equal(recalls, expectedRecall + expectedExamples, file + ' must include every recall item');
  assert.match(get('progress').textContent, /0 of .* reviewed/);
  get('prev').click();
  assert.equal(get('answer').hidden, true, 'revisiting hides the answer');
  assert.equal(get('answer').textContent, '');
  if (!get('reveal').hidden) get('reveal').click();
  get('mark').click();
  assert.match(get('progress').textContent, /1 of .* reviewed/);
  get('close').click();
  const stored = Object.fromEntries(Object.keys(dom.window.localStorage).map(k => [k, dom.window.localStorage.getItem(k)]));
  const reload = open(file, stored), rd = reload.window.document;
  assert.match(rd.querySelector('[data-review-total]').textContent, /^1 of /);
  if (count > 1) {
    rd.querySelector('[data-review-start="new"]').click();
    assert.equal(rd.querySelector('[data-review-meter]').max, count - 1);
  } else {
    rd.querySelector('[data-review-start="new"]').click();
    assert.equal(rd.querySelector('dialog').open, true);
    assert.equal(rd.querySelector('#review-question').textContent, 'All caught up');
    assert.equal(rd.querySelector('[data-review-restart]').textContent, 'Review all cards');
    rd.querySelector('[data-review-restart]').click();
    assert.equal(rd.querySelector('[data-review-meter]').max, count);
    assert.equal(rd.querySelector('[data-review-answer]').hidden, true);
  }
  reload.window.close(); dom.window.close(); pages++; cards += count;
}
{
  const dom = open('_site/knowledge/formal-sciences/index.html');
  const d = dom.window.document;
  const click = name => d.querySelector('[data-review-' + name + ']').click();
  d.querySelector('[data-review-start="new"]').click();
  const count = d.querySelector('[data-review-meter]').max;
  // Collect records, then change browser storage as if another tab reviewed them.
  for (let i = 0; i < count; i++) { click('reveal'); click('mark'); }
  const key = dom.window.localStorage.key(0);
  const saved = dom.window.localStorage.getItem(key);
  click('close');
  dom.window.localStorage.removeItem(key);
  d.querySelector('[data-review-start="new"]').click();
  assert.equal(d.querySelector('[data-review-meter]').max, count);
  assert.equal(d.querySelector('[data-review-reveal]').hidden, false);
  click('close');
  dom.window.localStorage.setItem(key, saved);
  d.querySelector('[data-review-start="new"]').click();
  assert.equal(d.querySelector('dialog').open, true);
  assert.equal(d.querySelector('#review-question').textContent, 'All caught up');
  assert.equal(d.querySelector('[data-review-reveal]').hidden, true);
  click('restart');
  assert.equal(d.querySelector('[data-review-meter]').max, count);
  assert.equal(d.querySelector('[data-review-answer]').hidden, true);
  dom.window.close();
}
for (const broken of [true, false]) {
  const file = '_site/knowledge/formal-sciences/index.html';
  const key = 'knowledge-review:v1:/knowledge/formal-sciences/';
  const dom = open(file, broken ? null : { [key]: '{bad json' }, broken);
  assert.equal(dom.window.document.querySelector('#knowledge-review-launch').hidden, false);
  dom.window.close();
}
console.log(`Verified ${pages} pages and ${cards} cards: recall coverage, active prompts, hidden answers, reveal, skip, completion, persistence, unreviewed queues, unavailable/malformed storage.`);
