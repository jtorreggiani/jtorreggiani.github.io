/* Page-local review. The rendered notes remain the single source of content. */
(function () {
  'use strict';
  const launch = document.getElementById('knowledge-review-launch');
  const dialog = document.getElementById('knowledge-review');
  if (!launch || !dialog || typeof dialog.showModal !== 'function') return;
  const main = document.getElementById('main-content');
  const title = main.querySelector('h1').textContent.trim();
  const field = name => dialog.querySelector('[data-review-' + name + ']');
  const normalized = value => value.replace(/\s+/g, ' ').trim();
  const cards = [];
  const seen = new Set();
  const pageKey = 'knowledge-review:v1:' + location.pathname.replace(/\/index\.html$/, '/');
  let history = {};
  let storageOK = true;
  function readHistory() {
    try {
      const data = JSON.parse(localStorage.getItem(pageKey) || '{}');
      if (!data || Array.isArray(data) || typeof data !== 'object') throw new Error('Invalid history');
      history = data;
    } catch (_) { storageOK = false; }
  }
  readHistory();
  function add(node, kind, question, answer, context, hint) {
    // Content-based IDs survive reordering; changed answers become unreviewed.
    const id = JSON.stringify([kind, normalized(context), normalized(question), normalized(answer), normalized(hint || '')]);
    if (seen.has(id)) return;
    seen.add(id);
    cards.push({ id, kind, question, answer, context, hint: hint || '' });
  }
  let heading = title;
  const scope = main.querySelector('.topic-notes') || main;
  // Explanatory prose teaches the whole; authored prompts test its essential parts.
  const selector = 'h2, h3, dt, details.problem-steps, .problem-steps li';
  scope.querySelectorAll(selector).forEach(node => {
    if (node.closest('nav, aside, .source-list, .note-method, .topic-pager, #other-disciplines') ||
        node.matches('.section-lead, .topic-step, .learning-path-requires, .problem-drills')) return;
    if (/^H[23]$/.test(node.tagName)) { heading = node.textContent.trim(); return; }
    if (node.matches('dt')) {
      const answer = node.nextElementSibling;
      if (!answer || answer.tagName !== 'DD') return;
      const term = !!node.closest('.term-list');
      add(node, 'Recall', term ? 'What does “' + node.innerHTML + '” mean?' : node.innerHTML,
        answer.innerHTML, heading);
    } else if (node.matches('details.problem-steps') && !node.querySelector('li')) {
      const ask = node.previousElementSibling;
      const answer = node.cloneNode(true);
      answer.querySelector('summary')?.remove();
      if (ask && ask.matches('p') && answer.textContent.trim()) {
        add(node, 'Example', ask.innerHTML, answer.innerHTML, heading);
      }
    } else if (node.matches('.problem-steps li')) {
      const problem = node.closest('.problem');
      const steps = Array.from(node.parentElement.children);
      const step = steps.indexOf(node);
      const ask = problem ? problem.querySelector('.problem-ask') : node.closest('details').previousElementSibling;
      add(node, 'Worked step', 'What is the next step?', node.innerHTML,
        heading + ' · Step ' + (step + 1),
        (ask ? '<p>' + ask.innerHTML + '</p>' : '') +
        (step ? '<p>Previous step: ' + steps[step - 1].innerHTML + '</p>' : '<p>Start the solution.</p>'));
    }
  });
  if (!cards.length) return;
  const sources = field('sources');
  main.querySelectorAll('.source-list, .note-method').forEach(node => sources.append(node.cloneNode(true)));
  if (!sources.children.length) sources.textContent = 'Source: this page’s knowledge notes.';
  const pageLink = document.createElement('a');
  pageLink.href = location.pathname;
  pageLink.textContent = 'Return to ' + title;
  pageLink.addEventListener('click', event => { event.preventDefault(); dialog.close(); });
  sources.append(pageLink);
  const header = main.querySelector('.page-header .container');
  const overview = document.createElement('div');
  overview.className = 'knowledge-header-content';
  while (header.firstChild) overview.append(header.firstChild);
  header.classList.add('knowledge-header-grid');
  header.append(overview, launch);
  launch.hidden = false;
  const reviewed = card => history[card.id] && typeof history[card.id].lastReviewed === 'string';
  function updateTotals() {
    const count = cards.filter(reviewed).length;
    field('total').textContent = count + ' of ' + cards.length + ' cards reviewed';
    field('storage').hidden = storageOK;
    field('storage').textContent = storageOK ? ''
      : 'Browser storage is unavailable. Progress is kept for this visit only.';
  }
  updateTotals();
  let queue = [], position = 0, opener, previousOverflow;
  const cardView = dialog.querySelector('.review-card');
  function render() {
    const card = queue[position];
    const finished = !card;
    const empty = queue.length === 0;
    field('progress').textContent = finished ? 'End of queue · ' + queue.filter(reviewed).length + ' of ' + queue.length + ' reviewed' : (position + 1) + ' / ' + queue.length;
    field('meter').max = Math.max(1, queue.length);
    field('meter').value = finished ? queue.length : position + 1;
    field('prev').disabled = position === 0;
    ['reveal', 'mark', 'next'].forEach(name => { field(name).hidden = finished; });
    field('restart').hidden = !finished;
    field('restart').textContent = empty ? 'Review all cards' : 'Review again';
    field('context').textContent = title;
    dialog.querySelector('#review-question').innerHTML = finished ? (empty ? 'All caught up' : 'Queue complete')
      : (card.hint ? '<span class="review-prompt-context">' + card.hint.replace(/<p>/g, '<span>').replace(/<\/p>/g, '</span>') + '</span>' : '') + card.question;
    field('hint').innerHTML = empty
      ? '<p>There are no unreviewed cards on this page. You can review all cards again or return to the page.</p>'
      : finished ? '<p>You can review again or return to the page. Skipped cards remain unreviewed.</p>' : '';
    field('answer').replaceChildren();
    field('answer').hidden = true;
    field('reveal').hidden = finished;
    field('mark').disabled = true;
    field('mark').hidden = true;
    field('status').textContent = !finished && reviewed(card)
      ? 'Last reviewed: ' + new Date(history[card.id].lastReviewed).toLocaleString() + ' · ' + history[card.id].count + ' reviews'
      : finished ? '' : 'Not yet reviewed';
    cardView.focus();
  }
  launch.querySelectorAll('[data-review-start]').forEach(button => button.addEventListener('click', () => {
    opener = button;
    if (storageOK) readHistory();
    updateTotals();
    queue = cards.filter(card => button.dataset.reviewStart === 'all' || !reviewed(card));
    position = 0;
    dialog.querySelector('#review-title').textContent = title + ' · Review';
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    render();
  }));
  const panel = document.getElementById('review-details-panel');
  function toggleDetails(open) {
    panel.hidden = !open;
    dialog.classList.toggle('review-details-open', open);
    field('details').setAttribute('aria-expanded', String(open));
  }
  field('details').addEventListener('click', () => toggleDetails(panel.hidden));
  field('collapse').addEventListener('click', () => {
    toggleDetails(false);
    field('details').focus();
  });
  field('close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    document.body.style.overflow = previousOverflow;
    updateTotals();
    opener.focus();
  });
  function reveal() {
    if (!queue[position]) return;
    field('answer').innerHTML = queue[position].answer;
    field('answer').hidden = false;
    field('mark').disabled = false;
    field('mark').hidden = false;
    field('reveal').hidden = true;
    field('mark').focus();
  }
  field('reveal').addEventListener('click', reveal);
  field('next').addEventListener('click', () => { if (position < queue.length) { position++; render(); } });
  field('prev').addEventListener('click', () => { if (position > 0) { position--; render(); } });
  field('restart').addEventListener('click', () => {
    if (!queue.length) queue = cards.slice();
    position = 0;
    render();
  });
  field('mark').addEventListener('click', () => {
    const card = queue[position];
    if (!card || field('answer').hidden) return;
    if (storageOK) readHistory();
    const prior = history[card.id];
    history[card.id] = { lastReviewed: new Date().toISOString(), count: (Number(prior && prior.count) || 0) + 1 };
    try {
      if (storageOK) localStorage.setItem(pageKey, JSON.stringify(history));
    } catch (_) { storageOK = false; }
    updateTotals();
    position++;
    render();
  });
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('a, summary')) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); field('next').click(); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); field('prev').click(); }
    if (event.code === 'Space' && event.target === cardView && !field('reveal').hidden) { event.preventDefault(); reveal(); }
  });
})();
