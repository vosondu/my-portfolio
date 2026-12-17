(function () {
  // Quiet craft: everything here is progressive. Without JS, or with
  // reduced motion on, the page simply shows as it is.
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const root = document.documentElement;

  if (reduce || !('IntersectionObserver' in window)) {
    root.classList.remove('motion-wait');
    document.querySelectorAll('.project-card, .package-card').forEach((c) => c.classList.add('in-view'));
    return;
  }
  root.classList.add('motion');

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in', 'in-view');
      io.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });

  // 1. Headings rise line by line from behind a mask
  function splitLines(el) {
    if (el.dataset.split) return;
    const onlyText = [...el.childNodes].every((n) => n.nodeType === 3 || (n.nodeType === 1 && n.tagName === 'BR'));
    if (!onlyText || !el.textContent.trim()) return false;
    el.dataset.split = el.innerHTML;
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(' ');
    const lines = [];
    let top = null;
    el.querySelectorAll('.w').forEach((w) => {
      if (w.offsetTop !== top) { lines.push([]); top = w.offsetTop; }
      lines[lines.length - 1].push(w.textContent);
    });
    el.setAttribute('aria-label', words.join(' '));
    el.innerHTML = lines.map((l, i) => `<span class="line" aria-hidden="true"><span class="line-in" style="--i:${i}">${l.join(' ')}</span></span>`).join('');
    el.classList.add('split');
    return true;
  }
  const splitTargets = document.querySelectorAll('.page-intro h1, .page-intro > p, .site-footer .cta .white');
  const runSplit = () => {
    splitTargets.forEach((el) => {
      if (splitLines(el)) io.observe(el);
    });
    root.classList.remove('motion-wait');
  };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(runSplit);
  let rw;
  window.addEventListener('resize', () => {
    clearTimeout(rw);
    rw = setTimeout(() => splitTargets.forEach((el) => {
      if (!el.dataset.split) return;
      const done = el.classList.contains('is-in');
      el.innerHTML = el.dataset.split; delete el.dataset.split;
      splitLines(el);
      if (done) el.classList.add('is-in');
    }), 200);
  });

  // 2. Blocks settle in once
  document.querySelectorAll('.cs-actions, .cs-meta, .cs-text, .cs-quote, .cs-next, .pair-text, main > section:not(.page-intro)').forEach((el) => {
    if (el.querySelector('.project-card, .package-card, .cs-media')) return;
    el.classList.add('reveal');
    io.observe(el);
  });

  // 3. Images wipe up into view and settle from a slight scale
  const media = document.querySelectorAll('.cs-hero > img, .cs-hero > video, .cs-media.cs-one > img, .cs-media.cs-one > video, .cs-media.cs-one > .logo-cell, .cs-row > *, .cs-split > *, .swatches, .pair-media > img, .pair-media > video, .pair-media > .logo-cell');
  // A fully clipped element never counts as visible to IntersectionObserver,
  // so we watch each image's (unclipped) parent and reveal its children.
  const wipeGroups = new Map();
  const wio = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      (wipeGroups.get(entry.target) || []).forEach((el) => whenReady(el).then(() => el.classList.add('is-in')));
      wio.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });

  // Only wipe once the picture has actually arrived, otherwise the wipe plays
  // over an empty panel and the image pops in afterwards. Gives up after 12s.
  function whenReady(el) {
    const img = el.tagName === 'IMG' ? el : el.querySelector('img');
    const vid = el.tagName === 'VIDEO' ? el : el.querySelector('video');
    let wait;
    if (img) {
      img.loading = 'eager';
      wait = img.complete && img.naturalWidth ? img.decode().catch(() => {}) : new Promise((res) => {
        img.addEventListener('load', () => img.decode().catch(() => {}).then(res), { once: true });
        img.addEventListener('error', res, { once: true });
      });
    } else if (vid) {
      const poster = vid.getAttribute('poster');
      wait = vid.readyState >= 2 ? Promise.resolve() : new Promise((res) => {
        vid.addEventListener('loadeddata', res, { once: true });
        if (poster) { const p = new Image(); p.onload = p.onerror = res; p.src = poster; }
      });
    } else {
      wait = Promise.resolve();
    }
    return Promise.race([wait, new Promise((res) => setTimeout(res, 12000))]);
  }

  // Start downloading images well before they reach the screen
  const pre = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
      entry.target.querySelectorAll('video[preload="metadata"]').forEach((v) => {
        const p = v.getAttribute('poster'); if (p) (new Image()).src = p;
      });
      pre.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px 150% 0px' });
  const addWipe = (el) => {
    const parent = el.parentElement;
    const group = wipeGroups.get(parent) || [];
    el.style.setProperty('--d', group.length * 110 + 'ms');
    el.classList.add('wipe');
    group.push(el);
    if (!wipeGroups.has(parent)) { wipeGroups.set(parent, group); wio.observe(parent); pre.observe(parent); }
  };
  media.forEach(addWipe);

  // 4. Cards settle once, image wiping in with them
  document.querySelectorAll('.project-card, .package-card').forEach((c) => io.observe(c));

  // 5. Slow parallax on single full-width images
  const px = [];
  document.querySelectorAll('.cs-media.cs-one > img').forEach((img) => {
    const wrap = document.createElement('div');
    wrap.className = 'px';
    wrap.style.setProperty('--ar', img.style.getPropertyValue('--ar'));
    const group = wipeGroups.get(img.parentElement) || [];
    group.splice(group.indexOf(img), 1, wrap);
    img.classList.remove('wipe');
    img.parentNode.insertBefore(wrap, img); wrap.appendChild(img);
    wrap.classList.add('wipe');
    px.push({ wrap, img });
  });
  if (px.length) {
    let ticking = false;
    const update = () => {
      const vh = window.innerHeight;
      px.forEach(({ wrap, img }) => {
        const r = wrap.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        const p = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2); // -1..1
        img.style.transform = `translate3d(0, ${(p * -4).toFixed(2)}%, 0) scale(1.1)`;
      });
      ticking = false;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  if (!finePointer) return;

  // 6. Cards play a short loop on hover (loaded only on first hover)
  document.querySelectorAll('.project-img[data-video]').forEach((box) => {
    let v;
    box.addEventListener('pointerenter', () => {
      if (!v) {
        v = document.createElement('video');
        v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
        v.setAttribute('aria-hidden', 'true');
        v.src = box.dataset.video;
        v.className = 'card-loop';
        v.addEventListener('playing', () => box.classList.add('is-playing'));
        box.appendChild(v);
      }
      v.play().catch(() => {});
    });
    box.addEventListener('pointerleave', () => {
      box.classList.remove('is-playing');
      if (v) setTimeout(() => { if (!box.matches(':hover')) v.pause(); }, 500);
    });
  });

  // 7. A small dark disc follows the pointer over projects
  const disc = document.createElement('div');
  disc.className = 'view-disc';
  disc.setAttribute('aria-hidden', 'true');
  disc.innerHTML = '<span></span>';
  document.body.appendChild(disc);
  let x = 0, y = 0, cx = 0, cy = 0, raf = null;
  const loop = () => {
    cx += (x - cx) * 0.18; cy += (y - cy) * 0.18;
    disc.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.3 ? requestAnimationFrame(loop) : null;
  };
  window.addEventListener('pointermove', (e) => {
    x = e.clientX; y = e.clientY;
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: true });
  // Shown over project cards and over case study images that open in the lightbox.
  // Delegated, because the lightbox marks its images after this script runs.
  const target = (el) => el && el.closest && el.closest('.project-card, .lb-trigger');
  document.addEventListener('pointerover', (e) => {
    if (!target(e.target)) return;
    if (!disc.classList.contains('on')) { cx = x = e.clientX; cy = y = e.clientY; disc.style.transform = `translate3d(${cx}px, ${cy}px, 0)`; }
    disc.classList.add('on');
  });
  document.addEventListener('pointerout', (e) => {
    const from = target(e.target);
    if (from && !from.contains(e.relatedTarget)) disc.classList.remove('on');
  });
  // Hide it while the lightbox is open
  document.addEventListener('click', (e) => { if (target(e.target)) disc.classList.remove('on'); });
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
  // On phones, multi-image rows scroll sideways; mark the ones that already fit.
  const rows = document.querySelectorAll('.cs-row');
  if (!rows.length) return;
  const check = () => rows.forEach((r) => r.classList.toggle('fits', r.scrollWidth <= r.clientWidth + 2));
  window.addEventListener('resize', check);
  window.addEventListener('load', check);
  check();
})();

(function () {
  // "About the project": a side panel on desktop, a sheet on phones.
  const panel = document.getElementById('about-panel');
  const toggle = document.querySelector('.about-toggle');
  if (!panel || !toggle) return;
  const closeBtn = panel.querySelector('.about-close');
  const phone = window.matchMedia('(max-width: 768px)');
  const scroller = () => (typeof lenis !== 'undefined' ? lenis : null);
  let lastFocus = null;

  function open() {
    lastFocus = document.activeElement;
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('is-open'));
    toggle.setAttribute('aria-expanded', 'true');
    if (phone.matches) { document.documentElement.style.overflow = 'hidden'; const l = scroller(); if (l) l.stop(); }
    setTimeout(() => closeBtn.focus({ preventScroll: true }), 50);
  }
  function close() {
    panel.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    document.documentElement.style.overflow = '';
    const l = scroller(); if (l) l.start();
    setTimeout(() => { if (!panel.classList.contains('is-open')) panel.hidden = true; }, 1250);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  toggle.addEventListener('click', () => (panel.classList.contains('is-open') ? close() : open()));
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.classList.contains('is-open')) close(); });
  // Click outside the panel closes it (but not clicks on the toggle itself)
  document.addEventListener('pointerdown', (e) => {
    if (!panel.classList.contains('is-open')) return;
    if (panel.contains(e.target) || toggle.contains(e.target)) return;
    close();
  });
})();

(function () {
  // Silent videos and logo animations play while they're on screen and pause when scrolled away.
  const vids = document.querySelectorAll('video[data-inview]');
  if (!vids.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; // keep the play button
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting && e.intersectionRatio >= 0.35) v.play().catch(() => {});
      else v.pause();
    });
  }, { threshold: [0, 0.35] });
  vids.forEach((v) => {
    v.removeAttribute('controls');
    v.muted = true;
    io.observe(v);
  });
})();
