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

  /* ------------------------------------------ hero: live mode switcher */
  // The Chat, Code, Agent, Ward and Space buttons drawn in the screenshot are
  // clickable. Invisible buttons are placed over them using each screenshot's
  // own button boxes (data-hot, as fractions of the image), so they line up at
  // any size, including the cropped phone view. The view also steps through
  // the modes by itself while on screen, pauses on hover or focus, and stops
  // once the reader chooses a mode. Swipe left or right works on touch screens.
  document.querySelectorAll('[data-switch]').forEach((frame) => {
    const shots = [...frame.querySelectorAll('img[data-mode]')];
    const hot = frame.querySelector('.hot');
    const buttons = hot ? [...hot.querySelectorAll('button[data-mode]')] : [];
    const caption = document.querySelector(`[data-caption-for="${frame.id}"]`);
    if (!shots.length || !buttons.length) return;
    const order = shots.map((img) => img.dataset.mode);
    const MS = 6500;
    hot.style.setProperty('--mode-ms', `${MS}ms`);
    let index = 0, timer = 0, manual = false, hovering = false, visible = false, hinted = false;

    // Where the image is drawn inside the frame (object-fit: cover + object-position).
    const drawRect = (img) => {
      const fw = frame.clientWidth, fh = frame.clientHeight;
      const iw = img.naturalWidth || Number(img.getAttribute('width'));
      const ih = img.naturalHeight || Number(img.getAttribute('height'));
      const scale = Math.max(fw / iw, fh / ih);
      const w = iw * scale, h = ih * scale;
      const pos = getComputedStyle(img).objectPosition.split(' ');
      const frac = (v, free) => (v.endsWith('%') ? parseFloat(v) / 100 : free ? parseFloat(v) / free : 0);
      return { x: (fw - w) * frac(pos[0] || '50%', fw - w), y: (fh - h) * frac(pos[1] || '0%', fh - h), w, h };
    };
    const layout = () => {
      const img = shots[index];
      let boxes;
      try { boxes = JSON.parse(img.dataset.hot); } catch { return; }
      const r = drawRect(img);
      buttons.forEach((b, k) => {
        const box = boxes[k];
        if (!box) return;
        b.style.left = `${(r.x + box[0] * r.w).toFixed(1)}px`;
        b.style.top = `${(r.y + box[1] * r.h).toFixed(1)}px`;
        b.style.width = `${(box[2] * r.w).toFixed(1)}px`;
        b.style.height = `${(box[3] * r.h).toFixed(1)}px`;
      });
    };
    const show = (i) => {
      index = (i + shots.length) % shots.length;
      const mode = order[index];
      shots.forEach((img, k) => img.classList.toggle('is-active', k === index));
      buttons.forEach((b) => {
        const on = b.dataset.mode === mode;
        b.setAttribute('aria-pressed', String(on));
        const bar = b.querySelector('.bar');
        if (bar && on) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
      });
      if (caption) caption.textContent = shots[index].dataset.caption || '';
      layout();
    };
    const stop = () => { clearTimeout(timer); timer = 0; hot.classList.remove('is-playing'); };
    const play = () => {
      stop();
      if (manual || hovering || !visible || reduced.matches || document.hidden) return;
      hot.classList.add('is-playing');
      show(index);
      timer = setTimeout(() => { show(index + 1); play(); }, MS);
    };
    const choose = (i) => { manual = true; stop(); show(i); };

    buttons.forEach((b) => {
      b.addEventListener('click', () => choose(order.indexOf(b.dataset.mode)));
      b.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const k = (buttons.indexOf(b) + step + buttons.length) % buttons.length;
        buttons[k].focus();
        choose(order.indexOf(buttons[k].dataset.mode));
      });
    });

    // Swipe on touch screens
    let sx = 0, sy = 0, tracking = false;
    frame.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || e.target.closest('button')) return; sx = e.clientX; sy = e.clientY; tracking = true; });
    frame.addEventListener('pointerup', (e) => {
      if (!tracking) return; tracking = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) choose(index + (dx < 0 ? 1 : -1));
    });
    frame.addEventListener('pointercancel', () => { tracking = false; });

    frame.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovering = true; stop(); } });
    frame.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hovering = false; play(); } });
    hot.addEventListener('focusin', () => { hovering = true; stop(); });
    hot.addEventListener('focusout', () => { hovering = false; play(); });
    document.addEventListener('visibilitychange', play);
    window.addEventListener('resize', layout);
    shots.forEach((img) => img.addEventListener('load', () => { if (img.classList.contains('is-active')) layout(); }));
    if ('ResizeObserver' in window) new ResizeObserver(layout).observe(frame);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => {
        visible = en.isIntersecting;
        // The first time the window comes into view, the real buttons glow
        // twice so it is clear they can be clicked.
        if (visible && !hinted && !reduced.matches) {
          hinted = true;
          hot.classList.add('hinting');
          setTimeout(() => hot.classList.remove('hinting'), 3400);
        }
        play();
      }, { threshold: 0.35 }).observe(frame);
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
