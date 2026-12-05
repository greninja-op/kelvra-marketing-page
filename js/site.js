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

  /* --------------------------------------------------- hero mode switcher */
  // Tabs drawn like Bench's own mode switcher. They advance by themselves
  // while the hero is on screen, show the time left as a line, pause on hover
  // or focus, and stop for good once the reader picks a tab.
  document.querySelectorAll('[data-modes]').forEach((wrap) => {
    const tabs = [...wrap.querySelectorAll('[role="tab"]')];
    const panel = document.getElementById(wrap.getAttribute('data-modes'));
    if (!tabs.length || !panel) return;
    const shots = [...panel.querySelectorAll('img')];
    const caption = document.querySelector(`[data-caption-for="${panel.id}"]`);
    const MS = 6500;
    wrap.style.setProperty('--mode-ms', `${MS}ms`);
    let index = 0;
    let timer = 0;
    let manual = false;
    let hovering = false;
    let visible = false;

    const show = (i, focus) => {
      index = (i + tabs.length) % tabs.length;
      tabs.forEach((t, k) => {
        const on = k === index;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const bar = t.querySelector('.bar');
        if (bar && on) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
      });
      shots.forEach((img, k) => img.classList.toggle('is-active', k === index));
      panel.setAttribute('aria-labelledby', tabs[index].id);
      if (caption) caption.textContent = tabs[index].dataset.caption || '';
      if (focus) tabs[index].focus();
    };
    const stop = () => { clearTimeout(timer); timer = 0; wrap.classList.remove('is-playing'); };
    const play = () => {
      stop();
      if (manual || hovering || !visible || reduced.matches || document.hidden) return;
      wrap.classList.add('is-playing');
      show(index);
      timer = setTimeout(() => { show(index + 1); play(); }, MS);
    };

    tabs.forEach((t, k) => {
      t.addEventListener('click', () => { manual = true; stop(); show(k); });
      t.addEventListener('keydown', (e) => {
        const keys = { ArrowRight: 1, ArrowLeft: -1 };
        if (e.key in keys) { e.preventDefault(); manual = true; stop(); show(index + keys[e.key], true); }
        if (e.key === 'Home') { e.preventDefault(); manual = true; stop(); show(0, true); }
        if (e.key === 'End') { e.preventDefault(); manual = true; stop(); show(tabs.length - 1, true); }
      });
    });
    const zone = wrap.closest('section') || wrap;
    zone.addEventListener('pointerenter', () => { hovering = true; stop(); });
    zone.addEventListener('pointerleave', () => { hovering = false; play(); });
    zone.addEventListener('focusin', () => { hovering = true; stop(); });
    zone.addEventListener('focusout', () => { hovering = false; play(); });
    document.addEventListener('visibilitychange', play);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; play(); }, { threshold: 0.35 }).observe(panel);
    }
    show(0);
  });

  /* ------------------------------------------------------ spotlight cards */
  // The light follows the pointer inside a card and along its border.
  document.querySelectorAll('.spot').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });

  /* ------------------------------------------------------- aura parallax */
  // The light behind the hero drifts a little slower than the page.
  const auras = [...document.querySelectorAll('.hero-x .aura')];
  if (auras.length && !reduced.matches) {
    let ticking = false;
    const drift = () => {
      ticking = false;
      const y = Math.min(window.scrollY, 1200);
      auras.forEach((a) => { a.style.transform = `translate3d(0, ${(y * 0.35).toFixed(1)}px, 0)`; a.style.opacity = String(Math.max(0, 1 - y / 900)); });
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(drift); } }, { passive: true });
  }

  /* --------------------------------------------------------- back to top */
  document.querySelectorAll('[data-top]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
    const skip = document.querySelector('.brand');
    if (skip) skip.focus({ preventScroll: true });
  }));
})();
