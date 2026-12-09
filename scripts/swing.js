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

  // How each kind swings. The small fan tassel is light and lively; the big
  // knot on the envelope (data-swing="gentle") is heavy: a slow, soft sway.
  var FEEL = {
    lively: { push: 0.07, spring: 0.045, damp: 0.9, max: 14, kick: 3 },
    gentle: { push: 0.005, spring: 0.01, damp: 0.95, max: 5, kick: 0.12 }
  };

  var items = [];      // { el, angle, speed }
  var running = false;
  var last = null;

  function itemFor(el) {
    for (var i = 0; i < items.length; i++) if (items[i].el === el) return items[i];
    var item = { el: el, angle: 0, speed: 0, feel: FEEL[el.getAttribute('data-swing')] || FEEL.lively };
    items.push(item);
    return item;
  }

  function step() {
    var moving = false;
    items.forEach(function (item) {
      if (!item.el.isConnected) return;
      var f = item.feel;
      item.speed = (item.speed - item.angle * f.spring) * f.damp;
      item.angle += item.speed;
      if (Math.abs(item.angle) > f.max) {   // stop at the limit rather than pushing against it
        item.angle = Math.sign(item.angle) * f.max;
        item.speed = 0;
      }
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
    var swings = document.querySelectorAll('[data-swing]');
    for (var i = 0; i < swings.length; i++) {
      var r = swings[i].getBoundingClientRect();
      if (!r.width) continue;
      var near = now.x > r.left - REACH && now.x < r.right + REACH &&
        now.y > r.top - REACH / 2 && now.y < r.bottom + REACH;
      // Marked while the pointer is near, so the envelope can hold still.
      swings[i].classList.toggle('is-near', near);
      if (!near || !dx) continue;
      var item = itemFor(swings[i]);
      // Pushing it to the right swings the bottom right: a negative turn about the top.
      // Each nudge is capped, so a quick flick of the mouse can't throw it about.
      var f = item.feel;
      item.speed += Math.max(-f.kick, Math.min(f.kick, -dx * f.push));
      if (!running) { running = true; requestAnimationFrame(step); }
    }
  }, { passive: true });

  document.addEventListener('click', function (event) {
    var seal = event.target.closest && event.target.closest('[data-inkstamp]');
    if (!seal) return;
    if (seal.closest('.hero.is-open')) return; // stays put once the envelope is open
    seal.classList.remove('is-inked');
    void seal.getBoundingClientRect();
    seal.classList.add('is-inked');
    if (seal.animate) {
      seal.animate([
        { scale: '1', translate: '0 0' },
        { scale: '1.32', translate: '0 -10px', offset: 0.33 },  // lifted well up
        { scale: '0.9', translate: '0 0', offset: 0.58 },       // pressed down, a touch small
        { scale: '1.03', translate: '0 0', offset: 0.78 },      // a small bounce back
        { scale: '1', translate: '0 0' }
      ], { duration: 800, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
    }
  });
})();
