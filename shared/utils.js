/* === GHL shared utils === */
/* IIFE wrapper, no global leak. */

(function () {
  'use strict';

  // Run once DOM ready
  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  // Expose namespace
  window.KWD = window.KWD || {};
  window.KWD.ready = ready;

  // Smooth-scroll any [data-scroll] anchor
  ready(function () {
    document.querySelectorAll('[data-scroll]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        var target = document.querySelector(el.getAttribute('href'));
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  });
})();
