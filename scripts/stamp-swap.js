/* Stamps you can move. Click a stamp and it is pressed into the PLACE STAMP
   box on the postcard, at the club stamp's size; whichever stamp was there
   goes down to the loose stamps at the bottom. Click the stamp in the box to
   peel it off again: it goes to a free spot at the bottom, or, if both are
   taken, sits off to the side of the box where the club stamp starts. That
   stamp comes down to the bottom as soon as another one is stamped. On
   phones, where the box is hidden, the club stamp's own corner is the box.

   Each stamp stays where it is in the page and is moved with the translate,
   rotate and scale properties, worked out from where things are on screen, so
   any tilt of the postcard or zoom of the page is accounted for. */
(function () {
  'use strict';
  if (window.__nyucssStamps) return;
  window.__nyucssStamps = true;

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var state = null; // { stamps: {name: el}, place: {name: spot}, spots: {spot: geometry} }

  function center(rect) {
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function clear(el) {
    el.style.translate = '';
    el.style.rotate = '';
    el.style.scale = '';
  }

  function ownRotate(el) {
    var r = getComputedStyle(el).rotate;
    var n = parseFloat(r);
    return isNaN(n) ? 0 : n;
  }

  /* The parent's frame on screen, found by nudging the element: how far one
     local pixel of translate moves it along x and along y. */
  function frame(el) {
    var t = el.style.transition;
    el.style.transition = 'none';
    var a = center(el.getBoundingClientRect());
    el.style.translate = '100px 0px';
    var b = center(el.getBoundingClientRect());
    el.style.translate = '0px 100px';
    var c = center(el.getBoundingClientRect());
    el.style.translate = '';
    el.style.transition = t;
    var ex = { x: (b.x - a.x) / 100, y: (b.y - a.y) / 100 };
    var ey = { x: (c.x - a.x) / 100, y: (c.y - a.y) / 100 };
    return {
      ex: ex,
      ey: ey,
      k: Math.sqrt(ex.x * ex.x + ex.y * ex.y),
      angle: Math.atan2(ex.y, ex.x) * 180 / Math.PI
    };
  }

  /* Turn a move on screen into the element's own translate. */
  function toLocal(f, dx, dy) {
    var det = f.ex.x * f.ey.y - f.ey.x * f.ex.y;
    return {
      x: (dx * f.ey.y - dy * f.ey.x) / det,
      y: (dy * f.ex.x - dx * f.ex.y) / det
    };
  }

  function measure() {
    var stamps = {};
    Array.prototype.forEach.call(document.querySelectorAll('[data-stamp]'), function (el) {
      stamps[el.getAttribute('data-stamp')] = el;
      clear(el);
      el.style.transition = 'none';
      el.style.transform = 'none'; // measure without the hover lift
    });
    if (!stamps.panda) return null;

    var info = {};
    Object.keys(stamps).forEach(function (name) {
      var el = stamps[name];
      var f = frame(el);
      info[name] = {
        el: el,
        frame: f,
        c: center(el.getBoundingClientRect()),
        h: el.offsetHeight * f.k, // height on screen
        angle: f.angle + ownRotate(el)
      };
    });

    var spots = {};
    Object.keys(info).forEach(function (name) {
      spots['home:' + name] = { c: info[name].c, h: info[name].h, angle: info[name].angle };
    });

    Object.keys(stamps).forEach(function (name) {
      stamps[name].style.transform = '';
      stamps[name].style.transition = '';
    });

    var slot = document.querySelector('[data-stamp-slot]');
    var slotShown = slot && slot.offsetWidth > 0 && getComputedStyle(slot).display !== 'none';
    if (slotShown) {
      var sf = frame(slot);
      var sr = slot.getBoundingClientRect();
      spots.slot = {
        c: center(sr),
        h: info.panda.h, // the size the club stamp has always been
        angle: sf.angle + 1.5
      };
    } else {
      spots.slot = spots['home:panda'];
    }
    return { info: info, spots: spots, slotShown: slotShown };
  }

  /* The translate, rotate and scale that put a stamp on a spot. */
  function poseFor(name, spotName, m) {
    var s = m.info[name];
    var spot = m.spots[spotName];
    var d = toLocal(s.frame, spot.c.x - s.c.x, spot.c.y - s.c.y);
    return {
      translate: d.x.toFixed(2) + 'px ' + d.y.toFixed(2) + 'px',
      rotate: (spot.angle - s.frame.angle).toFixed(2) + 'deg',
      scale: (spot.h / s.h).toFixed(4)
    };
  }

  function apply(name, pose) {
    var el = state.info[name].el;
    el.style.translate = pose.translate;
    el.style.rotate = pose.rotate;
    el.style.scale = pose.scale;
  }

  function currentPose(name) {
    var cs = getComputedStyle(state.info[name].el);
    return { translate: cs.translate === 'none' ? '0px 0px' : cs.translate,
      rotate: cs.rotate === 'none' ? '0deg' : cs.rotate,
      scale: cs.scale === 'none' ? '1' : cs.scale };
  }

  function fly(name, spotName, lift) {
    var from = currentPose(name);
    var to = poseFor(name, spotName, state);
    var el = state.info[name].el;
    apply(name, to);
    state.place[name] = spotName;
    if (reduce || !el.animate) return;
    var up = (parseFloat(to.scale) * 1.14).toFixed(4);
    el.classList.add('is-flying');
    var anim = el.animate(lift ? [
      { translate: from.translate, rotate: from.rotate, scale: from.scale },
      { translate: to.translate, rotate: to.rotate, scale: up, offset: 0.62 },
      { translate: to.translate, rotate: to.rotate, scale: (parseFloat(to.scale) * 0.96).toFixed(4), offset: 0.84 },
      { translate: to.translate, rotate: to.rotate, scale: to.scale }
    ] : [
      { translate: from.translate, rotate: from.rotate, scale: from.scale },
      { translate: to.translate, rotate: to.rotate, scale: to.scale }
    ], { duration: lift ? 720 : 620, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
    anim.onfinish = anim.oncancel = function () { el.classList.remove('is-flying'); };
    if (lift && spotName === 'slot') fold(el, anim);
  }

  /* Laid on like a real stamp: its left edge is stuck down first and lies
     flat on the card, the rest bent up off the page along a crease; then the
     rest folds down onto the card. A flat copy clipped to the edge strip
     rides along with it and is removed when it lands. */
  var CREASE = 26; // percent of the width
  function fold(el, flight) {
    var edge = el.cloneNode(true);
    edge.removeAttribute('id');
    edge.removeAttribute('data-stamp');
    edge.classList.add('is-flying');
    edge.setAttribute('aria-hidden', 'true');
    edge.style.pointerEvents = 'none';
    edge.style.clipPath = 'inset(-10% ' + (100 - CREASE) + '% -10% -10%)';
    el.parentNode.insertBefore(edge, el.nextSibling);
    edge.animate(flight.effect.getKeyframes(), { duration: 720, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
    el.style.clipPath = 'inset(-10% -10% -10% ' + CREASE + '%)';
    var origin = CREASE + '% 50%';
    var bend = el.animate([
      { transform: 'perspective(500px) rotateY(0deg)', transformOrigin: origin, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' },
      { transform: 'perspective(500px) rotateY(-60deg)', transformOrigin: origin, offset: 0.4 },
      { transform: 'perspective(500px) rotateY(-54deg)', transformOrigin: origin, offset: 0.64, easing: 'cubic-bezier(0.55, 0, 0.8, 0.3)' },
      { transform: 'perspective(500px) rotateY(5deg)', transformOrigin: origin, offset: 0.9, easing: 'ease-out' },
      { transform: 'perspective(500px) rotateY(0deg)', transformOrigin: origin }
    ], { duration: 860, easing: 'linear' });
    bend.onfinish = bend.oncancel = function () {
      el.style.clipPath = '';
      if (edge.parentNode) edge.parentNode.removeChild(edge);
    };
  }

  var OFF = 'home:panda'; // beside the box, where the club stamp starts

  /* A free spot at the bottom (its own first), or null. */
  function freeBottom(name) {
    var taken = {};
    Object.keys(state.place).forEach(function (other) {
      if (other !== name) taken[state.place[other]] = true;
    });
    var bottom = Object.keys(state.spots).filter(function (spot) {
      return spot !== 'slot' && spot !== OFF && !taken[spot];
    });
    if (bottom.indexOf('home:' + name) !== -1) return 'home:' + name;
    return bottom[0] || null;
  }

  function stampAt(spot, except) {
    var found = null;
    Object.keys(state.place).forEach(function (other) {
      if (other !== except && state.place[other] === spot) found = other;
    });
    return found;
  }

  function press(name) {
    var el = state.info[name].el;
    if (reduce || !el.animate) return;
    var s = parseFloat(currentPose(name).scale) || 1;
    el.animate([{ scale: String(s) }, { scale: String(s * 0.94) }, { scale: String(s) }],
      { duration: 260, easing: 'ease-out' });
  }

  function setUp() {
    var m = measure();
    if (!m) return;
    var place = {};
    Object.keys(m.info).forEach(function (name) { place[name] = 'home:' + name; });
    if (!m.slotShown) place.panda = 'slot';
    state = { info: m.info, spots: m.spots, slotShown: m.slotShown, place: place };
    Object.keys(place).forEach(function (name) {
      if (place[name] !== 'home:' + name) apply(name, poseFor(name, place[name], state));
    });
  }

  /* After a resize, measure again and put every stamp straight back. */
  function remeasure() {
    if (!state) return setUp();
    var place = state.place;
    var m = measure();
    if (!m) return;
    if (m.slotShown !== state.slotShown) return setUp();
    state.info = m.info;
    state.spots = m.spots;
    Object.keys(place).forEach(function (name) {
      if (place[name] !== 'home:' + name) apply(name, poseFor(name, place[name], state));
    });
  }

  document.addEventListener('click', function (event) {
    var el = event.target.closest && event.target.closest('[data-stamp]');
    if (!el) return;
    if (!state || !state.info[el.getAttribute('data-stamp')] || state.info[el.getAttribute('data-stamp')].el !== el) setUp();
    if (!state) return;
    var name = el.getAttribute('data-stamp');
    var from = state.place[name];
    if (from === 'slot') {
      if (!state.slotShown) { press(name); return; }
      fly(name, freeBottom(name) || OFF, true);
      return;
    }
    var occupant = stampAt('slot', name);
    var off = state.slotShown ? stampAt(OFF, name) : null;
    fly(name, 'slot', true);
    // Whatever leaves the box, or was sitting off beside it, comes down to
    // the bottom: to the spot just freed, or to any free one.
    [occupant, off].forEach(function (other) {
      if (!other) return;
      var to = from !== OFF && from !== 'slot' && !stampAt(from, other) ? from : freeBottom(other);
      fly(other, to || OFF, false);
    });
  });

  var timer = null;
  window.addEventListener('resize', function () {
    clearTimeout(timer);
    timer = setTimeout(remeasure, 150);
  });

  if (document.readyState === 'complete') setUp();
  else window.addEventListener('load', setUp);
})();
