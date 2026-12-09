/* Mailing-list form on the postcard.

   - Up/Down move between the lines; Enter moves to the next line, never sends.
   - Problems appear as grey messages under the button, and the button reads
     "fix and retry" until they are fixed.
   - A non-NYU address gets a tip and "confirm send"; sending again goes through.
   - Once sent, the card keeps what was written, shows the SENT postmark and
     offers an undo.

   Listeners are delegated from the document. */
(function () {
  'use strict';
  if (window.__nyucssSignup) return;
  window.__nyucssSignup = true;

  var EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var NYU_ADDRESS = /@nyu\.edu$/i;
  var UNDO_FADE_MS = 420;

  var TEXT = {
    send: 'join NYU CSS',
    fix: 'fix and retry',
    confirm: 'confirm send',
    emailMissing: 'we’ll need your email',
    emailWrong: 'that email looks incorrect',
    yearMissing: 'pick your class year',
    tip: 'tip: your nyu email works best, click send again to use this one',
    sent: 'sent: you’re on the list'
  };

  function formOf(node) {
    return node && node.closest ? node.closest('[data-signup]') : null;
  }

  function emailOf(form) { return form.querySelector('input[name="email"]'); }
  function sendOf(form) { return form.querySelector('[data-send]'); }
  function undoOf(form) { return form.querySelector('[data-undo]'); }
  function triggerOf(form) { return form.querySelector('[data-year-trigger]'); }
  function messageOf(form, key) { return form.querySelector('[data-message="' + key + '"]'); }

  /* The lines Up/Down and Enter move between. */
  function linesOf(form) {
    return [form.querySelector('input[name="name"]'), emailOf(form), triggerOf(form)].filter(Boolean);
  }

  function lineFor(form, key) {
    if (key === 'email') return emailOf(form).closest('.signup__line');
    if (key === 'year') return form.querySelector('[data-year-picker]');
    return null;
  }

  function say(form, key, text) {
    var message = messageOf(form, key);
    if (!message) return;
    message.textContent = text || '';
    var line = lineFor(form, key);
    if (line) line.classList.toggle('has-error', !!text);
    if (key === 'email') emailOf(form).setAttribute('aria-invalid', text ? 'true' : 'false');
  }

  function says(form, key) {
    var message = messageOf(form, key);
    return !!(message && message.textContent);
  }

  /* The button always tells you what the next press does. */
  function syncButton(form) {
    var send = sendOf(form);
    var label = form.querySelector('[data-send-label]');
    var hasError = says(form, 'email') || says(form, 'year');
    var hasTip = says(form, 'tip');
    label.textContent = hasError ? TEXT.fix : hasTip ? TEXT.confirm : TEXT.send;
    send.classList.toggle('is-fix', hasError);
    send.classList.toggle('is-confirm', !hasError && hasTip);
  }

  function lock(form, locked) {
    Array.prototype.forEach.call(form.querySelectorAll('.signup__input'), function (input) {
      input.readOnly = locked;
    });
    var trigger = triggerOf(form);
    if (trigger) trigger.disabled = locked;
    sendOf(form).hidden = locked;
    undoOf(form).hidden = !locked;
  }

  function markSent(form) {
    var postcard = form.closest('.postcard');
    if (!postcard) return;
    var sendHadFocus = document.activeElement === sendOf(form);
    postcard.classList.add('is-sent');
    lock(form, true);
    form.querySelector('[data-status]').textContent = TEXT.sent;
    if (sendHadFocus) undoOf(form).focus({ preventScroll: true });
  }

  function undoSent(form) {
    var postcard = form.closest('.postcard');
    if (!postcard || postcard.classList.contains('is-unsending')) return;
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    postcard.classList.add('is-unsending'); // the postmark lifts first
    setTimeout(function () {
      postcard.classList.remove('is-sent', 'is-unsending');
      lock(form, false);
      delete form.dataset.tried;
      delete form.dataset.warned;
      form.querySelector('[data-status]').textContent = '';
      syncButton(form);
      var email = emailOf(form);
      email.focus();
      email.select();
    }, still ? 0 : UNDO_FADE_MS);
  }

  document.addEventListener('keydown', function (event) {
    var form = formOf(event.target);
    if (!form) return;
    var lines = linesOf(form);
    var index = lines.indexOf(event.target);
    if (index < 0) return;
    var isInput = event.target.tagName === 'INPUT';
    var key = event.key;

    if (key === 'Enter' && isInput) {
      event.preventDefault(); // Enter never sends
      if (index < lines.length - 1) lines[index + 1].focus();
    } else if (key === 'ArrowDown' && index < lines.length - 1) {
      event.preventDefault();
      lines[index + 1].focus();
    } else if (key === 'ArrowUp' && index > 0) {
      event.preventDefault();
      lines[index - 1].focus();
    }
  });

  document.addEventListener('input', function (event) {
    var form = formOf(event.target);
    if (!form || event.target !== emailOf(form)) return;
    say(form, 'email', '');
    say(form, 'tip', '');
    syncButton(form);
  });

  /* A badly shaped address is also pointed out when you leave the line. */
  document.addEventListener('focusout', function (event) {
    var form = formOf(event.target);
    if (!form || event.target !== emailOf(form) || event.target.readOnly) return;
    var value = event.target.value.trim();
    if (value && !EMAIL_SHAPE.test(value)) {
      say(form, 'email', TEXT.emailWrong);
      syncButton(form);
    }
  });

  document.addEventListener('change', function (event) {
    var form = formOf(event.target);
    if (!form || event.target.name !== 'year') return;
    say(form, 'year', '');
    syncButton(form);
  });

  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!form.matches || !form.matches('[data-signup]')) return;

    var value = emailOf(form).value.trim();
    var blocked = false;

    if (!value) {
      say(form, 'email', TEXT.emailMissing);
      blocked = true;
    } else if (!EMAIL_SHAPE.test(value)) {
      say(form, 'email', TEXT.emailWrong);
      blocked = true;
    } else if (!NYU_ADDRESS.test(value) && form.dataset.warned !== value) {
      say(form, 'email', '');
      say(form, 'tip', TEXT.tip);
      form.dataset.warned = value; // the same address sent again goes through
      blocked = true;
    } else {
      say(form, 'email', '');
      say(form, 'tip', '');
    }

    if (!form.querySelector('input[name="year"]:checked')) {
      say(form, 'year', TEXT.yearMissing);
      blocked = true;
    } else {
      say(form, 'year', '');
    }

    syncButton(form);

    event.preventDefault(); // the card stays on the page: nothing opens elsewhere

    if (!blocked) {
      setTimeout(function () { markSent(form); }, 0);
      return;
    }

    var messages = form.querySelector('[data-messages]');
    if (form.dataset.tried && messages) {
      messages.classList.remove('is-flash');
      void messages.offsetWidth; // restart the flash
      messages.classList.add('is-flash');
    }
    form.dataset.tried = '1';

    var wrongLine = form.querySelector('.signup__line.has-error');
    var target = wrongLine
      ? wrongLine.querySelector('.signup__input, [data-year-trigger]')
      : sendOf(form);
    if (target) target.focus();
  });

  document.addEventListener('click', function (event) {
    var undo = event.target.closest && event.target.closest('[data-undo]');
    var form = undo && formOf(undo);
    if (form) undoSent(form);
  });
})();
