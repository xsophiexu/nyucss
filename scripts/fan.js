/* The folding fan: a click (or Enter/Space) folds it in toward the left;
   another click opens it again. */
(function () {
  'use strict';
  document.addEventListener('click', function (event) {
    var fan = event.target.closest && event.target.closest('[data-fan]');
    if (!fan) return;
    var folded = fan.classList.toggle('is-folded');
    fan.setAttribute('aria-pressed', folded ? 'true' : 'false');
    fan.setAttribute('aria-label', folded ? 'Open the fan' : 'Fold the fan');
  });
})();
