// Decorative service strip. One measured group is exactly one loop.
(() => {
  const band = document.querySelector('.marquee');
  if (!band || document.documentElement.classList.contains('is-static') ||
      !band.animate || !window.ResizeObserver || !window.IntersectionObserver) return;

  const track = band.querySelector('.marquee__track');
  const group = track.firstElementChild;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const loader = document.querySelector('[data-preloader]');
  let ready = !loader || loader.classList.contains('is-done');
  const speed = 31; // CSS pixels per second
  let loop, width = 0, visible = false, held = null;
  let frame, lastTime, lastY, rate = 1, boost = 0;

  function measure() {
    if (reduce.matches) return;
    const size = group.getBoundingClientRect().width;
    if (!size) return;
    // Keep an extra group for the portion translating past the left edge.
    const count = Math.ceil(band.clientWidth / size) + 1;
    while (track.childElementCount < count) track.append(group.cloneNode(true));
    while (track.childElementCount > count) track.lastElementChild.remove();
    if (size === width) return;

    const progress = loop?.effect.getComputedTiming().progress || 0;
    loop?.cancel();
    width = size;
    const duration = width / speed * 1000;
    loop = track.animate([
      { transform: 'translateX(0)' },
      { transform: `translateX(-${width}px)` }
    ], { duration, iterations: Infinity });
    loop.currentTime = progress * duration;
    loop.playbackRate = rate;
    sync();
  }

  // At steady speed the compositor owns the loop. Only ease changes in rate here.
  function easeRate(now) {
    frame = 0;
    const dt = Math.min(64, Math.max(1, now - lastTime));
    lastTime = now;
    boost *= Math.exp(-dt / 230);
    if (boost < .01) boost = 0;
    const target = held === null ? 1 + boost : 0;
    rate += (target - rate) * (1 - Math.exp(-dt / (held === null ? 105 : 55)));
    if (Math.abs(rate - target) < .01) rate = target;
    loop.updatePlaybackRate(rate);
    if (boost || rate !== target) frame = requestAnimationFrame(easeRate);
    else band.classList.toggle('is-running', rate > 0);
  }

  function changeRate() {
    if (!frame && loop && visible && !document.hidden) {
      lastTime = performance.now();
      frame = requestAnimationFrame(easeRate);
    }
  }

  function sync() {
    const active = ready && !!loop && visible && !document.hidden;
    band.classList.toggle('is-running', active && held === null);
    if (!active) {
      cancelAnimationFrame(frame);
      frame = 0;
      held = null;
      boost = 0;
      rate = 1;
      loop?.pause();
      return;
    }
    band.classList.add('is-entering');
    lastY = scrollY;
    loop.playbackRate = rate;
    loop.play();
  }

  function configure() {
    band.classList.toggle('is-moving', !reduce.matches);
    if (!reduce.matches) return measure();
    loop?.cancel();
    loop = null;
    width = 0;
    track.replaceChildren(group);
    band.classList.remove('is-entering');
    sync();
  }

  band.addEventListener('pointerdown', e => {
    if (!loop || !e.isPrimary || e.button !== 0) return;
    held = e.pointerId;
    band.setPointerCapture(held);
    changeRate();
  });
  function release(e) {
    if (held !== e.pointerId) return;
    held = null;
    changeRate();
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    band.addEventListener(event, release);
  }
  window.addEventListener('scroll', () => {
    if (!ready || !loop || !visible || document.hidden) return;
    const delta = Math.abs(scrollY - lastY);
    lastY = scrollY;
    boost = Math.max(boost, Math.min(.55, delta / 45));
    changeRate();
  }, { passive: true });

  const resize = new ResizeObserver(measure);
  resize.observe(group);
  resize.observe(band);
  // Don't spend the one-time reflection behind the loader or on a sliver of the band.
  if (!ready) {
    const observer = new MutationObserver(() => {
      if (!loader.classList.contains('is-done')) return;
      observer.disconnect();
      setTimeout(() => {
        ready = true;
        sync();
      }, loader.classList.contains('is-ready') ? 540 : 0);
    });
    observer.observe(loader, { attributes: true, attributeFilter: ['class'] });
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting &&
      (entry.intersectionRatio >= .45 || band.classList.contains('is-entering'));
    sync();
  }, { threshold: [0, .45] }).observe(band);
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', configure);
  configure();
})();
