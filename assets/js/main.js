/* ==========================================================================
   Arekful_shop — точка входа.
   ========================================================================== */
(function () {
  'use strict';

  // Страховка: если инициализация упала, контент всё равно должен быть виден.
  function failSafe() {
    var loader = document.querySelector('[data-preloader]');
    if (loader) loader.classList.add('is-done');
    document.querySelectorAll('[data-reveal], .split-line').forEach(function (el) {
      el.classList.add('is-in');
    });
  }

  function boot() {
    try {
      if (!window.Arekful) return failSafe();
      window.Arekful.init();
    } catch (err) {
      failSafe();
    }
  }

  window.addEventListener('error', failSafe);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
