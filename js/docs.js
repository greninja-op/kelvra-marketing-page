/* Kelvra docs: search, copy buttons, the "On this page" highlight and the
   phone menu. No dependencies. The search box is a custom control (no native
   input), with the searchbox and listbox roles and full keyboard use. */
(() => {
  'use strict';
  const pages = window.KELVRA_DOCS || [];

  /* ------------------------------------------------------------- search */
  const dlg = document.querySelector('[data-search]');
  const box = dlg && dlg.querySelector('[data-query]');
  const list = dlg && dlg.querySelector('[data-results]');
  let hits = [];
  let sel = 0;
  let opener = null;

  const words = (s) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const score = (p, terms) => {
    let total = 0;
    const title = p.t.toLowerCase(), heads = p.h.join(' ').toLowerCase(), text = p.x.toLowerCase(), desc = p.d.toLowerCase();
    for (const t of terms) {
      let s = 0;
      if (title.includes(t)) s += 10;
      if (heads.includes(t)) s += 5;
      if (desc.includes(t)) s += 3;
      if (text.includes(t)) s += 1;
      if (!s) return 0;
      total += s;
    }
    return total;
  };
  const snippet = (p, terms) => {
    const lower = p.x.toLowerCase();
    const at = terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
    if (at === undefined) return p.d;
    const start = Math.max(0, at - 40);
    return (start ? '...' : '') + p.x.slice(start, start + 140).trim() + '...';
  };
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const render = () => {
    const terms = words(box.textContent);
    if (!terms.length) {
      hits = pages.slice(0, 8);
    } else {
      hits = pages.map((p) => ({ p, s: score(p, terms) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).slice(0, 10).map((r) => r.p);
    }
    sel = 0;
    if (!hits.length) {
      list.innerHTML = '<li class="empty" role="option" aria-disabled="true">No page matches. Try another word.</li>';
      box.removeAttribute('aria-activedescendant');
      return;
    }
    list.innerHTML = hits.map((p, i) => `<li id="r-${i}" role="option" aria-selected="${i === 0}" data-i="${i}"><b>${esc(p.t)}</b><small>${esc(p.g)} - ${esc(terms.length ? snippet(p, terms) : p.d)}</small></li>`).join('');
    box.setAttribute('aria-activedescendant', 'r-0');
  };
  const move = (d) => {
    if (!hits.length) return;
    sel = (sel + d + hits.length) % hits.length;
    [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === sel)));
    const li = list.children[sel];
    box.setAttribute('aria-activedescendant', li.id);
    li.scrollIntoView({ block: 'nearest' });
  };
  const open = () => {
    if (!dlg) return;
    opener = document.activeElement;
    dlg.hidden = false;
    requestAnimationFrame(() => dlg.classList.add('open'));
    box.textContent = '';
    render();
    box.focus();
  };
  const close = () => {
    dlg.classList.remove('open');
    dlg.hidden = true;
    if (opener && opener.focus) opener.focus();
  };
  const go = (i) => { const p = hits[i]; if (p) window.location.href = p.u; };

  if (dlg) {
    document.querySelectorAll('[data-search-open]').forEach((b) => b.addEventListener('click', open));
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dlg.hidden ? open() : close(); return; }
      if (e.key === '/' && dlg.hidden && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { e.preventDefault(); open(); }
    });
    box.addEventListener('input', render);
    // Plain text only: drop formatting from pasted text.
    box.addEventListener('paste', (e) => {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' ');
      document.execCommand('insertText', false, text);
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); go(sel); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    list.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) go(Number(li.dataset.i)); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
    // Keep focus inside the dialog while it is open.
    dlg.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); box.focus(); } });
  }

  /* ------------------------------------------------------- copy buttons */
  document.querySelectorAll('.docs-body pre').forEach((pre) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'docs-copy';
    b.textContent = 'Copy';
    b.setAttribute('aria-label', 'Copy this code');
    b.addEventListener('click', async () => {
      const code = pre.querySelector('code') || pre;
      try {
        await navigator.clipboard.writeText(code.textContent);
        b.textContent = 'Copied';
      } catch {
        b.textContent = 'Select and copy';
      }
      setTimeout(() => { b.textContent = 'Copy'; }, 1600);
    });
    pre.appendChild(b);
  });

  /* ------------------------------------------- On this page: current part */
  const links = [...document.querySelectorAll('.docs-toc a')];
  if (links.length && 'IntersectionObserver' in window) {
    const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) {
          links.forEach((a) => a.classList.remove('is-active'));
          const a = byId.get(en.target.id);
          if (a) a.classList.add('is-active');
        }
      }
    }, { rootMargin: '0px 0px -70% 0px', threshold: 0 });
    byId.forEach((_, id) => { const h = document.getElementById(id); if (h) io.observe(h); });
  }

  /* ------------------------------- screenshots: one lit part at a time */
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const STEP_MS = 3400;
  const GAP = 8;
  document.querySelectorAll('.docs-shot-frame[data-spots]').forEach((frame) => {
    const spots = frame.dataset.spots.split(';').map((s) => s.split(',').map(Number));
    const names = (frame.dataset.labels || '').split(';');
    if (!spots.length || spots.some((s) => s.length !== 4 || s.some(Number.isNaN))) return;

    const light = document.createElement('div');
    light.className = 'docs-shot-light';
    const tag = document.createElement('div');
    tag.className = 'docs-shot-tag';
    tag.setAttribute('aria-hidden', 'true');
    tag.innerHTML = '<b></b><span></span>';
    frame.append(light, tag);
    frame.classList.add('is-live');

    // Caption numbers <b>1</b> turn into buttons that show their part.
    const keys = [];
    const cap = frame.parentElement.querySelector('figcaption');
    if (cap && spots.length > 1) {
      cap.querySelectorAll('b').forEach((b) => {
        const n = Number(b.textContent.trim());
        if (!Number.isInteger(n) || n < 1 || n > spots.length) return;
        const k = document.createElement('button');
        k.type = 'button';
        k.className = 'docs-shot-key';
        k.textContent = String(n);
        k.setAttribute('aria-label', `Show part ${n}: ${names[n - 1] || ''}`.trim());
        k.setAttribute('aria-pressed', 'false');
        k.addEventListener('click', () => { pinned = true; stop(); show(n - 1); });
        b.replaceWith(k);
        keys[n - 1] = k;
      });
    }

    let cur = -1;
    let timer = 0;
    let swap = 0;
    let visible = false;
    let paused = false;
    let pinned = false;

    const placeTag = () => {
      if (cur < 0) return;
      const [x, y, w, h] = spots[cur];
      const fw = frame.clientWidth, fh = frame.clientHeight;
      const tw = tag.offsetWidth, th = tag.offsetHeight;
      const sx = x / 100 * fw, sy = y / 100 * fh, sh = h / 100 * fh;
      let top = sy + sh + GAP;                                   // below the part
      if (top + th > fh - GAP) top = sy - th - GAP;              // else above it
      if (top < GAP) top = Math.min(Math.max(sy + GAP, GAP), fh - th - GAP); // else inside it
      const left = Math.min(Math.max(sx, GAP), Math.max(GAP, fw - tw - GAP));
      tag.style.left = `${left}px`;
      tag.style.top = `${Math.max(GAP, top)}px`;
    };

    const show = (i) => {
      const first = cur < 0;
      cur = i;
      const [x, y, w, h] = spots[i];
      Object.assign(light.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` });
      keys.forEach((k, j) => k && k.setAttribute('aria-pressed', String(j === i)));
      clearTimeout(swap);
      tag.classList.remove('is-shown');
      swap = setTimeout(() => {
        tag.querySelector('b').textContent = String(i + 1);
        tag.querySelector('span').textContent = names[i] || '';
        placeTag();
        tag.classList.add('is-shown');
      }, first || still.matches ? 0 : 240);
    };

    const stop = () => { clearInterval(timer); timer = 0; };
    const start = () => {
      stop();
      if (spots.length < 2 || still.matches || paused || pinned || !visible) return;
      timer = setInterval(() => show((cur + 1) % spots.length), STEP_MS);
    };

    show(0);
    frame.parentElement.addEventListener('mouseenter', () => { paused = true; stop(); });
    frame.parentElement.addEventListener('mouseleave', () => { paused = false; start(); });
    frame.parentElement.addEventListener('focusin', () => { paused = true; stop(); });
    frame.parentElement.addEventListener('focusout', () => { paused = false; start(); });
    if ('ResizeObserver' in window) new ResizeObserver(placeTag).observe(frame);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        for (const en of entries) {
          visible = en.isIntersecting;
          if (visible) { frame.classList.add('is-on'); start(); } else { stop(); }
        }
      }, { threshold: 0.35 }).observe(frame);
    } else {
      visible = true;
      frame.classList.add('is-on');
      start();
    }
  });

  /* ---------------------------------------------------- phone docs menu */
  const menuBtn = document.querySelector('[data-docs-menu]');
  const shell = document.querySelector('.docs-shell');
  if (menuBtn && shell) {
    menuBtn.addEventListener('click', () => {
      const openNow = !shell.classList.contains('side-open');
      shell.classList.toggle('side-open', openNow);
      menuBtn.setAttribute('aria-expanded', String(openNow));
    });
  }
})();
