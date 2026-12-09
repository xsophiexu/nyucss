/* The folding fan: a click (or Enter/Space) flicks it. It folds in on itself
   to the left and, without stopping there, opens straight back out to the
   right. It never stays folded. */
(function () {
  'use strict';
  var FOLD_MS = 500; // matches the fold in mail.css (.mail__fan.is-folded)
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.addEventListener('click', function (event) {
    var fan = event.target.closest && event.target.closest('[data-fan]');
    if (!fan || reduce || fan.classList.contains('is-folded')) return;
    fan.classList.add('is-folded');
    setTimeout(function () { fan.classList.remove('is-folded'); }, FOLD_MS);
  });
})();
