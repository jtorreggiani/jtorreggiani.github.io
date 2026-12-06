(function () {
  'use strict';
  const root = document.querySelector('[data-topic-search]');
  if (!root) return;
  const input = root.querySelector('input[type="search"]');
  if (!input) return;
  const clear = root.querySelector('.knowledge-search-clear');
  const status = root.querySelector('[role="status"]');
  const empty = root.querySelector('[data-search-empty]');
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const cards = [...root.querySelectorAll('.knowledge-chunks > li')].map(element => ({
    element,
    // Search the authored content, never a learner's attempt or practice feedback.
    text: normalize([...element.querySelectorAll('h2, .knowledge-cloze-prompt, [data-answer-text]')].map(node => node.textContent).join(' ') + ' ' + element.querySelector('[data-chunk-label]').dataset.chunkLabel + ' ' + [...element.querySelectorAll('img')].map(img => img.alt).join(' '))
  }));
  function update() {
    const tokens = normalize(input.value).trim().split(/\s+/).filter(Boolean);
    let count = 0;
    cards.forEach(({ element, text }) => {
      element.hidden = !tokens.every(token => text.includes(token));
      if (!element.hidden) count++;
    });
    clear.hidden = !input.value;
    empty.hidden = count !== 0;
    status.textContent = tokens.length ? root.dataset.countLabel.replace('{count}', count) : '';
  }
  input.addEventListener('input', update);
  clear.addEventListener('click', () => { input.value = ''; update(); input.focus(); });
  // Keep direct chunk links usable even after filtering this page.
  window.addEventListener('hashchange', () => {
    const target = document.getElementById(window.location.hash.slice(1));
    if (target && root.contains(target)) {
      input.value = ''; update(); target.scrollIntoView(); target.focus({ preventScroll: true });
    }
  });
  root.querySelector('.knowledge-search').hidden = false;
})();
