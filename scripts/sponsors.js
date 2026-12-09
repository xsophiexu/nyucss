/* Sponsors: when the logos fit on one line they sit still and centred. When
   they do not, the row becomes a slow, endless strip (a second copy follows the
   first, hidden from screen readers). Re-checked when the page resizes, and
   re-applied if something redraws the markup. */
(function () {
  'use strict';

  function naturalWidth(list) {
    var items = list.querySelectorAll('.sponsor:not([data-clone])');
    var gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    var total = 0;
    for (var i = 0; i < items.length; i++) total += items[i].getBoundingClientRect().width;
    return total + gap * Math.max(0, items.length - 1);
  }

  function clear(list) {
    var clones = list.querySelectorAll('[data-clone]');
    for (var i = 0; i < clones.length; i++) clones[i].remove();
    list.classList.remove('is-moving');
  }

  function update(list) {
    var box = list.parentElement;
    var wasMoving = list.classList.contains('is-moving');
    if (wasMoving) clear(list);
    var fits = naturalWidth(list) <= box.clientWidth;
    if (fits) return;
    var items = list.querySelectorAll('.sponsor');
    for (var i = 0; i < items.length; i++) {
      var copy = items[i].cloneNode(true);
      copy.setAttribute('data-clone', '');
      copy.setAttribute('aria-hidden', 'true');
      copy.removeAttribute('aria-label');
      copy.removeAttribute('role');
      list.appendChild(copy);
    }
    list.classList.add('is-moving');
  }

  function setUp(list) {
    if (list.__sponsors) return;
    list.__sponsors = true;
    var pending = false;
    function soon() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; update(list); });
    }
    soon();
    if (window.ResizeObserver) new ResizeObserver(soon).observe(list.parentElement);
    else window.addEventListener('resize', soon);
  }

  function start() {
    var lists = document.querySelectorAll('[data-sponsors]');
    for (var i = 0; i < lists.length; i++) setUp(lists[i]);
  }

  start();
  /* The canvas can redraw the markup: pick up a fresh list if that happens. */
  if (window.MutationObserver) {
    new MutationObserver(function () {
      var lists = document.querySelectorAll('[data-sponsors]');
      for (var i = 0; i < lists.length; i++) {
        if (!lists[i].__sponsors) setUp(lists[i]);
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
})();
