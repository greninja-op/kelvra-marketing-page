/* Home page: the live Bench session (Code and Chat) and the account switch.
   No dependencies. Each demo plays only while it is on screen, stops when it
   scrolls away, and shows its finished state for prefers-reduced-motion.
   All content is sample content. */
(() => {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const make = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  // Adds a node to a box that shows its newest lines at the bottom, and keeps
  // only the last `keep` children so the DOM stays small.
  const push = (box, node, keep = 18) => {
    box.appendChild(node);
    requestAnimationFrame(() => node.classList.add('in'));
    while (box.children.length > keep) box.firstElementChild.remove();
    return node;
  };
  const watch = (root, onEnter, onLeave) => {
    if (!('IntersectionObserver' in window)) { onEnter(); return; }
    new IntersectionObserver(([en]) => (en.isIntersecting ? onEnter() : onLeave()), { threshold: 0.25 }).observe(root);
  };

  /* ================================================== live Bench session */
  document.querySelectorAll('[data-live-demo]').forEach((root) => {
    const tabs = [...root.querySelectorAll('[data-view]')];
    const scenes = { code: root.querySelector('[data-scene="code"]'), chat: root.querySelector('[data-scene="chat"]') };
    const panes = {};
    root.querySelectorAll('[data-pane]').forEach((p) => {
      panes[p.dataset.pane] = { p, out: p.querySelector('.lv-out'), st: p.querySelector('.lp-state'), dot: root.querySelector(`[data-for="${p.dataset.pane}"] .dot`) };
    });
    const counter = (k) => root.querySelector(`[data-c="${k}"] b`);
    const inbox = root.querySelector('[data-c="inbox"]');
    const thread = root.querySelector('[data-chat-thread]');
    const input = root.querySelector('[data-chat-input]');
    const inputBox = input.parentElement;
    const send = root.querySelector('[data-chat-send]');

    let token = 0;
    let visible = false;
    let pinned = null;
    let view = 'code';

    const setView = (v) => {
      view = v;
      tabs.forEach((t) => { const on = t.dataset.view === v; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
      Object.entries(scenes).forEach(([k, s]) => s.classList.toggle('is-on', k === v));
    };

    /* ---------- terminal helpers */
    const recount = () => {
      const states = Object.values(panes).map((P) => P.st.dataset.s);
      const n = (s) => states.filter((x) => x === s).length;
      counter('wait').textContent = n('waiting');
      counter('work').textContent = n('working');
      counter('done').textContent = n('done');
      const w = n('waiting');
      inbox.textContent = w ? String(w) : '';
      inbox.classList.toggle('on', w > 0);
    };
    const setState = (P, s, label) => {
      P.st.dataset.s = s;
      P.st.querySelector('em').textContent = label;
      if (P.dot) P.dot.dataset.s = s;
      recount();
    };
    const line = (P, cls, html) => push(P.out, make('p', `ln ${cls || ''}`, html));
    const typeInto = async (span, text, alive, speed = 26) => {
      for (const ch of text) {
        if (!alive()) return false;
        span.textContent += ch;
        await wait(speed + Math.random() * 34);
      }
      return true;
    };
    const prompt = async (P, text, alive, sig = '&gt;') => {
      const n = line(P, 'pr typing', `<span class="sig">${sig}</span><span class="t"></span>`);
      const ok = await typeInto(n.querySelector('.t'), text, alive);
      n.classList.remove('typing');
      return ok;
    };
    const progress = async (P, total, alive, ms, tail = '') => {
      const n = line(P, 'pg', `<span class="bar"><span></span></span><em>0/${total}${tail}</em>`);
      const fill = n.querySelector('.bar span');
      const em = n.querySelector('em');
      for (let i = 1; i <= total; i += 1) {
        if (!alive()) return false;
        fill.style.transform = `scaleX(${i / total})`;
        em.textContent = `${i}/${total}${tail}`;
        await wait(ms);
      }
      return true;
    };
    const resetCode = () => {
      Object.values(panes).forEach((P) => { P.out.textContent = ''; setState(P, 'idle', 'Idle'); });
    };

    /* ---------- Code view: four terminals at once */
    const playCode = async (alive) => {
      resetCode();
      const { a: A, b: B, c: C, d: D } = panes;
      const s = async (ms) => { await wait(ms); return alive(); };

      const runA = async () => {
        line(A, 'dim', 'storefront  fix/order-total');
        if (!await s(500)) return;
        if (!await prompt(A, 'The checkout test fails about one run in five. Find out why and fix it.', alive)) return;
        setState(A, 'working', 'Working');
        if (!await s(600)) return;
        line(A, 'lv-act', '<b></b>Read <code>src/checkout/total.ts</code>');
        if (!await s(700)) return;
        line(A, 'lv-act', '<b></b>Ran <code>npm test -- checkout --repeat 20</code>');
        if (!await progress(A, 20, alive, 70, ' runs')) return;
        line(A, 'bad', 'FAIL  4 of 20 runs  expected 42.50, received 40.00');
        if (!await s(900)) return;
        line(A, 'say', 'The total renders before the tax request resolves. It is a race, not a bad assertion.');
        if (!await s(1100)) return;
        line(A, 'lv-act', '<b></b>Edit <code>src/checkout/total.ts</code>');
        if (!await s(250)) return;
        line(A, 'del', '-  const total = subtotal + tax;');
        if (!await s(200)) return;
        line(A, 'add', '+  const total = await withTax(subtotal);');
        if (!await s(900)) return;
        line(A, 'lv-act', '<b></b>Ran <code>npm test -- checkout --repeat 20</code>');
        if (!await progress(A, 20, alive, 55, ' runs')) return;
        line(A, 'good', 'PASS  20 of 20 runs');
        setState(A, 'done', 'Done');
      };

      const runB = async () => {
        line(B, 'dim', 'api  fix/order-total');
        if (!await s(1200)) return;
        if (!await prompt(B, 'Run the order tests, then push the branch.', alive)) return;
        setState(B, 'working', 'Working');
        if (!await s(500)) return;
        line(B, 'lv-act', '<b></b>Ran <code>cargo test -p orders</code>');
        for (const t of ['   Compiling orders v0.4.1', '   Compiling api v1.8.0', '    Finished test profile in 6.2s', '     Running 38 tests']) {
          line(B, 'dim', t);
          if (!await s(420)) return;
        }
        if (!await progress(B, 38, alive, 48)) return;
        line(B, 'good', 'test result: ok. 38 passed; 0 failed');
        if (!await s(700)) return;
        const ap = push(B.out, make('div', 'ap', '<p><b>Antigravity wants to run</b><code>git push origin fix/order-total</code></p><div class="ap-row"><span class="ap-b" data-ok>Approve once</span><span class="ap-b ghost">Deny</span></div>'));
        setState(B, 'waiting', 'Waiting for you');
        if (!await s(3400)) return;
        ap.querySelector('[data-ok]').classList.add('press');
        if (!await s(200)) return;
        ap.classList.add('answered');
        ap.querySelector('.ap-row').innerHTML = '<em>Approved once from the inbox</em>';
        setState(B, 'working', 'Working');
        if (!await s(500)) return;
        line(B, 'dim', 'To github.com:storefront/api.git');
        line(B, 'dim', ' * [new branch]  fix/order-total -&gt; fix/order-total');
        setState(B, 'done', 'Done');
      };

      const runC = async () => {
        line(C, 'dim', 'docs  main');
        if (!await s(2200)) return;
        if (!await prompt(C, 'Write a short note on how checkout totals are worked out.', alive)) return;
        setState(C, 'working', 'Working');
        if (!await s(600)) return;
        line(C, 'lv-act', '<b></b>Read 3 files');
        if (!await s(800)) return;
        line(C, 'lv-act', '<b></b>Write <code>docs/checkout-totals.md</code>');
        for (const t of ['# Checkout totals', 'The total waits for the tax quote.', 'Discounts apply before tax.', 'Rounding happens once, at the end.']) {
          const n = line(C, 'md', '');
          if (!await typeInto(n, t, alive, 16)) return;
          if (!await s(160)) return;
        }
        line(C, 'good', 'Wrote docs/checkout-totals.md (14 lines)');
        setState(C, 'done', 'Done');
      };

      const runD = async (finished) => {
        line(D, 'dim', 'storefront');
        if (!await s(300)) return;
        if (!await prompt(D, 'npm run dev', alive, '$')) return;
        setState(D, 'working', 'Running');
        if (!await s(700)) return;
        line(D, 'dim', '  VITE v5.4.2  ready in 412 ms');
        line(D, 'link', '  Local:   http://localhost:5173/');
        const reqs = [['GET', '/', '200', '6 ms'], ['GET', '/checkout', '200', '18 ms'], ['GET', '/api/tax?zip=94107', '200', '41 ms'], ['POST', '/api/orders', '201', '63 ms'], ['GET', '/checkout/done', '200', '9 ms']];
        let i = 0;
        while (alive() && !finished()) {
          if (!await s(900 + Math.random() * 900)) return;
          const [m, path, code, ms] = reqs[i % reqs.length];
          line(D, 'req', `<span class="m">${m}</span><span class="p">${path}</span><span class="s">${code}</span><span class="t">${ms}</span>`);
          i += 1;
        }
      };

      let end = false;
      const main = Promise.all([runA(), runB(), runC()]).then(() => { end = true; });
      await Promise.all([main, runD(() => end)]);
      if (alive()) await wait(3200);
    };

    const finalCode = () => {
      resetCode();
      const { a: A, b: B, c: C, d: D } = panes;
      [
        [A, 'pr', '<span class="sig">&gt;</span>The checkout test fails about one run in five. Find out why and fix it.'],
        [A, 'bad', 'FAIL  4 of 20 runs  expected 42.50, received 40.00'],
        [A, 'del', '-  const total = subtotal + tax;'],
        [A, 'add', '+  const total = await withTax(subtotal);'],
        [A, 'good', 'PASS  20 of 20 runs'],
        [B, 'pr', '<span class="sig">&gt;</span>Run the order tests, then push the branch.'],
        [B, 'good', 'test result: ok. 38 passed; 0 failed'],
        [C, 'pr', '<span class="sig">&gt;</span>Write a short note on how checkout totals are worked out.'],
        [C, 'good', 'Wrote docs/checkout-totals.md (14 lines)'],
        [D, 'pr', '<span class="sig">$</span>npm run dev'],
        [D, 'link', '  Local:   http://localhost:5173/'],
      ].forEach(([P, c, h]) => line(P, c, h));
      push(B.out, make('div', 'ap', '<p><b>Antigravity wants to run</b><code>git push origin fix/order-total</code></p><div class="ap-row"><span class="ap-b">Approve once</span><span class="ap-b ghost">Deny</span></div>'));
      setState(A, 'done', 'Done'); setState(B, 'waiting', 'Waiting for you'); setState(C, 'done', 'Done'); setState(D, 'working', 'Running');
    };

    /* ---------- Chat view: type, think, use tools, hand over a file */
    const chatParts = {
      ask: 'Make a one-page PDF of this week\'s failed test runs.',
      reply: 'Four tests failed this week, all in checkout. Three were the same race in the tax request, now fixed on fix/order-total. The fourth is a timeout in the payment mock. The PDF lists each one with the run, the error and the fix.',
    };
    const assistant = () => {
      const m = push(thread, make('div', 'cm-a', '<span class="cm-av"><img src="assets/icons/claude-code.svg" alt="" /></span><div class="cm-body"></div>'), 6);
      return m.querySelector('.cm-body');
    };
    const tool = (body, verb, what) => push(body, make('div', 'cm-tool', `<p><b>${verb}</b><code>${what}</code><span class="cm-st">Running</span></p><div class="cm-tout"></div>`), 8);
    const fileCard = () => make('div', 'cm-file', '<span class="cm-ficon"><svg aria-hidden="true"><use href="#i-file"/></svg></span><div class="cm-fmeta"><b>test-failures.pdf</b><small>PDF, 1 page</small></div><span class="cm-btn">Open</span><span class="cm-btn"><svg aria-hidden="true"><use href="#i-download"/></svg>Download</span>');
    const resetChat = () => {
      thread.textContent = '';
      input.textContent = '';
      inputBox.classList.remove('has', 'typing');
      send.classList.remove('ready', 'press');
    };

    const playChat = async (alive) => {
      resetChat();
      const s = async (ms) => { await wait(ms); return alive(); };
      if (!await s(700)) return;
      inputBox.classList.add('has', 'typing');
      send.classList.add('ready');
      if (!await typeInto(input, chatParts.ask, alive, 22)) return;
      inputBox.classList.remove('typing');
      if (!await s(450)) return;
      send.classList.add('press');
      if (!await s(140)) return;
      send.classList.remove('press', 'ready');
      push(thread, make('div', 'cm-u', chatParts.ask), 6);
      input.textContent = '';
      inputBox.classList.remove('has');
      if (!await s(500)) return;

      const body = assistant();
      const think = push(body, make('p', 'cm-think', 'Thinking'), 8);
      if (!await s(1400)) return;
      think.remove();

      const t1 = tool(body, 'Ran', 'npm test -- --reporter=json');
      if (!await s(500)) return;
      for (const l of ['checkout/total.test.ts    3 failed of 20', 'payments/mock.test.ts     1 timed out', '236 passed in 41.8 s']) {
        push(t1.querySelector('.cm-tout'), make('p', '', l), 6);
        if (!await s(420)) return;
      }
      const st1 = t1.querySelector('.cm-st'); st1.textContent = 'Done'; st1.classList.add('done');
      if (!await s(400)) return;
      const t2 = tool(body, 'Read', '.bench/test-runs (14 files)');
      if (!await s(800)) return;
      const st2 = t2.querySelector('.cm-st'); st2.textContent = 'Done'; st2.classList.add('done');
      if (!await s(400)) return;

      const p = push(body, make('p', 'cm-text', ''), 8);
      for (const w of chatParts.reply.split(' ')) {
        if (!alive()) return;
        p.textContent += (p.textContent ? ' ' : '') + w;
        await wait(38 + Math.random() * 40);
      }
      if (!await s(500)) return;
      push(body, fileCard(), 8);
      if (!await s(4200)) return;
    };

    const finalChat = () => {
      resetChat();
      push(thread, make('div', 'cm-u', chatParts.ask), 6);
      const body = assistant();
      const t1 = tool(body, 'Ran', 'npm test -- --reporter=json');
      const st = t1.querySelector('.cm-st'); st.textContent = 'Done'; st.classList.add('done');
      push(body, make('p', 'cm-text', chatParts.reply), 8);
      push(body, fileCard(), 8);
    };

    /* ---------- controller */
    const run = async () => {
      const me = ++token;
      const alive = () => me === token && visible;
      while (alive()) {
        const v = pinned || view;
        setView(v);
        await (v === 'code' ? playCode(alive) : playChat(alive));
        if (!alive()) return;
        if (!pinned) view = v === 'code' ? 'chat' : 'code';
        await wait(400);
      }
    };

    const choose = (v) => {
      pinned = v;
      setView(v);
      if (reduced.matches) return;
      if (visible) run();
    };
    tabs.forEach((t) => {
      t.addEventListener('click', () => choose(t.dataset.view));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const i = (tabs.indexOf(t) + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[i].focus();
        choose(tabs[i].dataset.view);
      });
    });

    setView('code');
    if (reduced.matches) { finalCode(); finalChat(); return; }
    watch(root, () => { if (!visible) { visible = true; run(); } }, () => { visible = false; token += 1; });
  });

  /* ============================================== account switch with wire */
  document.querySelectorAll('[data-acct-demo]').forEach((root) => {
    const card = (k) => root.querySelector(`[data-acc="${k}"]`);
    const work = card('work');
    const pers = card('personal');
    const badge = root.querySelector('.ac-badge');
    const svg = root.querySelector('.ac-wire');
    const pathOld = svg.querySelector('.ac-path.old');
    const pathNew = svg.querySelector('.ac-path.new');
    const endFrom = root.querySelector('.ac-end.from');
    const endTo = root.querySelector('.ac-end.to');
    const pulse = root.querySelector('.ac-pulse');
    const thread = root.querySelector('.ac-thread');
    const body = root.querySelector('[data-th-body]');
    const pill = root.querySelector('.ac-pill');
    const pillName = pill.querySelector('[data-pill]');
    let source = work;

    const meter = (c, p) => {
      c.querySelector('.ac-meter span').style.transform = `scaleX(${Math.min(p, 100) / 100})`;
      c.querySelector('.ac-use em').textContent = `${Math.round(p)}%`;
    };
    const note = (c, s, text) => {
      const n = c.querySelector('.ac-note');
      n.dataset.s = s;
      n.querySelector('span').textContent = text;
    };
    const wired = () => getComputedStyle(svg).display !== 'none';
    const points = (from) => {
      const r = root.getBoundingClientRect();
      const a = from.getBoundingClientRect();
      const t = thread.getBoundingClientRect();
      return { sx: a.right - r.left, sy: a.top - r.top + a.height / 2, tx: t.left - r.left, ty: t.top - r.top + 30 };
    };
    const curve = ({ sx, sy, tx, ty }) => {
      const dx = Math.max(28, (tx - sx) * 0.55);
      return `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${(sx + dx).toFixed(1)} ${sy.toFixed(1)}, ${(tx - dx).toFixed(1)} ${ty.toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}`;
    };
    const sizeSvg = () => {
      const r = root.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${r.width.toFixed(0)} ${r.height.toFixed(0)}`);
    };
    const place = (dot, x, y) => { dot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
    // Draws a path from a card to the thread. With animate, the line draws itself in.
    const draw = (path, from, animate) => {
      const pt = points(from);
      const d = curve(pt);
      path.setAttribute('d', d);
      const len = path.getTotalLength();
      path.style.transition = 'none';
      path.style.strokeDasharray = `${len} ${len}`;
      path.style.strokeDashoffset = animate ? `${len}` : '0';
      if (animate) {
        path.getBoundingClientRect();
        path.style.transition = '';
        path.style.strokeDashoffset = '0';
      }
      return { d, pt };
    };
    const flow = (d) => {
      pulse.style.offsetPath = `path("${d}")`;
      pulse.classList.add('run');
    };
    const layout = () => {
      if (!wired()) return;
      sizeSvg();
      const active = pathNew.classList.contains('on') ? pathNew : pathOld;
      const { d, pt } = draw(active, source, false);
      if (active === pathOld && pathOld.classList.contains('cut')) pathOld.style.strokeDasharray = '3 7';
      place(endFrom, pt.sx, pt.sy);
      place(endTo, pt.tx, pt.ty);
      if (pulse.classList.contains('run')) pulse.style.offsetPath = `path("${d}")`;
    };
    const say = (cls, html) => push(body, make('div', cls, html), 7);
    const stream = async (el, text, alive) => {
      for (const w of text.split(' ')) {
        if (!alive()) return false;
        el.textContent += (el.textContent ? ' ' : '') + w;
        await wait(45 + Math.random() * 45);
      }
      return true;
    };
    // Moves the Default badge to another card and lets it glide there.
    const moveBadge = (to) => {
      const first = badge.getBoundingClientRect();
      to.querySelector('.ac-name').appendChild(badge);
      const last = badge.getBoundingClientRect();
      badge.style.transition = 'none';
      badge.style.transform = `translate(${(first.left - last.left).toFixed(1)}px, ${(first.top - last.top).toFixed(1)}px)`;
      badge.getBoundingClientRect();
      badge.style.transition = '';
      badge.style.transform = '';
    };
    const swapPill = async (name, s) => {
      pill.classList.add('swap');
      await wait(160);
      pillName.textContent = name;
      pill.dataset.s = s;
      pill.classList.remove('swap');
    };
    const notice = (s, icon, title, text) => {
      const n = say('ac-notice', `<span class="ac-ni"><svg aria-hidden="true"><use href="#${icon}"/></svg></span><div class="ac-nt"><b>${title}</b><span>${text}</span></div>`);
      n.dataset.s = s;
      return n;
    };
    const updateNotice = async (n, s, icon, title, text) => {
      const nt = n.querySelector('.ac-nt');
      nt.classList.add('swap');
      await wait(180);
      n.dataset.s = s;
      n.querySelector('use').setAttribute('href', `#${icon}`);
      nt.innerHTML = `<b>${title}</b><span>${text}</span>`;
      nt.classList.remove('swap');
    };
    const LIMIT = 'Five-hour limit reached';

    const reset = () => {
      body.textContent = '';
      say('ac-u', 'The checkout spec fails about one run in five. Find out why and fix it.');
      say('ac-m', 'Reproduced it: 4 failures in 20 runs, all on the order total.');
      work.classList.add('active'); work.classList.remove('limit');
      pers.classList.remove('active');
      if (badge.parentElement !== work.querySelector('.ac-name')) work.querySelector('.ac-name').appendChild(badge);
      badge.style.transform = '';
      meter(work, 71); meter(pers, 12);
      note(work, 'live', 'In use by this terminal'); note(pers, 'idle', 'Ready');
      pillName.textContent = 'Work'; pill.dataset.s = 'live';
      source = work;
      pathOld.classList.remove('cut', 'gone');
      pathNew.classList.remove('on');
      pulse.classList.remove('run');
      if (wired()) {
        sizeSvg();
        const { d, pt } = draw(pathOld, work, false);
        place(endFrom, pt.sx, pt.sy); place(endTo, pt.tx, pt.ty);
        endFrom.dataset.s = 'live';
        flow(d);
      }
    };

    const play = async (alive) => {
      reset();
      const s = async (ms) => { await wait(ms); return alive(); };
      if (!await s(1000)) return;
      const m = say('ac-m', '');
      let use = 71;
      const climb = (async () => {
        while (use < 100 && alive()) { use = Math.min(100, use + 1.5); meter(work, use); await wait(85); }
      })();
      if (!await stream(m, 'The total renders before the tax request resolves. It is a race in the component, not a bad assertion.', alive)) return;
      await climb;
      if (!alive()) return;

      // The limit is reached.
      work.classList.add('limit');
      note(work, 'limit', LIMIT);
      pill.dataset.s = 'limit';
      endFrom.dataset.s = 'limit';
      pulse.classList.remove('run');
      pathOld.classList.add('cut');
      pathOld.style.transition = 'stroke var(--t-normal) var(--ease), opacity var(--t-normal) var(--ease)';
      pathOld.style.strokeDasharray = '3 7';
      const n = notice('limit', 'i-pause', 'Work reached its five-hour limit', 'Auto-switch is on. Moving this terminal to the next Claude Code account.');
      if (!await s(1700)) return;

      // Bench makes the next account the default and re-routes the terminal.
      moveBadge(pers);
      work.classList.remove('active');
      pers.classList.add('active');
      note(work, 'limit', `${LIMIT}. Stays signed in`);
      note(pers, 'live', 'In use by this terminal');
      source = pers;
      if (wired()) {
        const { d, pt } = draw(pathNew, pers, true);
        pathNew.classList.add('on');
        place(endFrom, pt.sx, pt.sy);
        endFrom.dataset.s = 'live';
        pathOld.classList.add('gone');
        await wait(800);
        if (!alive()) return;
        flow(d);
      }
      await swapPill('Personal', 'live');
      await updateNotice(n, 'ok', 'i-check', 'Switched to Personal', 'Same conversation, now on Personal. Bench sent a notice naming both accounts and the limit.');
      if (!await s(900)) return;

      const m2 = say('ac-m', '');
      let use2 = 12;
      const climb2 = (async () => {
        while (use2 < 19 && alive()) { use2 += 0.5; meter(pers, use2); await wait(160); }
      })();
      if (!await stream(m2, 'Fixed: the total now waits for the tax quote. 20 of 20 runs pass.', alive)) return;
      await climb2;
      await s(4200);
    };

    const finalState = () => {
      reset();
      say('ac-m', 'The total renders before the tax request resolves. It is a race in the component, not a bad assertion.');
      work.classList.remove('active'); work.classList.add('limit');
      pers.classList.add('active');
      pers.querySelector('.ac-name').appendChild(badge);
      meter(work, 100); meter(pers, 19);
      note(work, 'limit', `${LIMIT}. Stays signed in`); note(pers, 'live', 'In use by this terminal');
      pillName.textContent = 'Personal'; pill.dataset.s = 'live';
      notice('ok', 'i-check', 'Switched to Personal', 'Same conversation, now on Personal. Bench sent a notice naming both accounts and the limit.');
      say('ac-m', 'Fixed: the total now waits for the tax quote. 20 of 20 runs pass.');
      source = pers;
      pulse.classList.remove('run');
      pathOld.classList.add('gone');
      if (wired()) {
        sizeSvg();
        const { pt } = draw(pathNew, pers, false);
        pathNew.classList.add('on');
        place(endFrom, pt.sx, pt.sy); place(endTo, pt.tx, pt.ty);
      }
    };

    if ('ResizeObserver' in window) new ResizeObserver(() => layout()).observe(root);

    if (reduced.matches) { finalState(); return; }
    let token = 0;
    let visible = false;
    const loop = async () => {
      const me = ++token;
      const alive = () => me === token && visible;
      while (alive()) {
        await play(alive);
        if (!alive()) return;
        await wait(600);
      }
    };
    reset();
    watch(root, () => { if (!visible) { visible = true; loop(); } }, () => { visible = false; token += 1; });
  });
})();
