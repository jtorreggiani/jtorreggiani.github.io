(function () {
  'use strict';
  const root = document.querySelector('[data-topic-search]');
  const copyNode = root && root.querySelector('[data-practice-copy]');
  if (!copyNode) return;
  const copy = JSON.parse(copyNode.textContent);
  const control = root.querySelector('[data-answer-visibility]');
  const states = [];
  const characters = text => Array.from(text.normalize('NFC'));
  // Accept keyboard equivalents of typographic punctuation, but preserve accents,
  // case, words, and mathematical symbols. Composition is validated only when done.
  const key = char => char.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\u00a0/g, ' ');
  const equal = (a, b) => a !== undefined && b !== undefined && key(a) === key(b);
  const format = (template, values) => template.replace(/\{(\w+)\}/g, (_, name) => values[name]);
  function node(tag, className, text) {
    const result = document.createElement(tag);
    if (className) result.className = className;
    if (text !== undefined) result.textContent = text;
    return result;
  }
  function textarea(id, label, heading, hint) {
    const input = node('textarea', 'knowledge-typing-input');
    input.id = id;
    input.rows = 1;
    input.spellcheck = false;
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('aria-labelledby', heading + ' ' + label);
    input.setAttribute('aria-describedby', hint);
    return input;
  }
  // Align insertions and omissions so a single missing character does not mark
  // every following character wrong. Bound work for unusually long answers.
  function align(expected, actual) {
    const n = expected.length, m = actual.length;
    if ((n + 1) * (m + 1) > 1000000) {
      return Array.from({length: Math.max(n, m)}, (_, i) => ({
        kind: i >= m ? 'missing' : equal(expected[i], actual[i]) ? 'correct' : 'incorrect',
        text: actual[i] === undefined ? expected[i] : actual[i]
      }));
    }
    const columns = m + 1;
    const costs = new Uint16Array((n + 1) * columns);
    for (let i = 0; i <= n; i++) costs[i * columns] = i;
    for (let j = 0; j <= m; j++) costs[j] = j;
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        costs[i * columns + j] = Math.min(
          costs[(i - 1) * columns + j] + 1,
          costs[i * columns + j - 1] + 1,
          costs[(i - 1) * columns + j - 1] + (equal(expected[i - 1], actual[j - 1]) ? 0 : 1)
        );
      }
    }
    let i = n, j = m;
    const result = [];
    while (i || j) {
      const cost = costs[i * columns + j];
      if (i && j && cost === costs[(i - 1) * columns + j - 1] + (equal(expected[i - 1], actual[j - 1]) ? 0 : 1)) {
        result.push({kind: equal(expected[i - 1], actual[j - 1]) ? 'correct' : 'incorrect', text: actual[j - 1]});
        i--; j--;
      } else if (j && cost === costs[i * columns + j - 1] + 1) {
        result.push({kind: 'incorrect', text: actual[--j]});
      } else {
        result.push({kind: 'missing', text: expected[--i]});
      }
    }
    return result.reverse();
  }
  function addPractice(state, answerNode, heading) {
    const expected = characters(answerNode.textContent.trim());
    // Short results, formulas, and cloze completions remain ordinary reveals.
    const prose = expected.join('');
    if (state.card.dataset.chunkType === 'cloze' || prose.split(/\s+/).length < 3 || !/[.!?]$/.test(prose)) return;
    const base = state.card.id;
    const recall = node('div', 'knowledge-recall');
    const recallLabel = node('label', 'visually-hidden', copy.recall);
    recallLabel.id = base + '-recall-label';
    recallLabel.htmlFor = base + '-recall';
    const recallHint = node('p', 'knowledge-practice-hint', copy.recall_hint);
    recallHint.id = base + '-recall-hint';
    const attempt = textarea(base + '-recall', recallLabel.id, heading.id, recallHint.id);
    attempt.placeholder = copy.placeholder;
    attempt.maxLength = Math.min(12000, prose.length * 3 + 200);
    recall.append(recallLabel, attempt, recallHint);
    state.card.append(recall);
    function resizeRecall() {
      if (!attempt.getClientRects().length) return;
      attempt.style.height = 'auto';
      const style = getComputedStyle(attempt);
      attempt.style.height = (attempt.scrollHeight + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth)) + 'px';
    }
    attempt.addEventListener('input', resizeRecall);
    state.resize = resizeRecall;

    const guided = node('div', 'knowledge-guided');
    const guideLabel = node('label', 'visually-hidden', copy.guided);
    guideLabel.id = base + '-guided-label';
    guideLabel.htmlFor = base + '-guided';
    const hint = node('p', 'knowledge-practice-hint', copy.guided_hint);
    hint.id = base + '-guided-hint';
    const surface = node('div', 'knowledge-typing-surface');
    const target = node('div', 'knowledge-typing-target');
    target.setAttribute('aria-hidden', 'true');
    const input = textarea(base + '-guided', guideLabel.id, heading.id, hint.id + ' ' + base + '-answer');
    input.classList.add('knowledge-guided-input');
    input.maxLength = prose.length * 2;
    surface.append(target, input);
    const progress = node('span', 'knowledge-typing-progress');
    const restart = node('button', 'knowledge-practice-restart', copy.restart);
    restart.type = 'button';
    const footer = node('div', 'knowledge-practice-footer');
    footer.append(progress, restart);
    const live = node('p', 'knowledge-practice-hint');
    live.setAttribute('role', 'status');
    live.setAttribute('aria-live', 'polite');
    const comparison = node('div', 'knowledge-comparison');
    comparison.hidden = true;
    const comparisonLabel = node('p', 'knowledge-practice-label', copy.attempt);
    const compared = node('p', 'knowledge-compared-text');
    const comparisonStatus = node('p', 'knowledge-practice-hint');
    const legend = node('p', 'knowledge-practice-hint', copy.legend);
    comparison.append(comparisonLabel, compared, comparisonStatus, legend);
    guided.append(guideLabel, surface, hint, footer, live, comparison);
    state.details.insertBefore(guided, state.details.querySelector('.knowledge-answer-copy'));
    answerNode.id = base + '-answer';
    answerNode.classList.add('visually-hidden');

    const history = window.knowledgePracticeHistory;
    let recallRun = null, guidedRun = null, recallDirty = false;
    function start(mode) {
      return {id: window.crypto.randomUUID(), card: base, mode,
        startedAt: new Date().toISOString(), clock: performance.now(),
        entered: 0, errors: 0};
    }
    function save(run, outcome, text, accuracy, length) {
      if (!history || !run) return;
      const elapsedMs = Math.max(0, performance.now() - run.clock);
      const {clock, ...record} = run;
      history.save({...record, outcome, text, updatedAt: new Date().toISOString(), elapsedMs,
        accuracy, wpm: elapsedMs > 0 ? length / 5 / (elapsedMs / 60000) : 0});
    }
    function recallInput(event) {
      if (!history || event.isComposing) return;
      if (!recallRun && !attempt.value) return;
      if (!recallRun || recallRun.checked) recallRun = start('recall');
      recallDirty = true;
      save(recallRun, 'in-progress', attempt.value, null, characters(attempt.value).length);
    }
    attempt.addEventListener('input', recallInput);
    attempt.addEventListener('compositionend', recallInput);
    let accepted = '', caret = 0, composing = false;
    function render() {
      const length = characters(accepted).length;
      target.replaceChildren(
        node('span', 'knowledge-typed-correct', expected.slice(0, length).join('')),
        node('span', 'knowledge-typed-pending', expected.slice(length).join(''))
      );
      progress.textContent = format(copy.progress, {correct: length, total: expected.length});
      surface.classList.toggle('is-complete', length === expected.length);
    }
    function validate() {
      if (composing) return;
      const typed = characters(input.value);
      if (history && (!guidedRun || !guidedRun.completed) && input.value !== accepted) {
        if (!guidedRun) guidedRun = start('guided');
        const previous = characters(accepted);
        let prefix = 0, suffix = 0;
        while (prefix < previous.length && prefix < typed.length && equal(previous[prefix], typed[prefix])) prefix++;
        while (suffix < previous.length - prefix && suffix < typed.length - prefix && equal(previous[previous.length - 1 - suffix], typed[typed.length - 1 - suffix])) suffix++;
        const inserted = typed.slice(prefix, typed.length - suffix);
        guidedRun.entered += inserted.length;
        guidedRun.errors += inserted.filter((char, index) => !equal(char, expected[prefix + index])).length;
      }
      if (typed.length <= expected.length && typed.every((char, index) => equal(char, expected[index]))) {
        accepted = input.value;
        caret = input.selectionStart;
        live.textContent = typed.length === expected.length ? copy.complete : '';
        input.removeAttribute('aria-invalid');
      } else {
        input.value = accepted;
        input.setSelectionRange(caret, caret);
        live.textContent = copy.incorrect;
        input.setAttribute('aria-invalid', 'true');
      }
      if (guidedRun && !guidedRun.completed) {
        const length = characters(accepted).length;
        const complete = length === expected.length;
        save(guidedRun, complete ? 'completed' : 'in-progress', accepted,
          guidedRun.entered ? 100 * (guidedRun.entered - guidedRun.errors) / guidedRun.entered : 0, length);
        guidedRun.completed = complete;
      }
      // Keep the overlay aligned; its height is provided by the complete target.
      input.scrollTop = 0;
      render();
    }
    input.addEventListener('input', validate);
    input.addEventListener('compositionstart', () => { composing = true; });
    input.addEventListener('compositionend', () => { composing = false; validate(); });
    input.addEventListener('select', () => { if (!composing) caret = input.selectionStart; });
    restart.addEventListener('click', () => {
      guidedRun = null;
      accepted = ''; caret = 0; input.value = ''; live.textContent = '';
      input.removeAttribute('aria-invalid'); render(); input.focus();
    });
    state.practice = function (opening) {
      recall.hidden = state.details.open;
      if (!recall.hidden) resizeRecall();
      if (opening) {
        comparison.hidden = attempt.value.length === 0;
        if (!comparison.hidden) {
          const parts = align(expected, characters(attempt.value));
          const counts = {correct: 0, incorrect: 0, missing: 0};
          const fragment = document.createDocumentFragment();
          for (const part of parts) {
            counts[part.kind]++;
            fragment.append(node('span', 'knowledge-compare-' + part.kind, part.text));
          }
          if (recallDirty && recallRun) {
            const total = counts.correct + counts.incorrect + counts.missing;
            save(recallRun, 'checked', attempt.value, total ? 100 * counts.correct / total : 0, characters(attempt.value).length);
            recallRun.checked = true;
            recallDirty = false;
          }
          compared.replaceChildren(fragment);
          comparisonStatus.textContent = format(copy.comparison, counts);
        }
      }
    };
    render();
  }

  root.querySelectorAll('.knowledge-chunk').forEach(card => {
    const details = card.querySelector('details');
    const heading = card.querySelector('h2');
    const answer = card.querySelector('[data-answer-text]');
    if (!details || !heading || !answer) return;
    heading.id = card.id + '-question';
    const state = {card, details, wasOpen: false};
    states.push(state);
    addPractice(state, answer, heading);
    function sync() {
      const opening = details.open && !state.wasOpen;
      if (state.practice) state.practice(opening);
      state.wasOpen = details.open;
      card.classList.toggle('is-answer-shown', details.open);
    }
    state.sync = sync;
    details.addEventListener('toggle', sync);
    card.addEventListener('click', event => {
      if (event.target.closest('summary, a, button, textarea, input, select, label')) return;
      if (window.getSelection().toString()) return;
      details.open = !details.open;
      sync();
    });
    card.addEventListener('keydown', event => {
      if (event.target === card && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault(); details.open = !details.open; sync();
      }
    });
    card.classList.add('is-interactive');
    sync();
  });
  control.addEventListener('change', () => {
    const open = control.value === 'shown';
    // "All" includes cards currently hidden by the topic search.
    states.forEach(state => { state.details.open = open; state.sync(); });
  });
  function resizeInputs() { states.forEach(state => { if (state.resize) state.resize(); }); }
  window.addEventListener('resize', resizeInputs);
  root.addEventListener('input', event => {
    if (event.target.matches('input[type="search"]')) requestAnimationFrame(resizeInputs);
  });
  root.querySelector('.knowledge-search-clear').addEventListener('click', () => requestAnimationFrame(resizeInputs));
  control.closest('label').hidden = false;
})();
