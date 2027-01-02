(() => {
  const section = document.querySelector('#approach');
  const shine = section?.querySelector('.approach-shine');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!shine?.animate || reduced.matches || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    if (reduced.matches) return;

    const pass = shine.animate([
      { strokeDashoffset: 15, opacity: 0 },
      { opacity: 0.1, offset: 0.16 },
      { opacity: 0.52, offset: 0.48 },
      { strokeDashoffset: -100, opacity: 0 }
    ], { duration: 610, easing: 'cubic-bezier(.36,.38,.32,1)' });

    const stop = () => pass.cancel();
    reduced.addEventListener('change', stop, { once: true });
    pass.onfinish = () => reduced.removeEventListener('change', stop);
  }, { threshold: 0.18 });

  observer.observe(section);
})();
