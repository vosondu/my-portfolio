(function () {
  const cards = document.querySelectorAll('.project-card, .package-card');
  if (cards.length && 'IntersectionObserver' in window) {
    const mediaQuery = window.matchMedia('(max-width: 768px)');
    const rootMargin = mediaQuery.matches ? '0px 0px -15% 0px' : '0px 0px -20% 0px';

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const el = entry.target;

        if (entry.isIntersecting) {
          el.classList.add('in-view');
          el.classList.remove('out-view');
        } else if (entry.intersectionRatio <= 0.1) {
          el.classList.remove('in-view');
          el.classList.add('out-view');
        }
      });
    }, {
      root: null,
      rootMargin,
      threshold: [0, 0.1]
    });

    cards.forEach((card) => observer.observe(card));
  }
})();

(function () {
  const testimonialTrack = document.querySelector('.testimonials-grid');
  const testimonialNavButtons = document.querySelectorAll('.testimonial-nav');

  if (!testimonialTrack || !testimonialNavButtons.length) return;

  const card = testimonialTrack.querySelector('.testimonial-card');
  if (!card) return;

  const trackStyle = getComputedStyle(testimonialTrack);
  const gap = parseFloat(trackStyle.columnGap || trackStyle.gap || '16');
  const cardWidth = card.getBoundingClientRect().width + gap;

  testimonialNavButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const direction = button.dataset.direction === 'next' ? 1 : -1;
      testimonialTrack.scrollBy({ left: direction * cardWidth, behavior: 'smooth' });
    });
  });
})();

(function () {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Page intro lines settle in on load, one after another
  const intro = document.querySelectorAll('.page-intro > *, .cs-hero');
  // Case study and page content settles in once, as it scrolls into view
  const blocks = document.querySelectorAll('.cs-meta, .cs-text, .cs-media, .cs-quote, .cs-next, main > section:not(.page-intro)');
  if (!intro.length && !blocks.length) return;

  document.documentElement.classList.add('motion');

  intro.forEach((el, i) => {
    el.classList.add('reveal');
    el.style.setProperty('--d', i * 120 + 'ms');
  });
  requestAnimationFrame(() => requestAnimationFrame(() => intro.forEach((el) => el.classList.add('is-in'))));

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });

  blocks.forEach((el) => {
    if (el.querySelector('.project-card, .package-card') || el.classList.contains('reveal')) return;
    el.classList.add('reveal');
    io.observe(el);
  });
})();
