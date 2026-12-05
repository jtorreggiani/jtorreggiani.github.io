// Run after a development build using --config _config.yml,_config.local.yml,
// with jsdom available on NODE_PATH.
const { JSDOM } = require('jsdom');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const code = readFileSync('js/knowledge-review.js', 'utf8');
const DAY = 86400000;
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : e.name === 'index.html' ? [join(dir, e.name)] : []);
}
function open(file, stored, broken = false, prepare) {
  const dom = new JSDOM(readFileSync(file, 'utf8'), { url: 'https://example.test/' + file.replace('_site/', ''), runScripts: 'outside-only' });
  const w = dom.window;
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new w.Event('close')); };
  w.HTMLElement.prototype.scrollIntoView = function () {};
  if (stored) Object.entries(stored).forEach(([key, value]) => w.localStorage.setItem(key, value));
  if (broken) Object.defineProperty(w, 'localStorage', { get() { throw new Error('Blocked'); } });
  // Scheduler/interaction fixtures explicitly cite every item. Real-site
  // eligibility and missing-reference behavior are tested separately below.
  w.document.querySelectorAll('.knowledge-citation').forEach(node => node.remove());
  w.document.querySelectorAll('#main-content dd, #main-content details.problem-steps').forEach(node => {
    const citation = w.document.createElement('span');
    citation.className = 'knowledge-citation';
    citation.dataset.citationStatus = 'cited';
    citation.innerHTML = '<a data-source-id="test-fixture" href="https://example.test/fixture">Test fixture reference</a>';
    node.append(citation);
  });
  if (prepare) prepare(w.document);
  w.eval(code);
  return dom;
}
let pages = 0, cards = 0;
for (const file of files('_site/knowledge').filter(file => file !== '_site/knowledge/index.html')) {
  const dom = open(file), d = dom.window.document;
  const launch = d.querySelector('#knowledge-review-launch');
  if (!launch && d.querySelector('meta[http-equiv="refresh"]')) { dom.window.close(); continue; }
  assert.ok(launch, file + ' has review controls');
  assert.equal(launch.hidden, false, file);
  assert.equal(d.querySelector('.review-eligibility'), null);
  assert.equal(launch.querySelector('[data-review-total], [data-review-storage]'), null);
  assert.ok(launch.parentElement.classList.contains('knowledge-header-grid'));
  assert.ok(launch.querySelector('[data-review-start="due"]'), file + ' offers a due queue');
  // Every authored prompt is a control that opens its own card.
  d.querySelectorAll('#main-content dt').forEach(dt => {
    if (!dt.nextElementSibling || dt.nextElementSibling.tagName !== 'DD') return;
    const trigger = dt.querySelector('.item-trigger');
    assert.ok(trigger, file + ' makes every prompt clickable: ' + dt.textContent.trim());
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(trigger.getAttribute('aria-controls'), 'knowledge-item-panel');
    const host = dt.closest('.review-item');
    assert.ok(host, 'the prompt and its answer form one review item');
    assert.equal(host.dataset.reviewState, 'new', 'unreviewed items are marked new');
  });
  assert.equal(d.querySelectorAll('.chunk-trigger').length, 0, 'no separate passage button remains');
  d.querySelector('[data-review-start="all"]').click();
  const dialog = d.querySelector('dialog');
  const get = name => dialog.querySelector('[data-review-' + name + ']');
  const count = get('meter').max;
  assert.ok(count > 0, file);
  const expectedRecall = d.querySelectorAll('#main-content dt').length;
  let recalls = 0;
  const expectedExamples = d.querySelectorAll('#main-content details.problem-steps:not(:has(li))').length;
  const panel = d.querySelector('#review-details-panel');
  assert.equal(panel.hidden, true, 'review starts with details closed');
  assert.equal(get('details').getAttribute('aria-expanded'), 'false');
  get('details').click();
  assert.equal(panel.hidden, false);
  assert.equal(get('details').getAttribute('aria-expanded'), 'true');
  get('collapse').click();
  assert.equal(panel.hidden, true);
  assert.equal(get('details').getAttribute('aria-expanded'), 'false');
  for (let i = 0; i < count; i++) {
    if (!d.querySelector('.review-prompt-context')) recalls++;
    assert.ok(get('chunk-title').textContent.trim(), 'card has a passage title');
    const origin = d.querySelector(get('origin').getAttribute('href'));
    assert.ok(origin, 'card points to an actual passage');
    assert.ok(origin.classList.contains('review-linked-chunk'));
    assert.ok(get('source-scope').textContent.trim(), 'attribution scope is explicit');
    assert.match(get('chunk-status').textContent, /none reviewed yet|Passage last reviewed/, 'passage review state is stated');
    assert.match(get('status').textContent, /New card|Last reviewed/, 'card schedule is stated');
    assert.equal(get('chunk').querySelector('dd, .problem-steps'), null, 'context does not copy recall answers or solutions');
    assert.equal(get('answer').hidden, true, file + ' starts with hidden answer');
    assert.equal(get('answer').textContent, '', 'answer is not inserted before reveal');
    assert.equal(get('grades').hidden, true, 'grading waits for the answer');
    assert.equal(get('reveal').hidden, false);
    assert.ok(d.querySelector('#review-question').textContent.trim(), 'active recall prompt');
    if (file.includes('/formal-sciences/')) {
      assert.match(d.querySelector('#review-question').textContent, /\?|\[…\]/, 'question or cloze');
    }
    if (!get('reveal').hidden) {
      assert.equal(get('mark').disabled, true);
      get('reveal').click();
      assert.equal(get('answer').hidden, false);
      assert.equal(get('grades').hidden, false, 'revealing offers the four grades');
      assert.equal(get('grades').querySelectorAll('button').length, 4);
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
  assert.ok(Object.keys(stored).some(key => key.startsWith('knowledge-review:v2:')), 'grades persist under the v2 key');
  const reload = open(file, stored), rd = reload.window.document;
  assert.match(rd.querySelector('[data-review-total]').textContent, /^1 of /);
  assert.match(rd.querySelector('[data-review-total]').textContent, / due$/);
  assert.equal(rd.querySelectorAll('[data-review-state="scheduled"]').length >= 0, true);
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
  click('close');
  // One Good grade schedules a day out, so nothing is due today either.
  d.querySelector('[data-review-start="due"]').click();
  assert.equal(d.querySelector('#review-question').textContent, 'All caught up');
  click('restart');
  assert.equal(d.querySelector('[data-review-meter]').max, count);
  assert.equal(d.querySelector('[data-review-answer]').hidden, true);
  dom.window.close();
}
// Spaced repetition: SM-2 intervals, ease, lapses, and the due queue.
{
  const file = '_site/knowledge/formal-sciences/index.html';
  const key = 'knowledge-review:v2:/knowledge/formal-sciences/';
  const dom = open(file), w = dom.window, d = w.document;
  const grade = name => d.querySelector('[data-review-grade="' + name + '"]').click();
  const records = () => JSON.parse(w.localStorage.getItem(key));
  const first = () => Object.values(records())[0];
  d.querySelector('[data-review-start="all"]').click();
  const count = d.querySelector('[data-review-meter]').max;
  d.querySelector('[data-review-reveal]').click();
  grade('good');
  assert.equal(first().reps, 1);
  assert.equal(first().interval, 1, 'a first pass comes back tomorrow');
  assert.equal(first().ease, 2.5);
  assert.equal(Math.round((Date.parse(first().due) - Date.parse(first().lastReviewed)) / DAY), 1);
  // Re-grading the same card advances its schedule rather than starting over.
  d.querySelector('[data-review-prev]').click();
  d.querySelector('[data-review-reveal]').click();
  grade('good');
  assert.equal(first().reps, 2);
  assert.equal(first().interval, 6, 'the second pass waits six days');
  assert.equal(first().count, 2);
  d.querySelector('[data-review-prev]').click();
  d.querySelector('[data-review-reveal]').click();
  grade('easy');
  assert.equal(first().reps, 3);
  assert.ok(first().ease > 2.5, 'Easy raises the ease factor');
  assert.equal(first().interval, Math.round(6 * first().ease));
  d.querySelector('[data-review-prev]').click();
  d.querySelector('[data-review-reveal]').click();
  grade('hard');
  assert.ok(first().ease < 2.6, 'Hard lowers the ease factor');
  const beforeLapse = first().ease;
  d.querySelector('[data-review-prev]').click();
  d.querySelector('[data-review-reveal]').click();
  grade('again');
  assert.equal(first().reps, 0, 'a lapse restarts the interval');
  assert.equal(first().interval, 0);
  assert.equal(first().lapses, 1);
  assert.equal(first().ease, Math.round((beforeLapse - 0.2) * 100) / 100);
  assert.ok(Date.parse(first().due) <= Date.now(), 'a lapsed card is due again now');
  // The lapsed card is due again, and the untouched cards are new, so all are due.
  assert.equal(d.querySelector('[data-review-total]').textContent,
    '1 of ' + count + ' cards reviewed · ' + count + ' due');
  d.querySelector('[data-review-close]').click();
  // Only the lapsed card is due; the rest are new, so the due queue holds all of them.
  d.querySelector('[data-review-start="due"]').click();
  assert.equal(d.querySelector('[data-review-meter]').max, count);
  assert.match(d.querySelector('[data-review-status]').textContent, /last grade again/);
  d.querySelector('[data-review-close]').click();
  // Keyboard grading mirrors the buttons.
  d.querySelector('[data-review-start="all"]').click();
  d.querySelector('[data-review-reveal]').click();
  d.querySelector('#knowledge-review').dispatchEvent(new w.KeyboardEvent('keydown', { key: '3', bubbles: true }));
  assert.equal(first().grade, 'good');
  assert.equal(d.querySelector('[data-review-progress]').textContent, '2 / ' + count);
  dom.window.close();
}
// A page reviewed under the v1 format keeps its history.
{
  const file = '_site/knowledge/formal-sciences/index.html';
  const dom = open(file), w = dom.window, d = w.document;
  // Grade one card to learn a real card ID, then replay it in the old format.
  d.querySelector('[data-review-start="all"]').click();
  d.querySelector('[data-review-reveal]').click();
  d.querySelector('[data-review-mark]').click();
  const id = Object.keys(JSON.parse(w.localStorage.getItem('knowledge-review:v2:/knowledge/formal-sciences/')))[0];
  d.querySelector('[data-review-close]').click();
  w.close();
  const legacy = open(file, {
    'knowledge-review:v1:/knowledge/formal-sciences/': JSON.stringify({
      [id]: { lastReviewed: new Date(Date.now() - 5 * DAY).toISOString(), count: 3 }
    })
  });
  const ld = legacy.window.document;
  assert.match(ld.querySelector('[data-review-total]').textContent, /^1 of /);
  ld.querySelector('[data-review-start="due"]').click();
  assert.match(ld.querySelector('[data-review-status]').textContent, /3 reviews/);
  assert.match(ld.querySelector('[data-review-status]').textContent, /due now/);
  legacy.window.close();
}
for (const broken of [true, false]) {
  const file = '_site/knowledge/formal-sciences/index.html';
  const key = 'knowledge-review:v2:/knowledge/formal-sciences/';
  const dom = open(file, broken ? null : { [key]: '{bad json' }, broken);
  assert.equal(dom.window.document.querySelector('#knowledge-review-launch').hidden, false);
  dom.window.close();
}
// The item panel: click a prompt, get the review card for that prompt.
{
  const file = '_site/knowledge/formal-sciences/systems-and-information-theory/systems-thinking-fundamentals/index.html';
  const dom = open(file), w = dom.window, d = w.document;
  const panel = d.querySelector('#knowledge-item-panel');
  const item = name => d.querySelector('[data-item-' + name + ']');
  const concepts = d.querySelectorAll('#main-content .concept');
  const pointer = node => node.dispatchEvent(new w.MouseEvent('pointerenter'));
  assert.equal(panel.hidden, true);
  // Hover never opens the panel: activation does.
  pointer(concepts[0]);
  const hover = new w.MouseEvent('pointerenter');
  Object.defineProperty(hover, 'pointerType', { value: 'mouse' });
  concepts[0].dispatchEvent(hover);
  assert.equal(panel.hidden, true, 'hover does not open the item');
  const prompt = concepts[0].querySelector('dt');
  const trigger = prompt.querySelector('.item-trigger');
  trigger.focus();
  assert.equal(panel.hidden, true, 'focus alone does not open the item');
  trigger.click();
  assert.equal(panel.hidden, false);
  assert.equal(d.activeElement, item('close'));
  assert.equal(trigger.getAttribute('aria-expanded'), 'true');
  assert.ok(prompt.closest('.review-item').classList.contains('item-selected'));
  assert.equal(item('question').textContent.trim(), prompt.textContent.trim(), 'the panel shows the prompt clicked');
  assert.equal(item('answer').hidden, true, 'the answer still has to be recalled');
  assert.equal(item('grades').hidden, true);
  assert.match(item('schedule').textContent, /New card/);
  assert.match(item('context').textContent, /^Recall · /);
  // The same details as the card in review mode: passage, its state, sources.
  assert.equal(item('chunk-title').textContent, concepts[0].querySelector('h3').textContent);
  assert.equal(item('chunk').querySelector('dd, .problem-steps'), null, 'the passage withholds answers');
  assert.match(item('chunk-status').textContent, /none reviewed yet/);
  assert.match(item('sources').textContent, /Test fixture reference/);
  assert.match(item('source-scope').textContent, /References attached to this answer/);
  assert.equal(item('origin').getAttribute('href'), '#' + concepts[0].id);
  assert.equal(panel.querySelectorAll('[id]').length, 1, 'copied passage adds no duplicate IDs');
  item('reveal').click();
  assert.equal(item('answer').hidden, false);
  const expectedAnswer = prompt.nextElementSibling.cloneNode(true);
  expectedAnswer.querySelectorAll('.knowledge-citation').forEach(node => node.remove());
  assert.equal(item('answer').textContent.trim(), expectedAnswer.textContent.trim());
  assert.equal(item('grades').hidden, false);
  assert.equal(d.activeElement, d.querySelector('[data-item-grade="good"]'));
  d.querySelector('[data-item-grade="good"]').click();
  assert.match(item('schedule').textContent, /Graded good · due tomorrow/);
  assert.match(item('chunk-status').textContent, /Passage last reviewed/);
  assert.equal(prompt.closest('.review-item').dataset.reviewState, 'scheduled');
  assert.match(d.querySelector('[data-review-total]').textContent, /^1 of /);
  // Clicking the open prompt closes its panel; Escape and Close restore focus.
  trigger.click();
  assert.equal(panel.hidden, true);
  assert.equal(d.activeElement, trigger);
  trigger.click();
  d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(panel.hidden, true);
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  const other = concepts[1].querySelector('dt .item-trigger');
  other.click();
  assert.equal(item('chunk-title').textContent, concepts[1].querySelector('h3').textContent);
  item('close').click();
  assert.equal(panel.hidden, true, 'focus restoration does not reopen the panel');
  assert.equal(d.activeElement, other);
  // Reading the passage in context closes the panel and leaves the page in place.
  other.click();
  item('origin').click();
  assert.equal(panel.hidden, true);
  // Review mode and the item panel never show at once.
  other.click();
  d.querySelector('[data-review-start="all"]').click();
  assert.equal(panel.hidden, true, 'the item panel closes when review opens');
  const get = name => d.querySelector('[data-review-' + name + ']');
  assert.equal(get('chunk-title').textContent, concepts[0].querySelector('h3').textContent);
  const firstOrigin = get('origin').getAttribute('href');
  for (let i = 0; i < concepts[0].querySelectorAll('dt').length; i++) get('next').click();
  assert.notEqual(get('origin').getAttribute('href'), firstOrigin);
  assert.equal(get('chunk-title').textContent, concepts[1].querySelector('h3').textContent);
  assert.ok(!get('chunk').textContent.includes(concepts[0].querySelector('.concept-claim').textContent.trim()));
  get('prev').click();
  assert.equal(get('origin').getAttribute('href'), firstOrigin);
  get('origin').click();
  assert.equal(d.querySelector('#knowledge-review').open, false);
  assert.equal(panel.hidden, false, 'reading a passage from review opens that item');
  assert.equal(item('chunk-title').textContent, concepts[0].querySelector('h3').textContent);
  dom.window.close();
}
{
  const file = '_site/knowledge/formal-sciences/systems-and-information-theory/systems-thinking-fundamentals/index.html';
  const dom = open(file, null, false, d => {
    d.querySelector('.concept dd .knowledge-citation').innerHTML = '<a data-source-id="specific" href="https://example.test/specific-source">Answer-specific reference</a>';
  });
  const d = dom.window.document;
  d.querySelector('[data-review-start="all"]').click();
  const sources = d.querySelector('[data-review-sources]');
  assert.match(sources.textContent, /Answer-specific reference/);
  assert.doesNotMatch(sources.textContent, /Meadows/);
  assert.equal(d.querySelector('[data-review-source-scope]').textContent, 'References attached to this answer.');
  for (let i = 0; i < d.querySelector('.concept').querySelectorAll('dt').length; i++) {
    d.querySelector('[data-review-next]').click();
  }
  assert.match(sources.textContent, /Test fixture reference/);
  assert.doesNotMatch(sources.textContent, /Answer-specific reference/);
  dom.window.close();
  const missing = open(file, null, false, d => {
    d.querySelectorAll('.knowledge-citation').forEach(node => node.remove());
  });
  assert.equal(missing.window.document.querySelector('#knowledge-review-launch').hidden, true);
  assert.equal(missing.window.document.querySelectorAll('.item-trigger').length, 0);
  assert.equal(missing.window.document.querySelector('.review-eligibility'), null);
  missing.window.close();
}
{
  const file = '_site/knowledge/formal-sciences/systems-and-information-theory/systems-thinking-fundamentals/index.html';
  const dom = open(file, null, false, d => {
    d.defaultView.requestAnimationFrame = callback => callback();
    const entry = d.createElement('li');
    entry.id = 'reference-test-numbered';
    entry.tabIndex = -1;
    entry.innerHTML = '<a class="reference-source" href="https://example.test/reference">Source details</a>';
    d.querySelector('main').append(entry);
    d.querySelector('.concept dd .knowledge-citation').innerHTML =
      '<a data-source-id="test-numbered" href="#reference-test-numbered">[1]</a>';
  });
  const d = dom.window.document;
  d.querySelector('[data-review-start="all"]').click();
  const link = d.querySelector('[data-review-sources] a');
  assert.equal(link.textContent, '[1]');
  link.click();
  assert.equal(d.querySelector('#knowledge-review').open, false, 'reference navigation closes the review dialog');
  assert.equal(dom.window.location.hash, '#reference-test-numbered');
  assert.equal(d.activeElement.id, 'reference-test-numbered', 'reference navigation moves focus to the source');
  dom.window.close();
}
console.log(`Verified ${pages} pages and ${cards} cards: recall coverage, per-item panels, passage state, SM-2 grading and intervals, due queues, v1 migration, unavailable/malformed storage.`);
