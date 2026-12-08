/* Explicit language selection preserves the current page, query and fragment.

   Pointer selection navigates on `change`. Keyboard selection waits for Enter,
   Tab, or blur: on Windows browsers arrow keys fire `change` while the select is
   closed, so navigating on the first keypress would strand a keyboard user on
   the first option (WCAG 3.2.2 On Input). Without JS the <noscript> links in
   _includes/language_select.html are the path to the other language. */
(function () {
  'use strict';
  const select = document.querySelector('[data-language-select]');
  if (!select) return;
  const current = select.value;
  let keyboard = false;

  const go = function () {
    if (!select.value || select.value === current) return;
    const destination = new URL(select.value, window.location.origin);
    destination.search = window.location.search;
    destination.hash = window.location.hash;
    window.location.assign(destination.href);
  };

  select.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') { keyboard = false; go(); return; }
    // Anything that can move the selection without opening the list defers.
    if (event.key !== 'Tab' && event.key !== 'Escape') keyboard = true;
  });
  select.addEventListener('change', function () { if (!keyboard) go(); });
  select.addEventListener('blur', function () { if (keyboard) { keyboard = false; go(); } });
})();
