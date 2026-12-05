/* Kelvra website behaviour. No dependencies.
   Motion uses transform and opacity only, follows scroll or a click (nothing
   moves on its own), and is switched off for prefers-reduced-motion. */
(() => {
  'use strict';

  // One place to change where the Windows download points.
  const CONFIG = {
    downloadUrl: 'https://github.com/greninja-op/kelvra-marketing-page/releases/latest',
  };

  const root = document.documentElement;
  root.classList.remove('no-js');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  document.querySelectorAll('[data-download]').forEach((a) => { a.href = CONFIG.downloadUrl; });
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

  /* ---------------------------------------------------------------- nav */
  const nav = document.querySelector('.nav');
  const toggle = document.querySelector('.nav-toggle');
  const sheet = document.getElementById('nav-sheet');

  const setOpen = (open) => {
    document.body.classList.toggle('nav-open', open);
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    if (sheet) sheet.inert = !open;
  };
  if (sheet) sheet.inert = true;
  if (toggle) toggle.addEventListener('click', () => setOpen(!document.body.classList.contains('nav-open')));
  if (sheet) sheet.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('nav-open')) { setOpen(false); toggle && toggle.focus(); }
  });
  window.matchMedia('(min-width: 961px)').addEventListener('change', (m) => { if (m.matches) setOpen(false); });

  const onScrollNav = () => { if (nav) nav.classList.toggle('is-solid', window.scrollY > 8); };
  onScrollNav();
  window.addEventListener('scroll', onScrollNav, { passive: true });

  /* ------------------------------------------------------------ reveals */
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduced.matches) {
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  /* ------------------------------------------ hero frame follows scroll */
  // The frame starts slightly tilted back and smaller, and settles flat as it
  // reaches the reading position. A light easing (lerp) keeps it smooth.
  const heroFrame = document.querySelector('.hero-frame');
  if (heroFrame && !reduced.matches) {
    let current = 0;
    let target = 0;
    let raf = 0;
    const measure = () => {
      const r = heroFrame.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the frame top is at the bottom of the screen, 1 when it is 22% from the top
      const p = (vh - r.top) / (vh * 0.78);
      target = Math.min(1, Math.max(0, p));
    };
    const paint = () => {
      current += (target - current) * 0.14;
      if (Math.abs(target - current) < 0.0005) current = target;
      const tilt = (1 - current) * 9;
      const scale = 0.93 + current * 0.07;
      heroFrame.style.transform = `rotateX(${tilt.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
      raf = current === target ? 0 : requestAnimationFrame(paint);
    };
    const kick = () => { measure(); if (!raf) raf = requestAnimationFrame(paint); };
    kick();
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', kick);
  }

  /* --------------------------------------------------------- scroll story */
  // Each text step owns one screenshot. When a step reaches the middle of the
  // screen, its screenshot crossfades in.
  document.querySelectorAll('[data-story]').forEach((story) => {
    const steps = [...story.querySelectorAll('.story-step')];
    const shots = [...story.querySelectorAll('.story-visual img')];
    if (!steps.length) return;
    const activate = (i) => {
      steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
      shots.forEach((img, k) => img.classList.toggle('is-active', k === i));
    };
    activate(0);
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) activate(steps.indexOf(en.target));
      }
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    steps.forEach((s) => io.observe(s));
  });
})();
