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
  const byId = new Map();
  const reviewLabels = JSON.parse(document.getElementById('knowledge-review-labels')?.textContent || '{}');
  const t = text => reviewLabels[text] || text;
  const DAY = 86400000;
  const page = location.pathname.replace(/\/index\.html$/, '/');
  const pageKey = 'knowledge-review:v2:' + page;
  const legacyKey = 'knowledge-review:v1:' + page;
  let history = {};
  let storageOK = true;

  /* --- Scheduling (SM-2) ------------------------------------------------
     Grades map onto SuperMemo's quality scale: Again is a lapse, Hard is a
     recall that struggled, Good is correct, Easy is effortless. The ease
     factor carries the difficulty of the item, so Hard needs no separate
     interval penalty -- its lower quality already shrinks the ease. */
  const GRADES = { again: 2, hard: 3, good: 4, easy: 5 };
  const GRADE_ORDER = ['again', 'hard', 'good', 'easy'];
  function schedule(prior, name, now) {
    const q = GRADES[name];
    let ease = Number(prior && prior.ease) || 2.5;
    let reps = Number(prior && prior.reps) || 0;
    let interval = Number(prior && prior.interval) || 0;
    let lapses = Number(prior && prior.lapses) || 0;
    if (q < 3) {
      lapses += 1;
      reps = 0;
      interval = 0;
      ease = Math.max(1.3, ease - 0.2);
    } else {
      ease = Math.max(1.3, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
      reps += 1;
      interval = reps === 1 ? 1 : reps === 2 ? 6 : Math.max(1, Math.round(interval * ease));
    }
    return {
      lastReviewed: new Date(now).toISOString(),
      // Lapsed items come back in this session; passed items wait out the interval.
      due: new Date(now + interval * DAY).toISOString(),
      grade: name,
      count: (Number(prior && prior.count) || 0) + 1,
      ease: Math.round(ease * 100) / 100,
      reps, interval, lapses
    };
  }
  function migrate(record) {
    if (!record || typeof record !== 'object' || typeof record.lastReviewed !== 'string') return null;
    if (typeof record.due === 'string') return record;
    // v1 recorded only "reviewed on this date"; treat it as one passing grade.
    const seen = Date.parse(record.lastReviewed);
    const count = Number(record.count) || 1;
    return {
      lastReviewed: record.lastReviewed,
      due: new Date((Number.isNaN(seen) ? Date.now() : seen) + DAY).toISOString(),
      grade: 'good', count, ease: 2.5, reps: 1, interval: 1, lapses: 0
    };
  }
  function readHistory() {
    try {
      const raw = localStorage.getItem(pageKey) || localStorage.getItem(legacyKey) || '{}';
      const data = JSON.parse(raw);
      if (!data || Array.isArray(data) || typeof data !== 'object') throw new Error('Invalid history');
      history = {};
      Object.entries(data).forEach(([id, record]) => {
        const migrated = migrate(record);
        if (migrated) history[id] = migrated;
      });
    } catch (_) { storageOK = false; }
  }
  readHistory();
  function save() {
    try {
      if (storageOK) localStorage.setItem(pageKey, JSON.stringify(history));
    } catch (_) { storageOK = false; }
  }
  const reviewed = card => !!(history[card.id] && typeof history[card.id].lastReviewed === 'string');
  const due = card => !reviewed(card) || Date.parse(history[card.id].due) <= Date.now();
  const stamp = value => new Date(value).toLocaleDateString(document.documentElement.lang || undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  function relativeDue(record) {
    const days = Math.round((Date.parse(record.due) - Date.now()) / DAY);
    if (days <= 0) return t('due now');
    if (days === 1) return t('due tomorrow');
    return t('due in ') + days + t(' days (') + stamp(record.due) + ')';
  }
  function scheduleText(card) {
    const record = history[card.id];
    if (!record) return t('New card · not yet reviewed');
    return t('Last reviewed ') + stamp(record.lastReviewed) +
      ' · ' + record.count + (record.count === 1 ? t(' review') : t(' reviews')) +
      t(' · last grade ') + t(record.grade) +
      t(' · ease ') + record.ease.toFixed(2) +
      t(' · interval ') + (record.interval ? record.interval + (record.interval === 1 ? t(' day') : t(' days')) : t('relearning')) +
      ' · ' + relativeDue(record) +
      (record.lapses ? ' · ' + record.lapses + (record.lapses === 1 ? t(' lapse') : t(' lapses')) : '');
  }

  const chunks = new Map();
  function chunkFor(node, context) {
    const root = node.closest('.concept, .problem') || node.closest('dl') || node.closest('details') || node;
    if (chunks.has(root)) return chunks.get(root);
    const passage = document.createElement('div');
    // Flat notes use heading-delimited sections; structured notes have explicit chunks.
    if (root.matches('dl')) {
      let start = root;
      while (start.previousElementSibling && !start.matches('h2, h3')) start = start.previousElementSibling;
      let current = start;
      do {
        passage.append(current.cloneNode(true));
        current = current.nextElementSibling;
      } while (current && !current.matches('h2, h3'));
    } else {
      const copy = root.cloneNode(true);
      if (copy.matches('li')) passage.append(...copy.childNodes);
      else passage.append(copy);
    }
    if (!root.id) {
      let suffix = chunks.size + 1;
      while (document.getElementById('knowledge-chunk-' + suffix)) suffix++;
      root.id = 'knowledge-chunk-' + suffix;
    }
    const chunk = {
      root, passage, cards: [],
      title: root.querySelector('.concept-title')?.textContent.trim() || context.replace(/ · Step \d+$/, '')
    };
    chunks.set(root, chunk);
    return chunk;
  }
  // A passage is as reviewed as its most recently reviewed item.
  function chunkStatus(chunk) {
    const seen = chunk.cards.filter(reviewed);
    const outstanding = chunk.cards.filter(due).length;
    const latest = seen.reduce((best, card) =>
      Math.max(best, Date.parse(history[card.id].lastReviewed) || 0), 0);
    const counted = chunk.cards.length + (chunk.cards.length === 1 ? t(' item') : t(' items'));
    if (!seen.length) return t('This passage has ') + counted + t(', none reviewed yet.');
    return t('Passage last reviewed ') + stamp(latest) + ' · ' + seen.length + t(' of ') + counted +
      t(' reviewed · ') + (outstanding ? outstanding + t(' due now') : t('nothing due'));
  }
  function copyContent(container, original, forReview = false) {
    const copy = original.cloneNode(true);
    copy.querySelectorAll('.source-list, .note-method, .concept-title, .knowledge-citation').forEach(node => node.remove());
    // Triggers are page furniture; their prompt text belongs to the passage.
    copy.querySelectorAll('.item-trigger').forEach(node => node.replaceWith(...node.childNodes));
    if (forReview) {
      // Context can help recall, but explicit answers and worked solutions still require Reveal.
      copy.querySelectorAll('dl, dd, .problem-steps').forEach(node => node.remove());
    }
    copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
    copy.querySelectorAll('[aria-labelledby], [aria-describedby]').forEach(node => {
      node.removeAttribute('aria-labelledby');
      node.removeAttribute('aria-describedby');
    });
    container.replaceChildren(...copy.childNodes);
    if (!container.textContent.trim() && !container.querySelector('img')) {
      container.textContent = t('This passage contains the recall item itself. Use Reveal to see its answer.');
    }
  }
  function copySources(container, chunk) {
    const copy = chunk.sources.cloneNode(true);
    copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
    container.replaceChildren(...copy.childNodes);
  }
  function add(node, kind, question, answer, context, hint, host, prompt) {
    // A reading list is not evidence for a card. Only references attached to
    // this answer or its complete worked solution make it eligible to review.
    const evidenceRoot = node.matches('dt') ? node.nextElementSibling : node.closest('.problem-steps');
    const citations = evidenceRoot ? Array.from(evidenceRoot.querySelectorAll('.knowledge-citation')) : [];
    if (!citations.length || citations.some(citation => citation.dataset.citationStatus !== 'cited' ||
      !Array.from(citation.querySelectorAll('a[data-source-id]')).some(link => {
        const href = link.getAttribute('href') || '';
        if (/^https?:\/\//.test(href)) return true;
        if (!href.startsWith('#reference-')) return false;
        return !!document.getElementById(href.slice(1))?.querySelector(
          'a.reference-source[href^="https://"], a.reference-source[href^="http://"]');
      }))) return;
    const clean = html => {
      const element = document.createElement('div');
      element.innerHTML = html;
      element.querySelectorAll('.knowledge-citation, .problem-reference').forEach(citation => citation.remove());
      return element.innerHTML.trim();
    };
    question = clean(question); answer = clean(answer); hint = clean(hint || '');
    const sources = document.createElement('div');
    citations.forEach(citation => sources.append(citation.cloneNode(true)));
    // Content-based IDs survive reordering; changed answers become unreviewed.
    const id = JSON.stringify([kind, normalized(context), normalized(question), normalized(answer), normalized(hint || '')]);
    const existing = byId.get(id);
    // A repeated item is one card with more than one place to click.
    if (existing) { existing.hosts.push({ host, prompt }); return; }
    const card = {
      id, kind, question, answer, context, hint: hint || '',
      chunk: chunkFor(node, context), sources,
      sourceScope: kind === 'Recall' ? t('References attached to this answer.')
        : t('Method references attached to this worked solution; the example is authored here.'),
      hosts: [{ host, prompt }], triggers: []
    };
    byId.set(id, card);
    cards.push(card);
    card.chunk.cards.push(card);
  }
  let heading = title;
  const scope = main.querySelector('.topic-notes') || main;
  // Explanatory prose teaches the whole; authored prompts test its essential parts.
  const selector = 'h2, h3, dt, details.problem-steps, .problem-steps li';
  scope.querySelectorAll(selector).forEach(node => {
    if (node.closest('nav, aside, .source-list, .note-method, .knowledge-citation, .problem-reference, .topic-pager, #other-disciplines') ||
        node.matches('.section-lead, .topic-step, .learning-path-requires, .problem-drills')) return;
    if (/^H[23]$/.test(node.tagName)) { heading = node.textContent.trim(); return; }
    if (node.matches('dt')) {
      const answer = node.nextElementSibling;
      if (!answer || answer.tagName !== 'DD') return;
      const term = !!node.closest('.term-list');
      add(node, 'Recall', term ? t('What does “') + node.innerHTML + t('” mean?') : node.innerHTML,
        answer.innerHTML, heading, '', node.closest('.item, .term') || node, node);
    } else if (node.matches('details.problem-steps') && !node.querySelector('li')) {
      const ask = node.previousElementSibling;
      const answer = node.cloneNode(true);
      answer.querySelector('summary')?.remove();
      if (ask && ask.matches('p') && answer.textContent.trim()) {
        add(node, 'Example', ask.innerHTML, answer.innerHTML, heading, '', node, null);
      }
    } else if (node.matches('.problem-steps li')) {
      const problem = node.closest('.problem');
      const steps = Array.from(node.parentElement.children);
      const step = steps.indexOf(node);
      const ask = problem ? problem.querySelector('.problem-ask') : node.closest('details').previousElementSibling;
      add(node, 'Worked step', t('What is the next step?'), node.innerHTML,
        heading + t(' · Step ') + (step + 1),
        (ask ? '<p>' + ask.innerHTML + '</p>' : '') +
        (step ? t('<p>Previous step: ') + steps[step - 1].innerHTML + '</p>' : t('<p>Start the solution.</p>')),
        node, null);
    }
  });
  const eligibility = document.createElement('p');
  eligibility.className = 'review-eligibility';
  eligibility.textContent = cards.length ? t('Review includes only items with specific supporting references.')
    : t('No items are ready for review: add specific supporting references first.');
  launch.before(eligibility);
  if (!cards.length) return;

  /* --- The item panel: one card, with everything review mode shows ------- */
  const itemPanel = document.getElementById('knowledge-item-panel');
  const itemField = name => itemPanel.querySelector('[data-item-' + name + ']');
  let activeCard = null, activeTrigger = null;
  function closeItem(restoreFocus = false) {
    itemPanel.hidden = true;
    document.body.classList.remove('knowledge-item-open');
    const chunk = activeCard && activeCard.chunk;
    const trigger = activeTrigger;
    activeCard = null;
    activeTrigger = null;
    if (chunk) chunk.root.classList.remove('chunk-selected');
    if (trigger) {
      trigger.setAttribute('aria-expanded', 'false');
      trigger.closest('[data-review-state]')?.classList.remove('item-selected');
      if (restoreFocus) trigger.focus();
    }
  }
  function renderItem() {
    const card = activeCard;
    if (!card) return;
    itemField('context').textContent = t(card.kind) + ' · ' + card.context;
    itemField('question').innerHTML = card.question;
    itemField('hint').innerHTML = card.hint;
    itemField('answer').innerHTML = '';
    itemField('answer').hidden = true;
    itemField('reveal').hidden = false;
    itemField('grades').hidden = true;
    itemField('schedule').textContent = scheduleText(card);
    itemField('storage').hidden = storageOK;
    itemField('storage').textContent = storageOK ? ''
      : t('Browser storage is unavailable. Grades are kept for this visit only.');
    itemField('chunk-title').textContent = card.chunk.title;
    copyContent(itemField('chunk'), card.chunk.passage, true);
    itemField('chunk-status').textContent = chunkStatus(card.chunk);
    itemField('origin').href = '#' + card.chunk.root.id;
    copySources(itemField('sources'), card);
    itemField('source-scope').textContent = card.sourceScope;
  }
  // The panel starts below the site header, whose height changes as it scrolls.
  const siteNav = document.querySelector('.site-nav');
  function positionPanel() {
    if (itemPanel.hidden || !siteNav) return;
    const height = siteNav.getBoundingClientRect().height;
    if (height > 0) itemPanel.style.setProperty('--item-panel-top', height + 'px');
  }
  window.addEventListener('scroll', positionPanel, { passive: true });
  window.addEventListener('resize', positionPanel);
  function openItem(card, trigger) {
    if (dialog.open) return;
    closeItem();
    activeCard = card;
    activeTrigger = trigger;
    if (storageOK) readHistory();
    renderItem();
    itemPanel.hidden = false;
    positionPanel();
    itemPanel.scrollTop = 0;
    document.body.classList.add('knowledge-item-open');
    card.chunk.root.classList.add('chunk-selected');
    if (trigger) {
      trigger.setAttribute('aria-expanded', 'true');
      trigger.closest('[data-review-state]')?.classList.add('item-selected');
    }
  }
  itemField('reveal').addEventListener('click', () => {
    if (!activeCard) return;
    itemField('answer').innerHTML = activeCard.answer;
    itemField('answer').hidden = false;
    itemField('reveal').hidden = true;
    itemField('grades').hidden = false;
    itemPanel.querySelector('[data-item-grade="good"]').focus();
  });
  itemPanel.querySelectorAll('[data-item-grade]').forEach(button => button.addEventListener('click', () => {
    if (!activeCard || itemField('answer').hidden) return;
    const record = applyGrade(activeCard, button.dataset.itemGrade);
    itemField('schedule').textContent = t('Graded ') + t(record.grade) + ' · ' + relativeDue(record) +
      ' · ' + record.count + (record.count === 1 ? t(' review') : t(' reviews')) + t(' · ease ') + record.ease.toFixed(2);
    itemField('chunk-status').textContent = chunkStatus(activeCard.chunk);
  }));
  itemField('close').addEventListener('click', () => closeItem(true));
  itemField('origin').addEventListener('click', event => {
    event.preventDefault();
    const chunk = activeCard && activeCard.chunk;
    closeItem();
    if (!chunk) return;
    chunk.root.scrollIntoView({ block: 'center' });
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !itemPanel.hidden && !dialog.open) {
      event.preventDefault();
      closeItem(true);
    }
  });

  /* --- On-page triggers: every recall item opens its own panel ----------- */
  cards.forEach(card => {
    card.chunk.root.classList.add('review-linked-chunk');
    card.hosts.forEach(({ host, prompt }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'item-trigger';
      button.setAttribute('aria-controls', itemPanel.id);
      button.setAttribute('aria-expanded', 'false');
      if (prompt) {
        // The prompt itself is the control: click the question, get the card.
        button.append(...prompt.childNodes);
        prompt.append(button);
      } else {
        button.className = 'item-trigger item-trigger--standalone';
        button.textContent = t('Review this item');
        button.setAttribute('aria-label', t('Review this item: ') + normalized(host.textContent).slice(0, 80));
        host.append(button);
      }
      host.classList.add('review-item');
      card.triggers.push(button);
      button.addEventListener('click', () => {
        if (activeCard === card && !itemPanel.hidden) { closeItem(true); return; }
        openItem(card, button);
        itemField('close').focus();
      });
    });
  });
  function refreshStates() {
    cards.forEach(card => {
      const state = !reviewed(card) ? 'new' : due(card) ? 'due' : 'scheduled';
      card.hosts.forEach(({ host }) => { host.dataset.reviewState = state; });
    });
  }
  refreshStates();

  const header = main.querySelector('.page-header .container');
  const overview = document.createElement('div');
  overview.className = 'knowledge-header-content';
  while (header.firstChild) overview.append(header.firstChild);
  header.classList.add('knowledge-header-grid');
  header.append(overview, launch);
  launch.hidden = false;
  function updateTotals() {
    const count = cards.filter(reviewed).length;
    field('total').textContent = count + t(' of ') + cards.length + t(' cards reviewed · ') +
      cards.filter(due).length + t(' due');
    field('storage').hidden = storageOK;
    field('storage').textContent = storageOK ? ''
      : t('Browser storage is unavailable. Progress is kept for this visit only.');
    refreshStates();
  }
  updateTotals();
  function applyGrade(card, name) {
    if (storageOK) readHistory();
    const record = schedule(history[card.id], name, Date.now());
    history[card.id] = record;
    save();
    updateTotals();
    return record;
  }

  let queue = [], position = 0, opener, previousOverflow;
  const cardView = dialog.querySelector('.review-card');
  function render() {
    const card = queue[position];
    const finished = !card;
    const empty = queue.length === 0;
    field('progress').textContent = finished ? t('End of queue · ') + queue.filter(reviewed).length + t(' of ') + queue.length + t(' reviewed') : (position + 1) + ' / ' + queue.length;
    field('meter').max = Math.max(1, queue.length);
    field('meter').value = finished ? queue.length : position + 1;
    field('prev').disabled = position === 0;
    ['reveal', 'next'].forEach(name => { field(name).hidden = finished; });
    field('grades').hidden = true;
    field('restart').hidden = !finished;
    field('restart').textContent = empty ? t('Review all cards') : t('Review again');
    field('context').textContent = title;
    field('chunk-title').textContent = card ? card.chunk.title : t('No active review item');
    field('origin').hidden = finished;
    if (card) {
      copyContent(field('chunk'), card.chunk.passage, true);
      copySources(field('sources'), card);
      field('source-scope').textContent = card.sourceScope;
      field('origin').href = '#' + card.chunk.root.id;
      field('chunk-status').textContent = chunkStatus(card.chunk);
    } else {
      field('chunk').textContent = t('Choose another item to see its related passage.');
      field('sources').replaceChildren();
      field('source-scope').textContent = '';
      field('chunk-status').textContent = '';
    }
    dialog.querySelector('#review-question').innerHTML = finished ? (empty ? t('All caught up') : t('Queue complete'))
      : (card.hint ? '<span class="review-prompt-context">' + card.hint.replace(/<p>/g, '<span>').replace(/<\/p>/g, '</span>') + '</span>' : '') + card.question;
    field('hint').innerHTML = empty
      ? t('<p>There are no cards in this queue. You can review all cards again or return to the page.</p>')
      : finished ? t('<p>You can review again or return to the page. Skipped cards keep their schedule.</p>') : '';
    field('answer').replaceChildren();
    field('answer').hidden = true;
    field('reveal').hidden = finished;
    field('mark').disabled = true;
    field('status').textContent = finished ? '' : scheduleText(card);
    cardView.focus();
  }
  launch.querySelectorAll('[data-review-start]').forEach(button => button.addEventListener('click', () => {
    closeItem();
    opener = button;
    if (storageOK) readHistory();
    updateTotals();
    const mode = button.dataset.reviewStart;
    queue = cards.filter(card => mode === 'all' || (mode === 'new' ? !reviewed(card) : due(card)));
    position = 0;
    dialog.querySelector('#review-title').textContent = title + t(' · Review');
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    toggleDetails(false);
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
  field('origin').addEventListener('click', event => {
    event.preventDefault();
    const card = queue[position];
    if (!card) return;
    dialog.close();
    card.chunk.root.scrollIntoView({ block: 'center' });
    const trigger = card.triggers[0];
    if (trigger) trigger.focus({ preventScroll: true });
    openItem(card, trigger);
  });
  // A citation in a review overlay still leads to the page's numbered source.
  document.addEventListener('click', event => {
    const link = event.target.closest('.knowledge-citation a[href^="#reference-"]');
    if (!link || (!dialog.contains(link) && !itemPanel.contains(link))) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    if (dialog.open) dialog.close();
    closeItem(false);
    requestAnimationFrame(() => {
      target.scrollIntoView({ block: 'start' });
      target.focus({ preventScroll: true });
      window.history.replaceState(null, '', link.hash);
    });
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
    field('grades').hidden = false;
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
  function gradeCurrent(name) {
    const card = queue[position];
    if (!card || field('answer').hidden) return;
    applyGrade(card, name);
    position++;
    render();
  }
  dialog.querySelectorAll('[data-review-grade]').forEach(button =>
    button.addEventListener('click', () => gradeCurrent(button.dataset.reviewGrade)));
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('a, summary')) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); field('next').click(); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); field('prev').click(); }
    if (event.code === 'Space' && event.target === cardView && !field('reveal').hidden) { event.preventDefault(); reveal(); }
    const key = GRADE_ORDER[Number(event.key) - 1];
    if (key && !field('grades').hidden) { event.preventDefault(); gradeCurrent(key); }
  });
})();
