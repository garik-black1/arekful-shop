/* ==========================================================================
   Arekful_shop — UI-модуль.
   Без зависимостей. Все блоки инициализируются только если есть в DOM.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.AREKFUL_CONFIG || {};
  var DATA = window.AREKFUL_DATA || { services: [], projects: [], faq: [] };

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function on(el, evt, fn, opts) {
    if (el) el.addEventListener(evt, fn, opts);
  }

  function formatPrice(n) {
    return new Intl.NumberFormat('ru-RU').format(n) + ' \u20BD';
  }

  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

  /* ------------------------------------------------------------------------
     Preloader
     ------------------------------------------------------------------------ */
  function initPreloader() {
    var el = $('[data-preloader]');
    if (!el) return;

    var skip = reduceMotion || new URLSearchParams(window.location.search).has('nopreloader');
    if (skip) {
      el.classList.add('is-done');
      return;
    }

    var counter = $('[data-preloader-count]', el);
    var start = null;
    var duration = 850;

    el.classList.add('is-ready');

    function tick(ts) {
      if (!start) start = ts;
      var p = clamp((ts - start) / duration, 0, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      if (counter) counter.textContent = String(Math.round(eased * 100)).padStart(2, '0');

      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        setTimeout(function () {
          el.classList.add('is-done');
          document.body.classList.add('is-ready');
          setTimeout(function () { el.setAttribute('hidden', ''); }, 1000);
        }, 140);
      }
    }

    requestAnimationFrame(tick);

    // Страховка: если rAF остановлен (фоновая вкладка, сбой), снимаем занавес.
    setTimeout(function () {
      el.classList.add('is-done');
      document.body.classList.add('is-ready');
    }, 2600);
  }

  /* ------------------------------------------------------------------------
     Header / progress
     ------------------------------------------------------------------------ */
  function initHeader() {
    var header = $('[data-header]');
    if (!header) return;

    var lastY = window.scrollY;
    var ticking = false;

    function update() {
      var y = window.scrollY;
      header.classList.toggle('is-scrolled', y > 24);

      if (y > 560 && y > lastY + 4) {
        header.classList.add('is-hidden');
      } else if (y < lastY - 4 || y < 120) {
        header.classList.remove('is-hidden');
      }

      lastY = y;
      ticking = false;
    }

    on(window, 'scroll', function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });

    update();
  }

  function initProgress() {
    var bar = $('[data-progress]');
    if (!bar) return;

    var ticking = false;

    function update() {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var p = h > 0 ? window.scrollY / h : 0;
      bar.style.transform = 'scaleX(' + clamp(p, 0, 1) + ')';
      ticking = false;
    }

    on(window, 'scroll', function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });

    update();
  }

  /* ------------------------------------------------------------------------
     Mobile menu
     ------------------------------------------------------------------------ */
  function initMenu() {
    var menu = $('[data-menu]');
    var burger = $('[data-burger]');
    var close = $('[data-menu-close]');
    if (!menu || !burger) return;

    var back = null;
    var background = [burger.closest('header'), $('#main'), $('footer'), $('.skip-link')].filter(Boolean);
    var current = $('.menu__nav a[href="./' + document.body.dataset.page + '.html"]', menu);
    if (current) current.setAttribute('aria-current', 'page');

    function bindBack() {
      var app = window.Telegram?.WebApp;
      if (back || !menu.classList.contains('is-open') || !app?.BackButton || !app.isVersionAtLeast('6.1')) return;
      back = app.BackButton;
      back.onClick(closeMenu);
      back.show();
    }

    function open() {
      menu.inert = false;
      menu.scrollTop = 0;
      menu.classList.add('is-open');
      menu.setAttribute('aria-hidden', 'false');
      burger.setAttribute('aria-expanded', 'true');
      document.body.classList.add('is-locked');
      close.focus({ preventScroll: true });
      background.forEach(function (el) { el.inert = true; });
      bindBack();
    }

    function closeMenu() {
      if (!menu.classList.contains('is-open')) return;
      if (back) {
        back.offClick(closeMenu);
        back.hide();
        back = null;
      }
      background.forEach(function (el) { el.inert = false; });
      document.body.classList.remove('is-locked');
      burger.setAttribute('aria-expanded', 'false');
      menu.classList.remove('is-open');
      burger.focus({ preventScroll: true });
      menu.inert = true;
      menu.setAttribute('aria-hidden', 'true');
    }

    on(document, 'mini-ready', bindBack);
    on(window, 'pagehide', closeMenu);
    on(burger, 'click', open);
    on(close, 'click', closeMenu);
    $$('a', menu).forEach(function (link) { on(link, 'click', closeMenu); });
    on(document, 'keydown', function (e) {
      if (!menu.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeMenu();
      if (e.key !== 'Tab') return;
      var last = $('.menu__tg', menu);
      if ((e.shiftKey && document.activeElement === close) || (!e.shiftKey && document.activeElement === last)) {
        e.preventDefault();
        (e.shiftKey ? last : close).focus();
      }
    });
    on(window, 'resize', function () {
      if (window.innerWidth > 1100) closeMenu();
    });
  }

  /* ------------------------------------------------------------------------
     Custom cursor
     ------------------------------------------------------------------------ */
  function initCursor() {
    if (!finePointer || reduceMotion) return;

    var cursor = $('[data-cursor]');
    if (!cursor) return;

    var dot = $('.cursor__dot', cursor);
    var ring = $('.cursor__ring', cursor);
    var x = window.innerWidth / 2;
    var y = window.innerHeight / 2;
    var rx = x;
    var ry = y;
    var active = false;

    on(window, 'mousemove', function (e) {
      if (!active) {
        active = true;
        document.body.classList.add('has-cursor');
      }
      x = e.clientX;
      y = e.clientY;
      if (dot) dot.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)';
    }, { passive: true });

    function loop() {
      rx += (x - rx) * 0.16;
      ry += (y - ry) * 0.16;
      if (ring) ring.style.transform = 'translate(' + rx + 'px,' + ry + 'px) translate(-50%,-50%)';
      requestAnimationFrame(loop);
    }

    if (!reduceMotion) requestAnimationFrame(loop);

    var hoverables = 'a, button, .work-card, .service-row, .acc__btn, .chip, .filter, input, textarea, select';

    on(document, 'mouseover', function (e) {
      if (e.target.closest && e.target.closest(hoverables)) cursor.classList.add('is-hover');
    });

    on(document, 'mouseout', function (e) {
      if (e.target.closest && e.target.closest(hoverables)) cursor.classList.remove('is-hover');
    });

    on(document, 'mouseleave', function () { cursor.style.opacity = '0'; });
    on(document, 'mouseenter', function () { cursor.style.opacity = '1'; });
  }

  /* ------------------------------------------------------------------------
     Reveal / split text
     ------------------------------------------------------------------------ */
  function initReveal() {
    var items = $$('[data-reveal]');
    if (!items.length) return;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    items.forEach(function (el) {
      // Всё, что уже в первом экране, показываем сразу — без ожидания IO.
      var rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 1.15) {
        el.classList.add('is-in');
        return;
      }
      io.observe(el);
    });
  }

  function initSplit() {
    var blocks = $$('[data-split]');
    if (!blocks.length) return;

    var hasLoader = !!$('[data-preloader]');
    var startDelay = hasLoader && !reduceMotion ? 980 : 60;

    blocks.forEach(function (block) {
      var lines = $$('.split-line', block);
      lines.forEach(function (line, i) {
        line.style.setProperty('--line-delay', startDelay + i * 90 + 'ms');
      });
    });
  }

  /* ------------------------------------------------------------------------
     Магнитные кнопки
     ------------------------------------------------------------------------ */
  function initMagnetic() {
    if (!finePointer || reduceMotion) return;

    $$('.btn').forEach(function (btn) {
      on(btn, 'mousemove', function (e) {
        var r = btn.getBoundingClientRect();
        var mx = e.clientX - r.left - r.width / 2;
        var my = e.clientY - r.top - r.height / 2;
        btn.style.transform = 'translate(' + mx * 0.06 + 'px,' + my * 0.12 + 'px)';
      });
      on(btn, 'mouseleave', function () {
        btn.style.transform = '';
      });
    });
  }

  /* ------------------------------------------------------------------------
     Превью услуг
     ------------------------------------------------------------------------ */
  function initServicePreview() {
    var rows = $$('[data-service]');
    var figures = $$('[data-preview]');
    if (!rows.length || !figures.length) return;

    function activate(key) {
      rows.forEach(function (row) {
        row.classList.toggle('is-active', row.getAttribute('data-service') === key);
      });
      figures.forEach(function (fig) {
        fig.classList.toggle('is-active', fig.getAttribute('data-preview') === key);
      });
    }

    rows.forEach(function (row) {
      var key = row.getAttribute('data-service');
      on(row, 'mouseenter', function () { activate(key); });
      on(row, 'focus', function () { activate(key); });
    });

    activate(rows[0].getAttribute('data-service'));
  }

  /* ------------------------------------------------------------------------
     Слайдер работ
     ------------------------------------------------------------------------ */
  function initWorks() {
    var track = $('[data-works]');
    if (!track) return;

    var prev = $('[data-works-prev]');
    var next = $('[data-works-next]');
    var bar = $('[data-works-progress]');
    var isDown = false;
    var startX = 0;
    var startLeft = 0;
    var moved = 0;

    function step() {
      var card = track.querySelector('.work-card:not(.is-hidden)');
      if (!card) return 360;
      return card.getBoundingClientRect().width + 20;
    }

    function updateBar() {
      if (!bar) return;
      var max = track.scrollWidth - track.clientWidth;
      var p = max > 0 ? clamp(track.scrollLeft / max, 0, 1) : 0;
      var visible = track.scrollWidth ? track.clientWidth / track.scrollWidth : 1;
      var width = Math.max(10, Math.min(100, visible * 100));
      bar.style.width = width + '%';
      bar.style.transform = 'translateX(' + (p * (100 - width) / width * 100) + '%)';
    }

    on(prev, 'click', function () { track.scrollBy({ left: -step(), behavior: 'smooth' }); });
    on(next, 'click', function () { track.scrollBy({ left: step(), behavior: 'smooth' }); });

    on(track, 'scroll', function () { requestAnimationFrame(updateBar); }, { passive: true });
    on(window, 'resize', updateBar);

    on(track, 'pointerdown', function (e) {
      moved = 0;
      if (e.pointerType === 'touch' || e.target.closest('a') || track.scrollWidth <= track.clientWidth) return;
      isDown = true;
      startX = e.clientX;
      startLeft = track.scrollLeft;
      track.classList.add('is-dragging');
      track.setPointerCapture(e.pointerId);
    });

    on(track, 'pointermove', function (e) {
      if (!isDown) return;
      var dx = e.clientX - startX;
      moved = Math.abs(dx);
      track.scrollLeft = startLeft - dx;
    });

    function endDrag(e) {
      if (!isDown) return;
      isDown = false;
      track.classList.remove('is-dragging');
      if (track.hasPointerCapture && e.pointerId != null && track.hasPointerCapture(e.pointerId)) {
        track.releasePointerCapture(e.pointerId);
      }
    }

    on(track, 'pointerup', endDrag);
    on(track, 'pointercancel', endDrag);
    on(track, 'pointerleave', endDrag);

    on(track, 'click', function (e) {
      if (moved > 8) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    on(track, 'keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); track.scrollBy({ left: step(), behavior: 'smooth' }); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); track.scrollBy({ left: -step(), behavior: 'smooth' }); }
    });

    updateBar();
  }

  /* ------------------------------------------------------------------------
     Фильтры портфолио
     ------------------------------------------------------------------------ */
  function initFilters() {
    var buttons = $$('[data-filter]');
    var cards = $$('[data-work-cat]');
    if (!buttons.length || !cards.length) return;

    buttons.forEach(function (btn) {
      on(btn, 'click', function () {
        var value = btn.getAttribute('data-filter');
        buttons.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        cards.forEach(function (card) {
          var show = value === 'all' || card.getAttribute('data-work-cat') === value;
          card.classList.toggle('is-hidden', !show);
        });

        var track = $('[data-works]');
        if (track) track.scrollTo({ left: 0, behavior: 'smooth' });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Аккордеон
     ------------------------------------------------------------------------ */
  function initAccordion() {
    var items = $$('.acc');
    items.forEach(function (item) {
      var btn = $('.acc__btn', item);
      var panel = $('.acc__panel', item);
      if (!btn || !panel) return;

      if (!panel.id) panel.id = 'acc-panel-' + Math.random().toString(36).slice(2, 8);
      btn.setAttribute('aria-controls', panel.id);
      panel.setAttribute('aria-hidden', item.classList.contains('is-open') ? 'false' : 'true');
      btn.setAttribute('aria-expanded', item.classList.contains('is-open') ? 'true' : 'false');

      on(btn, 'click', function () {
        var isOpen = item.classList.contains('is-open');
        var group = item.closest('[data-accordion-single]');

        if (group && !isOpen) {
          $$('.acc', group).forEach(function (other) {
            if (other === item) return;
            other.classList.remove('is-open');
            var ob = $('.acc__btn', other);
            var op = $('.acc__panel', other);
            if (ob) ob.setAttribute('aria-expanded', 'false');
            if (op) op.setAttribute('aria-hidden', 'true');
          });
        }

        item.classList.toggle('is-open', !isOpen);
        btn.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
        panel.setAttribute('aria-hidden', isOpen ? 'true' : 'false');
      });
    });
  }

  /* ------------------------------------------------------------------------
     Калькулятор
     ------------------------------------------------------------------------ */
  function initCalc() {
    var root = $('[data-calc]');
    if (!root) return;

    var select = $('[data-calc-service]', root);
    var optionsBox = $('[data-calc-options]', root);
    var sumEl = $('[data-calc-sum]', root);
    var termEl = $('[data-calc-term]', root);
    var listEl = $('[data-calc-list]', root);
    var cta = $('[data-calc-cta]', root);
    var services = DATA.services || [];

    services.forEach(function (s) {
      if (select.querySelector('option[value="' + s.id + '"]')) return;
      var opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.title + ' — от ' + formatPrice(s.from);
      select.appendChild(opt);
    });

    function currentService() {
      return services.filter(function (s) { return s.id === select.value; })[0] || services[0];
    }

    function renderOptions() {
      var service = currentService();
      optionsBox.innerHTML = '';
      (service.calcOptions || []).forEach(function (key) {
        var opt = DATA.calcOptions[key];
        if (!opt) return;
        var label = document.createElement('label');
        label.className = 'chip';
        label.innerHTML =
          '<input type="checkbox" value="' + key + '" data-calc-option>' +
          '<span>' + opt.label + ' +' + formatPrice(opt.price) + '</span>';
        optionsBox.appendChild(label);
      });
    }

    function update() {
      var service = currentService();
      var sum = service.calcBase;
      var days = 3;
      var chosen = [];
      var termMatch = String(service.term).match(/\d+/);
      if (termMatch) days = parseInt(termMatch[0], 10);

      $$('[data-calc-option]', root).forEach(function (input) {
        if (!input.checked) return;
        var opt = DATA.calcOptions[input.value];
        if (!opt) return;
        sum += opt.price;
        days += opt.days;
        chosen.push({ label: opt.label, price: opt.price });
      });

      var min = Math.min(sum, 20000);
      var max = Math.min(20000, min + (chosen.length ? 2000 : 3000));

      if (sumEl) {
        sumEl.innerHTML = 'от ' + formatPrice(min) + (max > min ? ' <small>до ' + formatPrice(max) + '</small>' : '');
      }
      if (termEl) termEl.textContent = '≈ ' + days + '–' + (days + 2) + ' дней';
      if (listEl) {
        listEl.innerHTML = chosen.map(function (c) {
          return '<li><span>' + c.label + '</span><span>+' + formatPrice(c.price) + '</span></li>';
        }).join('');
      }
      if (cta) {
        cta.setAttribute('data-service', service.id);
        cta.setAttribute('data-estimate', String(min));
      }
    }

    on(select, 'change', function () {
      renderOptions();
      update();
    });

    on(optionsBox, 'change', update);

    on(cta, 'click', function (e) {
      e.preventDefault();
      var service = currentService();
      var sum = cta.getAttribute('data-estimate') || String(service.from);
      try {
        sessionStorage.setItem('arekful:calc', JSON.stringify({
          service: service.id,
          title: service.title,
          estimate: sum,
        }));
      } catch (err) { /* приватный режим — не критично */ }
      window.location.href = './contacts.html?service=' + encodeURIComponent(service.id) + '&estimate=' + encodeURIComponent(sum);
    });

    var initial = new URLSearchParams(window.location.search).get('service');
    if (initial && select.querySelector('option[value="' + initial + '"]')) select.value = initial;

    renderOptions();
    update();
  }

  /* ------------------------------------------------------------------------
     Модальное окно
     ------------------------------------------------------------------------ */
  function modalApi() {
    var dialog = $('[data-modal]');
    var content = $('[data-modal-content]');
    if (!dialog || !content) return null;

    function open(html) {
      content.innerHTML = html;
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
      $$('[data-modal-dismiss]', dialog).forEach(function (el) {
        on(el, 'click', function () { close(); });
      });
      var focusable = dialog.querySelector('button, a');
      if (focusable) setTimeout(function () { focusable.focus(); }, 50);
    }

    function close() {
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      else dialog.removeAttribute('open');
    }

    on($('[data-modal-close]'), 'click', close);

    on(dialog, 'click', function (e) {
      var panel = $('.modal__panel', dialog);
      if (panel && !panel.contains(e.target)) close();
    });

    return { open: open, close: close, dialog: dialog };
  }

  function initTelegramLinks() {
    var modal = modalApi();

    $$('[data-telegram]').forEach(function (link) {
      if (CFG.telegram) {
        link.setAttribute('href', CFG.telegram);
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        return;
      }
      on(link, 'click', function (e) {
        e.preventDefault();
        if (!modal) return;
        modal.open(
          '<h3>Telegram скоро появится</h3>' +
          '<p>Прямая ссылка на Telegram ещё не добавлена — это временная заглушка. ' +
          'Оставьте заявку через форму: ответим и продолжим общение там, где удобно.</p>' +
          '<a class="btn btn--dark" href="./contacts.html#form" data-modal-dismiss><span>Перейти к форме</span>' +
          '<svg class="icon" aria-hidden="true"><use href="#i-arrow"></use></svg></a>'
        );
      });
    });

    $$('[data-channel]').forEach(function (link) {
      if (CFG.telegramChannel) {
        link.setAttribute('href', CFG.telegramChannel);
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        return;
      }
      on(link, 'click', function (e) {
        e.preventDefault();
        if (!modal) return;
        modal.open(
          '<h3>Канал уже готовится</h3>' +
          '<p>Ссылка на Telegram-канал появится здесь чуть позже. ' +
          'Пока посмотрите демонстрационные концепты ниже — они показывают подход и уровень работ.</p>' +
          '<a class="btn btn--dark" href="#works" data-modal-dismiss><span>Смотреть концепты</span>' +
          '<svg class="icon" aria-hidden="true"><use href="#i-arrow"></use></svg></a>'
        );
      });
    });
  }

  function initModalStatic() {
    var modal = modalApi();
    $$('[data-modal-open]').forEach(function (btn) {
      on(btn, 'click', function (e) {
        e.preventDefault();
        if (!modal) return;
        modal.open(btn.getAttribute('data-modal-open'));
      });
    });
  }

  /* ------------------------------------------------------------------------
     Форма заявки
     ------------------------------------------------------------------------ */
  function leadText(payload) {
    var lines = [
      'Заявка с сайта Arekful_shop',
      'Имя: ' + payload.name,
      'Связь: ' + payload.contact,
      'Услуга: ' + (payload.serviceTitle || 'не выбрана'),
      'Бюджет: ' + (payload.budget || 'не указан'),
    ];
    if (payload.message) lines.push('Задача: ' + payload.message);
    return lines.join('\n');
  }

  function saveLead(payload) {
    try {
      var key = 'arekful:leads';
      var list = JSON.parse(localStorage.getItem(key) || '[]');
      list.push(payload);
      localStorage.setItem(key, JSON.stringify(list.slice(-30)));
    } catch (err) { /* localStorage может быть недоступен */ }
  }

  function initForm() {
    var form = $('[data-lead-form]');
    if (!form) return;

    var serviceSelect = $('[data-form-service]', form);
    var budgetBox = $('[data-form-budgets]', form);
    var status = $('[data-form-status]', form);
    var submit = $('[type="submit"]', form);
    var textarea = $('textarea', form);

    (DATA.services || []).forEach(function (s) {
      if (serviceSelect.querySelector('option[value="' + s.id + '"]')) return;
      var opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.title + ' — от ' + formatPrice(s.from);
      serviceSelect.appendChild(opt);
    });

    if (budgetBox && !budgetBox.children.length) {
      (DATA.budgets || []).forEach(function (b, i) {
        var label = document.createElement('label');
        label.className = 'chip';
        label.innerHTML =
          '<input type="radio" name="budget" value="' + b + '"' + (i === 0 ? '' : '') + '>' +
          '<span>' + b + '</span>';
        budgetBox.appendChild(label);
      });
    }

    // Предзаполнение из калькулятора или ссылки ?service=
    var params = new URLSearchParams(window.location.search);
    var preselect = params.get('service');
    var estimate = params.get('estimate');

    try {
      var calc = JSON.parse(sessionStorage.getItem('arekful:calc') || 'null');
      if (calc) {
        preselect = calc.service;
        if (!estimate) estimate = calc.estimate;
      }
    } catch (err) { /* ignore */ }

    if (preselect && serviceSelect.querySelector('option[value="' + preselect + '"]')) {
      serviceSelect.value = preselect;
    }

    if (estimate && textarea && !textarea.value) {
      textarea.value = 'Ориентир из калькулятора: от ' + formatPrice(Number(estimate)) + '. Уточните, пожалуйста, смету под задачу.';
    }

    if (textarea) {
      var counter = $('[data-message-count]', form);
      if (counter) {
        var sync = function () { counter.textContent = textarea.value.length + ' / 600'; };
        on(textarea, 'input', sync);
        sync();
      }
    }

    var demoNote = $('[data-form-demo]', form);
    if (demoNote) demoNote.hidden = !(CFG.demo && !CFG.leadEndpoint);

    function setError(name, message) {
      var field = form.querySelector('[data-field="' + name + '"]');
      if (!field) return;
      field.classList.add('has-error');
      var err = $('.field__error', field);
      if (err && message) err.textContent = message;
    }

    function clearErrors() {
      $$('.has-error', form).forEach(function (el) { el.classList.remove('has-error'); });
    }

    on(form, 'submit', function (e) {
      e.preventDefault();
      clearErrors();

      var name = form.elements.name.value.trim();
      var contact = form.elements.contact.value.trim();
      var consent = form.elements.consent.checked;
      var valid = true;

      if (name.length < 2) { setError('name', 'Напишите, как к вам обращаться'); valid = false; }
      if (contact.length < 4) { setError('contact', 'Оставьте Telegram, телефон или почту'); valid = false; }
      if (!consent) {
        var check = form.querySelector('.check');
        if (check) check.classList.add('has-error');
        valid = false;
      }

      if (!valid) return;

      var payload = {
        name: name,
        contact: contact,
        service: serviceSelect.value || '',
        serviceTitle: serviceSelect.options[serviceSelect.selectedIndex]
          ? serviceSelect.options[serviceSelect.selectedIndex].text.split(' — ')[0]
          : '',
        budget: (form.querySelector('input[name="budget"]:checked') || {}).value || '',
        message: (form.elements.message.value || '').trim(),
        page: window.location.pathname,
        ts: new Date().toISOString(),
      };

      submit.disabled = true;
      var initialLabel = submit.innerHTML;
      submit.innerHTML = '<span>Отправляем…</span>';

      function done(text, isError) {
        submit.disabled = false;
        submit.innerHTML = initialLabel;
        if (status) {
          status.textContent = text;
          status.classList.toggle('is-error', !!isError);
          status.classList.add('is-visible');
        }
      }

      function fallback() {
        saveLead(payload);
        done('Заявка сохранена. Скопируйте текст и отправьте его в удобном канале — ссылка появится здесь после запуска.', false);
        var copyBtn = $('[data-copy-lead]');
        if (!copyBtn && status) {
          copyBtn = document.createElement('button');
          copyBtn.type = 'button';
          copyBtn.className = 'btn btn--ghost btn--sm';
          copyBtn.setAttribute('data-copy-lead', '');
          copyBtn.style.marginTop = '10px';
          copyBtn.innerHTML = '<span>Скопировать заявку</span>';
          status.appendChild(copyBtn);
          on(copyBtn, 'click', function () {
            copyText(leadText(payload));
            copyBtn.innerHTML = '<span>Скопировано</span>';
          });
        }
        form.reset();
      }

      if (!CFG.leadEndpoint) {
        setTimeout(fallback, 550);
        return;
      }

      fetch(CFG.leadEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          done('Заявка отправлена. Ответим в течение рабочего дня — обычно быстрее.', false);
          form.reset();
        })
        .catch(function () {
          fallback();
        });
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(function () { legacyCopy(text); });
    } else {
      legacyCopy(text);
    }
  }

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (err) { /* ignore */ }
    document.body.removeChild(ta);
  }

  /* ------------------------------------------------------------------------
     Мелочи
     ------------------------------------------------------------------------ */
  function initDemoBadge() {
    var badge = $('[data-demo-badge]');
    if (!badge) return;
    badge.hidden = !CFG.demo;
  }

  function initMetrika() {
    if (!CFG.metrikaId) return;
    var id = String(CFG.metrikaId);
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      k = e.createElement(t); a = e.getElementsByTagName(t)[0];
      k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');

    window.ym(Number(id), 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true });
  }

  function initSmoothAnchors() {
    $$('a[href^="#"]').forEach(function (link) {
      var id = link.getAttribute('href');
      if (!id || id === '#') return;
      on(link, 'click', function (e) {
        var target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        history.replaceState(null, '', id);
      });
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  function init() {
    initPreloader();
    initHeader();
    initProgress();
    initMenu();
    initCursor();
    initReveal();
    initSplit();
    initMagnetic();
    initServicePreview();
    initWorks();
    initFilters();
    initAccordion();
    initCalc();
    initTelegramLinks();
    initModalStatic();
    initForm();
    initDemoBadge();
    initMetrika();
    initSmoothAnchors();
  }

  window.Arekful = {
    init: init,
    modal: modalApi,
    copy: copyText,
  };
})();
