/* ==========================================================================
   Arekful_shop — эффекты: tilt карточек, параллакс, фоновое видео.
   Всё опционально и отключается при prefers-reduced-motion / слабых устройствах.
   ========================================================================== */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  var saveData = navigator.connection && navigator.connection.saveData;

  /* ------------------------------------------------------------------------
     Tilt для карточек услуг
     ------------------------------------------------------------------------ */
  function initTilt() {
    var cards = document.querySelectorAll('[data-tilt]');
    if (!cards.length || !fine.matches || reduce.matches) return;

    Array.prototype.forEach.call(cards, function (card) {
      var raf = null;
      var target = { x: 0, y: 0 };

      function apply() {
        raf = null;
        card.style.transform =
          'perspective(1000px) rotateX(' + target.x.toFixed(2) + 'deg) rotateY(' +
          target.y.toFixed(2) + 'deg) translateY(-4px)';
      }

      card.addEventListener('mousemove', function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        target.x = -py * 3.2;
        target.y = px * 3.2;
        if (!raf) raf = requestAnimationFrame(apply);
      }, { passive: true });

      card.addEventListener('mouseleave', function () {
        if (raf) cancelAnimationFrame(raf);
        raf = null;
        card.style.transform = '';
      });
    });
  }

  /* ------------------------------------------------------------------------
     Лёгкий параллакс для медиа
     ------------------------------------------------------------------------ */
  function initParallax() {
    var items = document.querySelectorAll('[data-parallax]');
    if (!items.length || reduce.matches) return;

    var ticking = false;

    function update() {
      ticking = false;
      var vh = window.innerHeight;
      Array.prototype.forEach.call(items, function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        var speed = parseFloat(el.getAttribute('data-parallax')) || 0.08;
        var offset = (r.top + r.height / 2 - vh / 2) * speed;
        el.style.transform = 'translate3d(0,' + offset.toFixed(1) + 'px,0) scale(1.06)';
      });
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  /* ------------------------------------------------------------------------
     Фоновое видео: грузим только на десктопе и только когда нужно
     ------------------------------------------------------------------------ */
  function initVideo() {
    var videos = document.querySelectorAll('[data-bg-video]');
    if (!videos.length) return;

    var canPlay = !reduce.matches && !saveData && window.innerWidth > 860;

    Array.prototype.forEach.call(videos, function (video) {
      if (!canPlay) {
        video.removeAttribute('autoplay');
        return;
      }

      var src = video.getAttribute('data-src');
      if (!src) return;

      function load() {
        if (video.dataset.loaded) return;
        video.dataset.loaded = '1';
        video.src = src;
        video.load();
        var p = video.play();
        if (p && p.catch) p.catch(function () { /* автоплей может быть запрещён */ });
      }

      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              load();
              if (video.dataset.loaded && video.paused) {
                var p = video.play();
                if (p && p.catch) p.catch(function () {});
              }
            } else if (!video.paused) {
              video.pause();
            }
          });
        }, { rootMargin: '200px' });
        io.observe(video);
      } else {
        load();
      }

      video.addEventListener('error', function () {
        video.style.display = 'none';
      });
    });
  }

  function init() {
    initTilt();
    initParallax();
    initVideo();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
