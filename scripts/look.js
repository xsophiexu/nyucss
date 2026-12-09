/* Design exploration only: ?look=desk | headline | stamps | letter switches the page's look.
   Remove this file, and the looks not chosen in styles/looks.css, once one is picked. */
(function () {
  'use strict';
  var match = /[?&]look=(desk|headline|stamps|letter)\b/.exec(window.location.search);
  if (!match || !document.body) return;
  document.body.className = document.body.className.replace(/look-[a-z]+/, 'look-' + match[1]);
})();
