/* Small physical touches in the hero.

   - Tassels ([data-swing]) hang still until the pointer moves near them; then
     they swing with the pointer's movement and settle back, like a spring.
   - The EST. seal ([data-inkstamp]) is a rubber stamp: a click lifts it and
     presses it down again.

   Nothing moves for people who ask for reduced motion. */
(function () {
  'use strict';
  if (window.__nyucssSwing) return;
  window.__nyucssSwing = true;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var REACH = 46;      // px around a tassel that counts as near
  var PUSH = 0.07;     // how much pointer speed turns into swing
  var SPRING = 0.045;  // pull back to rest
  var DAMP = 0.9;      // how quickly the swing dies down
  var MAX = 14;        // degrees either way

  var items = [];      // { el, angle, speed }
  var running = false;
  var last = null;

  function itemFor(el) {
    for (var i = 0; i < items.length; i++) if (items[i].el === el) return items[i];
    var item = { el: el, angle: 0, speed: 0 };
    items.push(item);
    return item;
  }

  function step() {
    var moving = false;
    items.forEach(function (item) {
      if (!item.el.isConnected) return;
      item.speed = (item.speed - item.angle * SPRING) * DAMP;
      item.angle = Math.max(-MAX, Math.min(MAX, item.angle + item.speed));
      if (Math.abs(item.angle) < 0.02 && Math.abs(item.speed) < 0.02) {
        item.angle = 0;
        item.speed = 0;
        item.el.style.rotate = '';
      } else {
        item.el.style.rotate = item.angle.toFixed(2) + 'deg';
        moving = true;
      }
    });
    running = moving;
    if (moving) requestAnimationFrame(step);
  }

  document.addEventListener('pointermove', function (event) {
    if (event.pointerType === 'touch') return;
    var now = { x: event.clientX, y: event.clientY };
    var dx = last ? now.x - last.x : 0;
    last = now;
    if (!dx) return;
    var swings = document.querySelectorAll('[data-swing]');
    for (var i = 0; i < swings.length; i++) {
      var r = swings[i].getBoundingClientRect();
      if (!r.width) continue;
      var near = now.x > r.left - REACH && now.x < r.right + REACH &&
        now.y > r.top - REACH / 2 && now.y < r.bottom + REACH;
      if (!near) continue;
      var item = itemFor(swings[i]);
      // Pushing it to the right swings the bottom right: a negative turn about the top.
      item.speed += -dx * PUSH;
      if (!running) { running = true; requestAnimationFrame(step); }
    }
  }, { passive: true });

  document.addEventListener('click', function (event) {
    var seal = event.target.closest && event.target.closest('[data-inkstamp]');
    if (!seal) return;
    seal.classList.remove('is-inked');
    void seal.getBoundingClientRect();
    seal.classList.add('is-inked');
    if (seal.animate) {
      seal.animate([
        { scale: '1', translate: '0 0' },
        { scale: '1.1', translate: '0 -8px', offset: 0.35 },
        { scale: '0.95', translate: '0 0', offset: 0.55 },
        { scale: '1', translate: '0 0' }
      ], { duration: 650, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
    }
  });
})();
