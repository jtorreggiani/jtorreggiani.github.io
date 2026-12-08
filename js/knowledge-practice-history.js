(function () {
  'use strict';
  // Personal development data never leaves this browser or enters the checkout.
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return;
  const root = document.querySelector('[data-topic-search]');
  if (!root) return;
  const storageKey = 'knowledge-practice-history-v1';
  const es = document.documentElement.lang === 'es';
  const panel = document.createElement('dialog');
  panel.className = 'knowledge-history-drawer';
  panel.setAttribute('aria-labelledby', 'knowledge-history-title');
  const title = document.createElement('h2');
  title.id = 'knowledge-history-title';
  title.textContent = es ? 'Historial de práctica' : 'Practice history';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'knowledge-history-close';
  close.textContent = '×';
  close.setAttribute('aria-label', es ? 'Cerrar historial' : 'Close history');
  close.addEventListener('click', () => panel.close());
  const question = document.createElement('p');
  question.className = 'knowledge-history-question';
  const note = document.createElement('p');
  note.className = 'knowledge-history-note';
  note.textContent = es
    ? 'Guardado solo en este navegador. El tiempo incluye pausas. La precisión compara texto, no significado.'
    : 'Saved only in this browser. Time includes pauses. Accuracy compares text, not meaning.';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const list = document.createElement('ol');
  list.className = 'knowledge-history-list';
  panel.append(close, title, question, note, status, list);
  document.body.append(panel);
  let selectedCard = null;
  root.querySelectorAll('.knowledge-chunk').forEach(card => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'knowledge-history-button';
    button.setAttribute('aria-label', (es ? 'Historial de práctica: ' : 'Practice history: ') + card.querySelector('h2').textContent);
    button.setAttribute('aria-haspopup', 'dialog');
    button.title = es ? 'Historial de práctica' : 'Practice history';
    button.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2.6 7M3 4v7h7"/><path d="M12 7v5l3 2"/></svg>';
    button.addEventListener('click', () => {
      selectedCard = card;
      question.textContent = card.querySelector('h2').textContent;
      render();
      panel.showModal();
    });
    card.append(button);
  });
  let failed = false;
  function read() {
    const value = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(value)) throw new Error('Invalid practice history');
    return value;
  }
  function failure() {
    failed = true;
    status.textContent = es ? 'No se pudo guardar o leer el historial local.' : 'Local history could not be saved or read.';
  }
  function render() {
    try {
      const aliases = JSON.parse(selectedCard.dataset.reviewAliases || '[]');
      const records = read().filter(record => record.locale === document.documentElement.lang && (
        record.canonicalId ? record.canonicalId === selectedCard.dataset.canonicalId :
          aliases.some(alias => alias.topic === record.topic && alias.card === record.card) ||
          (record.topic === root.dataset.topicId && record.card === selectedCard.id)
      ));
      if (!failed) status.textContent = es ? `${records.length} registros en esta tarjeta. Se muestran los últimos 20.` : `${records.length} records for this card. Showing the latest 20.`;
      list.replaceChildren();
      records.slice(-20).reverse().forEach(record => {
        const item = document.createElement('li');
        const kind = record.mode === 'guided' ? (es ? 'Copia' : 'Typing') : (es ? 'Recuerdo' : 'Recall');
        const state = record.outcome === 'checked' ? (es ? 'comprobado' : 'checked') : record.outcome === 'completed' ? (es ? 'completado' : 'completed') : (es ? 'en curso' : 'in progress');
        const heading = document.createElement('h3');
        heading.textContent = `${kind} · ${state}`;
        const time = document.createElement('time');
        time.dateTime = record.updatedAt;
        time.textContent = new Date(record.updatedAt).toLocaleString();
        const metrics = document.createElement('dl');
        const values = [
          [es ? 'Duración' : 'Duration', `${(record.elapsedMs / 1000).toFixed(1)} s`],
          [es ? 'Velocidad' : 'Speed', `${record.wpm.toFixed(1)} ${es ? 'palabras/min' : 'WPM'}`],
          [es ? 'Precisión' : 'Accuracy', record.accuracy === null ? '–' : `${record.accuracy.toFixed(1)}%`],
          [es ? 'Inicio' : 'Started', new Date(record.startedAt).toLocaleString()]
        ];
        values.forEach(([label, value]) => {
          const term = document.createElement('dt');
          const detail = document.createElement('dd');
          term.textContent = label; detail.textContent = value;
          metrics.append(term, detail);
        });
        const text = document.createElement('p');
        text.className = 'knowledge-history-attempt';
        text.textContent = record.text;
        item.append(heading, time, metrics, text);
        list.append(item);
      });
    } catch (_) { failure(); }
  }
  window.knowledgePracticeHistory = {
    save(record) {
      try {
        const records = read();
        const card = document.getElementById(record.card);
        const entry = {...record, canonicalId: card?.dataset.canonicalId, topic: root.dataset.topicId, locale: document.documentElement.lang};
        const index = records.findIndex(item => item.id === entry.id);
        if (index < 0) records.push(entry); else records[index] = entry;
        localStorage.setItem(storageKey, JSON.stringify(records));
        failed = false;
        if (panel.open) render();
      } catch (_) { failure(); }
    }
  };
  window.addEventListener('storage', () => { if (panel.open) render(); });
})();
