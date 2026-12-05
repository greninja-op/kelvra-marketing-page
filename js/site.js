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

  /* ---------------------------------------------------------- live demos */
  // Each demo is a short script of steps. It plays while it is on screen,
  // pauses when scrolled away, and shows its last state for reduced motion.
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const demo = (el, script, still) => {
    if (!el) return;
    if (reduced.matches || !('IntersectionObserver' in window)) { still(); return; }
    let run = 0;
    let onScreen = false;
    const loop = async () => {
      const me = ++run;
      const alive = () => me === run && onScreen;
      while (alive()) {
        await script(alive);
        if (!alive()) break;
        await wait(1600);
      }
    };
    new IntersectionObserver(([en]) => {
      const was = onScreen;
      onScreen = en.isIntersecting;
      if (onScreen && !was) loop();
      if (!onScreen) run++;
    }, { threshold: 0.3 }).observe(el);
  };
  const lines = (box) => {
    const add = (cls, text) => { const p = document.createElement('p'); p.className = cls; p.textContent = text; box.appendChild(p); requestAnimationFrame(() => p.classList.add('in')); while (box.children.length > 13) box.firstElementChild.remove(); };
    return { add, clear: () => { box.textContent = ''; } };
  };

  /* Notifications: the same request in Classic, Notch or Dynamic island */
  document.querySelectorAll('[data-notify-demo]').forEach((wrap) => {
    const mon = wrap.querySelector('.monitor');
    const shape = wrap.querySelector('.nshape');
    const msg = wrap.querySelector('.nshape .msg');
    const approve = wrap.querySelector('.nshape .bt .p');
    const pillText = wrap.querySelector('.nshape .pill span');
    const pick = [...wrap.querySelectorAll('.seg button')];
    const setStyle = (s) => { mon.dataset.style = s; pick.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === s))); };
    pick.forEach((b) => b.addEventListener('click', () => setStyle(b.dataset.style)));
    const reset = () => { shape.classList.remove('on', 'open'); approve.classList.remove('pressed'); msg.textContent = ''; pillText.textContent = 'Claude Code needs you'; };
    demo(wrap, async (alive) => {
      reset(); await wait(500); if (!alive()) return;
      shape.classList.add('on'); await wait(900); if (!alive()) return;
      shape.classList.add('open'); await wait(2200); if (!alive()) return;
      approve.classList.add('pressed'); msg.textContent = 'Sending decision...'; await wait(900); if (!alive()) return;
      msg.textContent = 'Approved. The terminal continues.'; await wait(1300); if (!alive()) return;
      shape.classList.remove('open'); pillText.textContent = 'Approved'; await wait(1600); if (!alive()) return;
      shape.classList.remove('on'); await wait(700);
    }, () => { shape.classList.add('on', 'open'); msg.textContent = 'Approved. The terminal continues.'; });
  });

  /* Device Lab: an agent in a bound terminal tests the app on a phone */
  document.querySelectorAll('[data-lab-demo]').forEach((wrap) => {
    const log = lines(wrap.querySelector('.log-lines'));
    const a = wrap.querySelector('.scr-a');
    const b = wrap.querySelector('.scr-b');
    const tap = wrap.querySelector('.tap');
    const chipT = wrap.querySelector('[data-chip="terminal"]');
    const chipC = wrap.querySelector('[data-chip="chat"]');
    const term = wrap.querySelector('.scr-b .m-termview');
    const chat = wrap.querySelector('.scr-b .m-chat');
    const tapAt = async (x, y) => { tap.style.left = `${x}%`; tap.style.top = `${y}%`; tap.classList.remove('go'); void tap.offsetWidth; tap.classList.add('go'); await wait(380); };
    const home = () => { a.classList.remove('hide'); b.classList.add('hide'); chipT.classList.remove('sel'); chipC.classList.add('sel'); term.hidden = true; chat.hidden = false; };
    demo(wrap, async (alive) => {
      home(); log.clear();
      log.add('u', 'Check that a session opens and the Terminal tab works on the phone'); await wait(1100); if (!alive()) return;
      log.add('c', 'adb -s emulator-5554 shell input tap 180 352'); await tapAt(50, 33); if (!alive()) return;
      a.classList.add('hide'); b.classList.remove('hide'); await wait(900); if (!alive()) return;
      log.add('say', 'The Claude Code session opened in Chat.'); await wait(900); if (!alive()) return;
      log.add('c', 'adb -s emulator-5554 shell input tap 172 128'); await tapAt(50, 17.5); if (!alive()) return;
      chipC.classList.remove('sel'); chipT.classList.add('sel'); chat.hidden = true; term.hidden = false; await wait(900); if (!alive()) return;
      log.add('c', 'adb -s emulator-5554 exec-out screencap -p > terminal.png'); await wait(1000); if (!alive()) return;
      log.add('ok', 'Terminal tab shows the live session. Test passed.'); await wait(2200);
    }, () => { a.classList.add('hide'); b.classList.remove('hide'); chipC.classList.remove('sel'); chipT.classList.add('sel'); chat.hidden = true; term.hidden = false; log.add('ok', 'Terminal tab shows the live session. Test passed.'); });
  });

  /* Contained browser: an agent fills a form, then signs in with a saved password */
  document.querySelectorAll('[data-browser-demo]').forEach((wrap) => {
    const log = lines(wrap.querySelector('.log-lines'));
    const page = wrap.querySelector('.bw-page');
    const cur = wrap.querySelector('.cursor');
    const input = wrap.querySelector('.bw-input');
    const val = wrap.querySelector('.bw-input .v');
    const sw = wrap.querySelector('.bw-switch');
    const save = wrap.querySelector('.bw-save');
    const toast = wrap.querySelector('.bw-toast');
    const veil = wrap.querySelector('.bw-veil');
    const url = wrap.querySelector('.bw-url span');
    const at = (el) => { const p = page.getBoundingClientRect(); const r = el.getBoundingClientRect(); cur.style.left = `${r.left - p.left + Math.min(r.width * 0.5, 60)}px`; cur.style.top = `${r.top - p.top + r.height * 0.55}px`; };
    const reset = () => { page.classList.remove('dark'); input.classList.remove('focus'); val.textContent = 'Ada'; sw.classList.remove('on'); toast.classList.remove('in'); veil.classList.remove('in'); url.textContent = 'localhost:5173/settings'; cur.style.left = '78%'; cur.style.top = '80%'; };
    demo(wrap, async (alive) => {
      reset(); log.clear();
      log.add('u', 'Change the display name to Grace, turn on dark mode and save'); await wait(900); if (!alive()) return;
      log.add('c', 'browser open http://localhost:5173/settings'); await wait(800); if (!alive()) return;
      at(input); await wait(750); input.classList.add('focus'); log.add('c', 'click "Display name"'); await wait(400); if (!alive()) return;
      val.textContent = ''; log.add('c', 'type "Grace"');
      for (const ch of 'Grace') { val.textContent += ch; await wait(110); if (!alive()) return; }
      await wait(300); at(sw); await wait(750); if (!alive()) return;
      sw.classList.add('on'); page.classList.add('dark'); input.classList.remove('focus'); log.add('c', 'click "Dark mode"'); await wait(700); if (!alive()) return;
      at(save); await wait(750); save.classList.add('press'); await wait(140); save.classList.remove('press'); log.add('c', 'click "Save"'); if (!alive()) return;
      toast.classList.add('in'); await wait(700); log.add('ok', 'Page says "Saved". Reloaded: the name is still Grace.'); await wait(1600); if (!alive()) return;
      toast.classList.remove('in'); url.textContent = 'localhost:5173/login';
      log.add('c', 'sign in with the saved "Staging" account'); veil.classList.add('in'); await wait(2600); if (!alive()) return;
      veil.classList.remove('in'); log.add('ok', 'Signed in. The agent did not see the password.'); await wait(2200);
    }, () => { page.classList.add('dark'); sw.classList.add('on'); val.textContent = 'Grace'; toast.classList.add('in'); log.add('ok', 'Page says "Saved". Reloaded: the name is still Grace.'); });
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
