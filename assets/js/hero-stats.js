// Reveal the actual values once. Keep the original text for assistive technology.
(() => {
  const row = document.querySelector('.hero__stats');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (!row || reduce.matches || document.documentElement.classList.contains('is-static') ||
      !Element.prototype.animate || !window.IntersectionObserver) return;

  const loader = document.querySelector('[data-preloader]');
  const animations = [];
  const ease = 'cubic-bezier(.19,.84,.26,1)';

  function reveal(delay) {
    if (reduce.matches) return;
    row.querySelectorAll('.hero__stat').forEach((stat, index) => {
      const value = stat.querySelector('b');
      const original = [...value.childNodes];
      const visual = document.createElement('span');
      visual.className = 'stat-value';
      visual.setAttribute('aria-hidden', 'true');
      for (const node of original) {
        if (node.nodeType !== Node.TEXT_NODE) {
          visual.append(node.cloneNode(true));
          continue;
        }
        for (const char of node.data) {
          if (!/\d/.test(char)) {
            visual.append(char);
            continue;
          }
          const digit = document.createElement('i');
          digit.className = 'stat-digit';
          digit.textContent = char;
          visual.append(digit);
        }
      }
      const accessible = document.createElement('span');
      accessible.className = 'visually-hidden';
      accessible.textContent = value.textContent;
      value.replaceChildren(accessible, visual);
      const start = delay + index * 64;
      animations.push(stat.animate([{ opacity: 0 }, { opacity: 1 }],
        { duration: 390, delay: start, easing: ease, fill: 'backwards' }));
      visual.querySelectorAll('.stat-digit').forEach((digit, i) => {
        animations.push(digit.animate([
          { transform: 'translateY(.52em)', opacity: 0 },
          { transform: 'translateY(0)', opacity: 1 }
        ], { duration: 465, delay: start + i * 36, easing: ease, fill: 'backwards' }));
      });
      animations.at(-1).finished.then(() => value.replaceChildren(...original));
    });
    const finish = () => animations.forEach(a => a.finish());
    reduce.addEventListener('change', finish, { once: true });
    Promise.allSettled(animations.map(a => a.finished)).then(() => reduce.removeEventListener('change', finish));
  }

  function start() {
    if (row.getBoundingClientRect().top < innerHeight - 16) {
      reveal(loader?.classList.contains('is-ready') ? 345 : 0);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .2) return;
      observer.disconnect();
      reveal(0);
    }, { threshold: .2 });
    observer.observe(row);
  }

  if (!loader || loader.classList.contains('is-done')) start();
  else {
    const observer = new MutationObserver(() => {
      if (!loader.classList.contains('is-done')) return;
      observer.disconnect();
      start();
    });
    observer.observe(loader, { attributes: true, attributeFilter: ['class'] });
  }
})();
