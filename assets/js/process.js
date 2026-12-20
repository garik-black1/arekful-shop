// The demo has no network or order submission. Prices for development come from the catalog.
(function () {
  'use strict';
  const root = document.querySelector('[data-flow]');
  if (!root) return;
  const find = selector => root.querySelector(selector);
  const tabs = [...root.querySelectorAll('[role=tab]')];
  const panels = [...root.querySelectorAll('[role=tabpanel]')];
  const rail = find('.flow-rail');
  const screen = find('.flow-screen');
  const prev = find('[data-prev]');
  const next = find('[data-next]');
  const mobile = matchMedia('(max-width: 900px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Finite animations, scoped to the visible demonstration.
  const playing = new Set();
  let visible = true;
  function stopMotion() {
    playing.forEach(animation => animation.cancel());
    playing.clear();
  }
  function play(el, frames, duration, delay = 0) {
    if (!visible || reduced.matches || !el.animate || document.hidden) return;
    const animation = el.animate(frames, {
      duration, delay, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards',
    });
    playing.add(animation);
    animation.onfinish = animation.oncancel = () => playing.delete(animation);
  }
  function reveal(el, delay = 0) {
    play(el, [{ opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }], 280, delay);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) stopMotion();
    }).observe(screen);
  }
  reduced.addEventListener('change', stopMotion);
  document.addEventListener('visibilitychange', stopMotion);

  const currency = new Intl.NumberFormat('ru-RU');
  const rubles = n => currency.format(n) + ' ₽';
  const service = window.AREKFUL_DATA?.services.find(item => item.id === 'miniapps');
  if (service) {
    find('[data-cost]').textContent = 'от ' + rubles(service.from);
    find('[data-term]').textContent = service.term;
  }

  // Steps 3–5 share the DOM, so the reveal and the basket never drift apart.
  const shop = find('.cafe-shop');
  const cart = find('[data-cart]');
  const ticket = find('.ticket');
  const rows = [...root.querySelectorAll('.drink')];
  const prices = rows.map(row => Number(row.dataset.price));
  const order = find('[data-order]');
  const amount = find('[data-total]');
  const edit = find('[data-edit]');
  const compare = find('.compare');
  const range = find('.compare input');
  const cafe = find('.cafe');
  const qa = find('.qa');
  const quantities = [1, 1];
  let current = 0;
  let confirmed = false;
  let amountAnimation = 0;
  let shown = 0;
  const total = counts => counts.reduce((sum, count, i) => sum + count * prices[i], 0);
  function updateCart(animate = false) {
    rows.forEach((row, i) => {
      row.querySelector('output').value = quantities[i];
      row.querySelector('button').disabled = quantities[i] === 0;
      row.querySelector('button:last-child').disabled = quantities[i] === 99;
    });
    const sum = total(quantities);
    order.disabled = !sum;
    order.querySelector('span').textContent = !sum ? 'Выберите напиток' : current === 4 ? 'Заказать' : 'В корзину';
    order.setAttribute('aria-label', order.querySelector('span').textContent + ' · ' + rubles(sum));
    cancelAnimationFrame(amountAnimation);
    const from = shown;
    const start = performance.now();
    function draw(time) {
      const t = !animate || reduced.matches || !visible || document.hidden ? 1 : Math.min(1, Math.max(0, (time - start) / 210));
      shown = Math.round(from + (sum - from) * (1 - (1 - t) ** 3));
      amount.textContent = rubles(shown);
      if (t < 1) amountAnimation = requestAnimationFrame(draw);
    }
    draw(start);
  }

  rows.forEach((row, i) => {
    row.querySelectorAll('button').forEach((btn, j) => {
      btn.addEventListener('click', () => {
        confirmed = false;
        quantities[i] += j ? 1 : -1;
        updateCart(true);
        reveal(row.querySelector('output'));
        if (j) {
          const image = find('.drink-photos').children[i];
          play(image, [{transform:'scale(1)'},{transform:'scale(1.035)'},{transform:'scale(1)'}], 300);
        }
      });
    });
  });

  function showTicket(open) {
    cafe.classList.toggle('confirmed', open && current === 4);
    cart.setAttribute('aria-hidden', String(open));
    ticket.setAttribute('aria-hidden', String(!open));
    if (!open) return;
    const final = current === 4;
    ticket.classList.toggle('is-basket', !final);
    ticket.querySelector('h3').innerHTML = final ? 'Самовывоз<br>через 10 минут' : 'Ваша корзина';
    find('.ticket > p').textContent = final ? 'Это демо. Заказ не отправлен.' : 'Самовывоз через 10 минут · Оплата на месте';
    edit.textContent = final ? 'Изменить заказ' : 'Вернуться в меню';
    const list = find('.ticket-lines');
    list.replaceChildren();
    quantities.forEach((qty, i) => {
      if (!qty) return;
      const line = document.createElement('p');
      line.textContent = rows[i].querySelector('b').textContent + ' × ' + qty;
      const price = document.createElement('span');
      price.textContent = rubles(qty * prices[i]);
      line.append(price);
      list.append(line);
    });
    find('.ticket-total b').textContent = rubles(total(quantities));
  }
  order.addEventListener('click', () => {
    confirmed = current === 4;
    showTicket(true);
    edit.focus({preventScroll: true});
    reveal(ticket);
  });
  edit.addEventListener('click', () => {
    confirmed = false;
    showTicket(false);
    order.focus({preventScroll: true});
    reveal(cart);
  });

  // One continuous range controls both photos. Vertical panning remains native.
  function setCut() {
    shop.style.setProperty('--cut', range.value + '%');
    range.setAttribute('aria-valuetext', 'Прототип ' + range.value + '%, готовый интерфейс ' + (100 - range.value) + '%');
  }
  range.addEventListener('input', () => {
    find('.drink-images').classList.add('adjusting');
    setCut();
  });
  function configureShop() {
    const comparing = current === 3;
    find('.drink-images').classList.remove('adjusting');
    root.dataset.look = ['brief', 'estimate', 'wire', 'compare', 'ready'][current];
    find('[data-edition]').textContent = ['Бриф', 'Пример сметы', 'Прототип', 'Сравнение', 'Демо-заказ'][current];
    qa.hidden = !comparing;
    compare.hidden = !comparing;
    find('.compare-labels').hidden = !comparing;
    find('.cafe-info > span').hidden = comparing;
    if (comparing) setCut();
    else shop.style.setProperty('--cut', current === 4 ? '0%' : '100%');
    if (current < 2) {
      cafe.classList.remove('confirmed');
      return;
    }
    shop.setAttribute('aria-labelledby', tabs[current].id);
    updateCart();
    showTicket(current === 4 && confirmed);
  }
  // Exercise the same calculation as the shop, without altering the visitor's basket.
  const tests = [[[1, 1], 520], [[1, 0], 240], [[2, 0], 480], [[0, 0], 0]];
  const results = [...root.querySelectorAll('.qa li b')];
  let runs = 0;
  function runChecks() {
    stopMotion();
    let count = 0;
    tests.forEach(([input, expected], index) => {
      const actual = total(input);
      if (actual === expected) count++;
      reveal(results[index], index * 100);
      results[index].textContent = actual === expected ? '✓ ' + rubles(actual) : 'Ошибка';
    });
    find('[data-count]').textContent = count + ' / ' + tests.length;
    runs++;
    find('[data-check-result]').textContent = count === tests.length
      ? 'Все суммы верны' + (runs > 1 ? ' · Тест №' + runs : '')
      : 'Проверьте цены в меню';
    reveal(find('[data-check-result]'), 380);
  }
  find('[data-run]').addEventListener('click', runChecks);

  qa.addEventListener('toggle', () => { if (qa.open) runChecks(); });
  function show(index) {
    if (index < 0 || index >= tabs.length) return;
    const changed = current !== index;
    if (changed) stopMotion();
    current = index;
    root.style.setProperty('--phase', index);
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(index === i));
      tab.tabIndex = index === i ? 0 : -1;
    });
    const panel = Math.min(index, 2);
    panels.forEach((node, i) => node.setAttribute('aria-hidden', String(panel !== i)));
    configureShop();
    const tab = tabs[index];
    find('[data-position]').textContent = tab.querySelector('.flow-index').textContent + ' / 05';
    find('[data-title]').textContent = tab.querySelector('b').textContent;
    find('.flow-caption').textContent = tab.querySelector('.flow-text > span').textContent;
    prev.disabled = index === 0;
    next.disabled = index === tabs.length - 1;
    if (!changed) return;
    if (index < 3) reveal(panels[panel].firstElementChild);
    reveal(find('[data-title]'));
    if (index === 0) root.querySelectorAll('.brief-thread p').forEach((el, i) => reveal(el, i * 75));
    if (index === 1) reveal(find('[data-cost]'), 110);
  }
  function setAxis() {
    rail.setAttribute('aria-orientation', mobile.matches ? 'horizontal' : 'vertical');
  }
  setAxis();
  mobile.addEventListener('change', setAxis);
  tabs.forEach((tab, i) => tab.addEventListener('click', () => show(i)));
  rail.addEventListener('keydown', event => {
    const back = mobile.matches ? 'ArrowLeft' : 'ArrowUp';
    const forward = mobile.matches ? 'ArrowRight' : 'ArrowDown';
    const targets = {
      [back]: (current + tabs.length - 1) % tabs.length,
      [forward]: (current + 1) % tabs.length,
      Home: 0, End: tabs.length - 1,
    };
    if (typeof targets[event.key] !== 'number') return;
    event.preventDefault();
    show(targets[event.key]);
    tabs[current].focus({ preventScroll: true });
  });
  prev.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));

  // Native pan-y takes priority. A swipe may start on a control but must never activate it.
  let start = null;
  let swiped = false;
  screen.addEventListener('pointerdown', e => {
    swiped = false;
    start = !compare.contains(e.target) && e.isPrimary && e.pointerType !== 'mouse' ? { x: e.clientX, y: e.clientY } : null;
  });
  screen.addEventListener('pointercancel', () => { start = null; });
  screen.addEventListener('pointerup', e => {
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    swiped = true;
    show(current + (dx < 0 ? 1 : -1));
  });
  screen.addEventListener('click', e => {
    if (!swiped || !e.detail) return;
    e.preventDefault();
    e.stopPropagation();
    swiped = false;
  }, true);
  show(0);
})();
