// A single row when all services fit. Otherwise move at a constant 25 CSS px/s.
(() => {
  const band = document.querySelector('.marquee');
  if (!band || !window.ResizeObserver) return;

  const viewport = band.querySelector('.marquee__window');
  const track = band.querySelector('.marquee__track');
  const group = track.firstElementChild;
  const button = band.querySelector('.marquee__pause');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const canMove = track.animate && window.IntersectionObserver &&
    !document.documentElement.classList.contains('is-static');
  const speed = 25;
  let loop, visible = false, started = false, paused = false, held = false;
  let timer, frame, rate = 0;

  // Only the short acceleration uses JS. The loop itself runs on the compositor.
  function sync() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (!loop) return;
    if (!visible || document.hidden || paused || held) {
      loop.pause();
      rate = 0;
      return;
    }
    if (!started) {
      timer = setTimeout(() => {
        started = true;
        sync();
      }, 1000);
      return;
    }
    const start = performance.now();
    const initial = rate;
    loop.playbackRate = initial;
    loop.play();
    function ramp(now) {
      const t = Math.min(1, Math.max(0, now - start) / 320);
      rate = 1 - (1 - initial) * (1 - t) ** 3;
      loop.updatePlaybackRate(rate);
      if (t < 1) frame = requestAnimationFrame(ramp);
    }
    if (rate < 1) frame = requestAnimationFrame(ramp);
  }

  function fit() {
    const progress = loop?.effect.getComputedTiming().progress || 0;
    loop?.cancel();
    loop = null;
    while (track.childElementCount > 1) track.lastElementChild.remove();

    // Measure the natural width, including separators, after font and viewport changes.
    band.classList.add('is-moving');
    const width = group.getBoundingClientRect().width;
    const full = width > 0 && width <= band.clientWidth - 24;
    const moving = !!canMove && width > 0 && !full && !reduce.matches;
    band.classList.toggle('is-full', full);
    band.classList.toggle('is-moving', moving);
    button.hidden = !moving;
    if (moving) {
      // An overflowing group needs exactly one copy to cover the seam.
      const copy = group.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      track.append(copy);
      const duration = width / speed * 1000;
      loop = track.animate([
        { transform: 'translateX(0)' },
        { transform: `translateX(-${width}px)` }
      ], { duration, iterations: Infinity });
      loop.pause();
      loop.currentTime = progress * duration;
    }
    sync();
  }

  button.addEventListener('click', () => {
    paused = !paused;
    started = true;
    button.classList.toggle('is-paused', paused);
    button.setAttribute('aria-label', paused ? 'Продолжить движение' : 'Приостановить строку');
    sync();
  });
  viewport.addEventListener('pointerdown', e => {
    if (!loop || !e.isPrimary || e.button !== 0) return;
    viewport.setPointerCapture(e.pointerId);
    held = true;
    sync();
  });
  function release() {
    if (!held) return;
    held = false;
    sync();
  }
  viewport.addEventListener('lostpointercapture', release);
  viewport.addEventListener('pointerup', release);
  viewport.addEventListener('pointercancel', release);
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', fit);
  if (canMove) {
    let revealed = false;
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !revealed) {
        revealed = true;
        if (!reduce.matches) {
          viewport.animate([{ opacity: 0 }, { opacity: 1 }],
            { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' });
        }
      }
      visible = entry.isIntersecting && (started || entry.intersectionRatio >= .5);
      if (!visible) held = false;
      sync();
    }, { threshold: [0, .5] }).observe(band);
  }
  new ResizeObserver(fit).observe(band);
  document.fonts.ready.then(fit);
  fit();
})();
