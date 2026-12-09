/* The envelope and what is inside it.

   - The envelope is a button. Opening adds .is-open to the hero; the motion is
     all CSS. The cards become reachable and focus moves to the first video.
   - Videos play one at a time, with sound, from the start the first time.

   Listeners are delegated from the document. */
(function () {
  'use strict';
  if (window.__nyucssMail) return;
  window.__nyucssMail = true;

  var VOLUME = 0.35;
  var PLAY_LABEL = 'Play video with sound';
  var PAUSE_LABEL = 'Pause video';

  /* Pages of this site open side by side should not play over each other. */
  var pageId = Math.random().toString(36).slice(2);
  var channel = null;
  try {
    channel = new BroadcastChannel('nyucss-hero-audio');
    channel.onmessage = function (event) {
      if (event.data && event.data.id !== pageId) pauseAll(null);
    };
  } catch (error) { /* no BroadcastChannel: nothing to coordinate */ }

  function boxOf(node) {
    return node && node.closest ? node.closest('[data-video]') : null;
  }

  function pauseAll(except) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-video]'), function (box) {
      if (box !== except) box.querySelector('video').pause();
    });
  }

  function play(box) {
    var video = box.querySelector('video');
    pauseAll(box);
    video.volume = VOLUME;
    if (!box.classList.contains('has-started')) {
      try { video.currentTime = 0; } catch (error) { /* not seekable yet */ }
      box.classList.add('has-started');
    }
    try { if (channel) channel.postMessage({ id: pageId }); } catch (error) { /* closed */ }
    var started = video.play();
    if (started && started.catch) {
      started.catch(function () {
        // Sound was refused: play muted rather than not at all.
        video.muted = true;
        video.play().catch(function () {});
      });
    }
  }

  function showState(box, playing) {
    box.classList.toggle('is-playing', playing);
    var toggle = box.querySelector('[data-video-toggle]');
    if (toggle) toggle.setAttribute('aria-label', playing ? PAUSE_LABEL : PLAY_LABEL);
  }

  function openEnvelope(button) {
    var hero = button.closest('.hero');
    if (!hero || hero.classList.contains('is-open')) return;
    hero.classList.add('is-open');
    button.setAttribute('aria-expanded', 'true');
    var cards = hero.querySelector('[data-event-cards]');
    if (cards) cards.removeAttribute('inert');
    var first = cards && cards.querySelector('[data-video-toggle]');
    if (first) first.focus({ preventScroll: true });
    button.hidden = true; // it has done its job; the cards take over
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target.closest) return;

    var envelope = target.closest('[data-envelope-open]');
    if (envelope) {
      openEnvelope(envelope);
      return;
    }

    var box = boxOf(target);
    if (!box || !(target.closest('[data-video-toggle]') || target.tagName === 'VIDEO')) return;
    var video = box.querySelector('video');
    if (video.paused) play(box);
    else video.pause();
  });

  /* play and pause do not bubble, so listen on the way down. */
  document.addEventListener('play', function (event) {
    var box = boxOf(event.target);
    if (box) showState(box, true);
  }, true);

  document.addEventListener('pause', function (event) {
    var box = boxOf(event.target);
    if (box) showState(box, false);
  }, true);

  /* Something else may redraw the markup and drop our classes (the design
     canvas does). While a video is running, put its state back. */
  document.addEventListener('timeupdate', function (event) {
    var box = boxOf(event.target);
    if (!box || event.target.paused) return;
    if (!box.classList.contains('has-started')) box.classList.add('has-started');
    if (!box.classList.contains('is-playing')) showState(box, true);
  }, true);
})();
