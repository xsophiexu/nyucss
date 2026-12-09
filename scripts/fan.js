/* The folding fan: a click (or Enter/Space) folds it shut, another opens it. */
(function () {
  'use strict';
  document.addEventListener('click', function (event) {
    var fan = event.target.closest && event.target.closest('[data-fan]');
    if (!fan) return;
    var folded = fan.getAttribute('aria-pressed') !== 'true';
    fan.setAttribute('aria-pressed', folded ? 'true' : 'false');
    fan.setAttribute('aria-label', folded ? 'Open the fan' : 'Fold the fan');
  });
})();
