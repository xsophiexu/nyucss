/* Class-year picker: a button that opens a small list of radio options.

   Opens on hover of the "class of" line (only while no year is picked), and on
   Tab, Enter, Down or a click. Closes shortly after the pointer leaves, on Esc,
   or when a year is picked; picking moves focus to the send button.

   Listeners are delegated from the document, so any number of pickers work
   without set-up code. */
(function () {
  'use strict';
  if (window.__nyucssYearPicker) return;
  window.__nyucssYearPicker = true;

  var CLOSE_DELAY_MS = 450;
  var states = new WeakMap();

  function stateOf(picker) {
    var state = states.get(picker);
    if (!state) {
      state = { hold: false, timer: 0 };
      states.set(picker, state);
    }
    return state;
  }

  function pickerOf(node) {
    return node && node.closest ? node.closest('[data-year-picker]') : null;
  }

  function triggerOf(picker) { return picker.querySelector('[data-year-trigger]'); }
  function listOf(picker) { return picker.querySelector('[data-year-list]'); }
  function checkedOf(picker) { return picker.querySelector('input[type="radio"]:checked'); }

  function optionsOf(picker) {
    return Array.prototype.slice.call(picker.querySelectorAll('input[type="radio"]'));
  }

  function open(picker) {
    var trigger = triggerOf(picker);
    if (trigger.disabled) return;
    clearTimeout(stateOf(picker).timer);
    listOf(picker).hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
  }

  function close(picker) {
    clearTimeout(stateOf(picker).timer);
    listOf(picker).hidden = true;
    triggerOf(picker).setAttribute('aria-expanded', 'false');
  }

  function focusOption(picker) {
    open(picker);
    var option = checkedOf(picker) || optionsOf(picker)[0];
    if (option) option.focus();
  }

  /* Show the picked year on the line and hand focus to the send button. */
  function commit(picker, option) {
    var trigger = triggerOf(picker);
    var value = picker.querySelector('[data-year-value]');
    var isYear = /^\d{4}$/.test(option.value);
    if (value) value.textContent = option.value;
    trigger.setAttribute('aria-label', 'Graduating year: ' + option.value);
    picker.classList.add('has-value');
    picker.classList.toggle('is-bare', !isYear); // "alumni", not "class of alumni"
    stateOf(picker).hold = true;
    close(picker);
    var form = picker.closest('form');
    var send = form && form.querySelector('[data-send]');
    if (send) send.focus();
  }

  document.addEventListener('mouseover', function (event) {
    var picker = pickerOf(event.target);
    if (!picker) return;
    var state = stateOf(picker);
    clearTimeout(state.timer);
    if (!state.hold && listOf(picker).hidden && !checkedOf(picker)) open(picker);
  });

  document.addEventListener('mouseout', function (event) {
    var picker = pickerOf(event.target);
    if (!picker || (event.relatedTarget && picker.contains(event.relatedTarget))) return;
    var state = stateOf(picker);
    state.hold = false;
    clearTimeout(state.timer);
    state.timer = setTimeout(function () {
      if (!picker.matches(':hover') && !listOf(picker).contains(document.activeElement)) close(picker);
    }, CLOSE_DELAY_MS);
  });

  document.addEventListener('focusin', function (event) {
    var picker = pickerOf(event.target);
    if (!picker || event.target !== triggerOf(picker)) return;
    var state = stateOf(picker);
    if (state.hold) {
      state.hold = false; // focus came back after a pick or Esc: stay closed
      return;
    }
    open(picker);
  });

  document.addEventListener('focusout', function (event) {
    var picker = pickerOf(event.target);
    if (!picker) return;
    setTimeout(function () {
      if (!picker.contains(document.activeElement) && !picker.matches(':hover')) close(picker);
    }, 0);
  });

  document.addEventListener('click', function (event) {
    var picker = pickerOf(event.target);
    if (!picker || !event.target.closest('[data-year-trigger]')) return;
    open(picker);
    if (event.detail === 0) focusOption(picker); // Enter or Space on the button
  });

  document.addEventListener('keydown', function (event) {
    var picker = pickerOf(event.target);
    if (!picker) return;
    var key = event.key;

    if (event.target === triggerOf(picker)) {
      if (key === 'ArrowDown') {
        event.preventDefault();
        focusOption(picker);
      } else if (key === 'Escape') {
        close(picker);
      }
      return;
    }

    if (!event.target.matches('input[type="radio"]')) return;
    var options = optionsOf(picker);
    var index = options.indexOf(event.target);

    if (key === 'ArrowDown' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowLeft') {
      // Move without picking; the browser would otherwise check the next radio.
      event.preventDefault();
      var step = key === 'ArrowDown' || key === 'ArrowRight' ? 1 : -1;
      options[(index + step + options.length) % options.length].focus();
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      event.target.checked = true;
      event.target.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (key === 'Escape') {
      event.preventDefault();
      stateOf(picker).hold = true;
      close(picker);
      triggerOf(picker).focus();
    }
  });

  document.addEventListener('change', function (event) {
    var picker = pickerOf(event.target);
    if (picker && event.target.matches('input[type="radio"]')) commit(picker, event.target);
  });
})();
