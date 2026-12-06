(function () {
  'use strict';
  const root = document.querySelector('[data-knowledge-search]');
  if (!root) return;
  const catalog = JSON.parse(root.querySelector('[data-search-catalog]').textContent);
  const scope = root.dataset.scope;
  const input = root.querySelector('input');
  const grid = root.querySelector('#knowledge-grid');
  const status = root.querySelector('[role="status"]');
  const empty = root.querySelector('[data-search-empty]');
  const clear = root.querySelector('.knowledge-search-clear');
  const heading = root.querySelector('[data-results-heading]');
  const baseurl = document.currentScript.dataset.baseurl || '';
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const entriesById = new Map(catalog.entries.map(entry => [entry.id, entry]));
  function inScope(entry) {
    if (!scope || (entry.collection_ids || []).includes(scope)) return true;
    const visited = new Set();
    let parentId = entry.parent_id;
    while (parentId && !visited.has(parentId)) {
      if (parentId === scope) return true;
      visited.add(parentId);
      parentId = entriesById.get(parentId)?.parent_id;
    }
    return false;
  }
  const records = catalog.entries.filter(inScope).map(entry => ({
    entry,
    text: normalize([entry.title, entry.summary, entry.context || '', ...entry.keywords].join(' '))
  }));
  function update() {
    const tokens = normalize(input.value).trim().split(/\s+/).filter(Boolean);
    let matches = records.filter(({ entry, text }) => tokens.length
      ? tokens.every(token => text.includes(token))
      : scope
        ? (entry.collection_ids || []).includes(scope) || (entry.parent_id === scope && (entry.kind === root.dataset.defaultKind || entry.kind === 'group'))
        : entry.kind === root.dataset.defaultKind || entry.kind === 'collection');
    if (tokens.length) {
      const score = ({ entry }) => tokens.reduce((total, token) => total + (normalize(entry.title).includes(token) ? 1 : 0), 0);
      matches.sort((a, b) => score(b) - score(a));
    } else if (root.dataset.defaultKind === 'field') {
      matches.sort((a, b) => a.entry.title < b.entry.title ? -1 : a.entry.title > b.entry.title ? 1 : 0);
    }
    // One review target per concept, while retaining all topic placements in
    // the index so scoped searches can still find the local presentation.
    if (tokens.length) {
      const seen = new Set();
      matches = matches.filter(({entry}) => {
        const key = entry.canonical_id || entry.id;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    clear.hidden = !input.value;
    heading.textContent = tokens.length ? catalog.results : root.dataset.browseHeading;
    grid.classList.toggle('knowledge-grid--results', tokens.length > 0);
    grid.replaceChildren(...matches.map(({ entry }) => {
      const card = document.createElement('li');
      card.className = 'knowledge-card';
      const context = document.createElement('p');
      context.className = 'knowledge-card-context';
      context.textContent = [catalog.types[entry.kind], entry.context].filter(Boolean).join(' · ');
      const title = document.createElement('h3');
      if (entry.url) {
        const link = document.createElement('a');
        link.href = baseurl + entry.url;
        link.textContent = entry.title;
        title.append(link);
      } else title.textContent = entry.title;
      const summary = document.createElement('p');
      summary.textContent = entry.summary;
      card.append(context, title, summary);
      return card;
    }));
    empty.hidden = matches.length !== 0;
    status.textContent = tokens.length ? catalog.count.replace('{count}', matches.length) : '';
  }
  input.addEventListener('input', update);
  clear.addEventListener('click', () => { input.value = ''; update(); input.focus(); });
  root.querySelector('.knowledge-search').hidden = false;
})();
