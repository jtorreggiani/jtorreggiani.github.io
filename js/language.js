/* Explicit language selection preserves the current page, query and fragment. */
(function () {
  'use strict';
  const select = document.getElementById('language-select');
  if (!select) return;
  select.addEventListener('change', function () {
    if (!select.value) return;
    const destination = new URL(select.value, window.location.origin);
    destination.search = window.location.search;
    destination.hash = window.location.hash;
    window.location.assign(destination.href);
  });
})();
