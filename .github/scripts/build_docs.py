"""Builds the docs pages of the Kelvra website. Run from the repository root:

    python .github/scripts/build_docs.py

Each page's content is a fragment in docs/_src/<slug>.html. This script wraps
it in the site's menu, a sidebar grouped by category, an "On this page" list,
previous and next links and the footer, and writes docs/<slug>.html. It also
writes docs/search-index.js for the search box. The output is plain HTML, so
the site still has no build step; run this only after editing docs/_src/.

It refuses to write anything that looks private: personal folders, e-mail
addresses, keys or tokens.
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "docs" / "_src"
OUT = ROOT / "docs"

# Categories and pages, in reading order. (slug, title, description, badge)
NAV: list[tuple[str, list[tuple[str, str, str, str]]]] = [
    ("Get started", [
        ("index", "Overview", "What Kelvra is, what each product does, and where to start.", ""),
        ("install", "Install Kelvra Bench", "What you need, where to download it, and the first start.", ""),
        ("first-session", "Your first session", "Add a folder, choose agents and launch, in about five minutes.", ""),
        ("tour", "A tour of the window", "The modes, the top bar and the panels on the right.", ""),
    ]),
    ("Run agents", [
        ("launch-pad", "Launch pad", "Presets, session count and Git isolation.", ""),
        ("agents", "Agents and harnesses", "The agent tools Bench runs, and the ones it installs for you.", "Partly in progress"),
        ("terminals", "Terminals and Dashboard", "Terminal states, the Dashboard, the inbox and Changes.", ""),
        ("chat", "Chat, Cowork and Agent", "Plain-language work on your own Claude Code or Codex.", ""),
    ]),
    ("Accounts", [
        ("accounts", "Accounts and usage", "Several accounts, plan limits and automatic switching.", "Partly in progress"),
    ]),
    ("Tools in Bench", [
        ("browser", "Browser panel", "A browser inside Bench that your agents can drive.", ""),
        ("devices", "Phones and emulators", "Android phones, emulators, iPad and iPhone.", ""),
        ("apps", "Apps and MCP servers", "Connect once, grant per workspace, approve every write.", ""),
        ("skills-and-rules", "Skills and rules", "Which instructions an agent receives, and where they come from.", ""),
    ]),
    ("Kelvra Space", [
        ("space", "Space", "Index your workspaces into one searchable graph.", ""),
        ("space-mcp", "Connect agents to Space", "The Space MCP server and its tools.", ""),
    ]),
    ("More products", [
        ("ward", "Ward", "Checks on a frozen copy of your project, with the evidence.", ""),
        ("voice", "Voice", "Dictation, dictionary, style and snippets.", ""),
        ("mobile", "Mobile", "Your Bench sessions on a phone or iPad.", "Not published"),
    ]),
    ("Reference", [
        ("privacy", "Privacy and security", "What stays on your computer, and what agents can reach.", ""),
        ("ports-and-files", "Ports and files", "Where Kelvra listens and where it keeps its data.", ""),
        ("status-labels", "Status labels", "What the labels on features mean.", ""),
        ("glossary", "Glossary", "The words these docs use.", ""),
    ]),
    ("Help", [
        ("troubleshooting", "Troubleshooting", "Fixes for the problems people hit first.", ""),
        ("faq", "Questions", "Short answers to common questions.", ""),
    ]),
]

# Screenshots used by <figure class="shot">: the redacted captures the site already ships.
SHOT_SIZES = {
    "bench-dashboard.webp": (2400, 1500),
    "bench-accounts.webp": (2400, 1500),
    "bench-code.webp": (2400, 1500),
    "bench-chat.webp": (2400, 1500),
    "bench-changes.webp": (2400, 1500),
    "bench-devices.webp": (2400, 1500),
    "bench-space.webp": (2400, 1500),
}

# Anything that looks private stops the build.
PRIVATE = [
    (re.compile(r"[A-Za-z]:\\Users\\(?!<)[^\\\s<]+", re.I), "a personal Windows folder"),
    (re.compile(r"/home/[a-z0-9_-]+/", re.I), "a personal home folder"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"), "an e-mail address"),
    (re.compile(r"\b(sk|pk|rk)-[A-Za-z0-9]{16,}"), "an API key"),
    (re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}"), "a GitHub token"),
    (re.compile(r"\bAKIA[0-9A-Z]{16}\b"), "an AWS key"),
    (re.compile(r"\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}"), "a token"),
    (re.compile(r"(api[_-]?key|secret|password|token)\s*[:=]\s*['\"][^'\"<]{6,}['\"]", re.I), "a secret value"),
]
EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u26FF\u2700-\u27BF\u2B50\u2B55\uFE0F]")

ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>'
ICON_MENU = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'
WIN = '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M0 0h242.7v242.6H0zm269.3 0H512v242.6H269.3zM0 269.3h242.7V512H0zm269.3 0H512V512H269.3"/></svg>'


def slugify(text: str) -> str:
    text = re.sub(r"<[^>]+>", "", text).lower()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def page_url(slug: str) -> str:
    return f"{slug}.html"


def header() -> str:
    links = "".join(f'<a href="../{p}.html">{n}</a>' for p, n in
                    [("bench", "Bench"), ("voice", "Voice"), ("space", "Space"), ("ward", "Ward"), ("mobile", "Mobile")])
    return f"""
  <a class="skip-link" href="#docs-main">Skip to content</a>
  <header class="nav is-solid">
    <div class="wrap-wide nav-inner">
      <a class="brand" href="../index.html" aria-label="Kelvra home">
        <img src="../assets/brand/kelvra-mark-64.webp" alt="" width="28" height="28" />
        <span>Kelvra</span>
      </a>
      <nav class="nav-links" aria-label="Products">{links}<a href="index.html" aria-current="page">Docs</a></nav>
      <a class="btn btn-primary btn-sm nav-cta" href="../index.html#download">Download</a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="nav-sheet" aria-label="Open menu">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
          <line class="l l1" x1="4" y1="7" x2="20" y2="7" /><line class="l l2" x1="4" y1="12" x2="20" y2="12" /><line class="l l3" x1="4" y1="17" x2="20" y2="17" />
        </svg>
      </button>
    </div>
  </header>
  <div class="nav-sheet" id="nav-sheet">{links}<a href="index.html">Docs</a>
    <a class="btn btn-primary" href="../index.html#download">Download for Windows</a>
  </div>"""


def footer() -> str:
    """The site's own footer, with the docs added."""
    return f"""
  <footer class="footer">
    <div class="wrap-wide">
      <div class="footer-top">
        <div class="footer-brand">
          <a class="brand" href="../index.html" aria-label="Kelvra home"><img src="../assets/brand/kelvra-mark-64.webp" alt="" width="28" height="28" /><span>Kelvra</span></a>
          <p>Kelvra Bench runs your coding agents side by side on Windows. Voice, Space, Ward and Mobile work around it.</p>
          <a class="btn btn-primary btn-sm" href="../index.html#download">{WIN}Download for Windows</a>
          <p class="req">Windows 10 and 11, 64-bit.</p>
        </div>
        <nav class="footer-col" aria-labelledby="f-products">
          <h3 id="f-products">Products</h3>
          <ul>
            <li><a href="../bench.html"><img src="../assets/brand/kelvra-mark-64.webp" alt="" />Kelvra Bench</a></li>
            <li><a href="../voice.html"><img src="../assets/brand/kelvra-voice-128.webp" alt="" />Kelvra Voice</a></li>
            <li><a href="../space.html"><img src="../assets/brand/kelvra-mark-64.webp" alt="" />Kelvra Space</a></li>
            <li><a href="../ward.html"><img src="../assets/brand/kelvra-mark-64.webp" alt="" />Kelvra Ward</a></li>
            <li><a href="../mobile.html"><img src="../assets/brand/kelvra-mark-64.webp" alt="" />Kelvra Mobile</a></li>
          </ul>
        </nav>
        <nav class="footer-col" aria-labelledby="f-docs">
          <h3 id="f-docs">Docs</h3>
          <ul>
            <li><a href="install.html">Install Kelvra Bench</a></li>
            <li><a href="first-session.html">Your first session</a></li>
            <li><a href="agents.html">Agents and harnesses</a></li>
            <li><a href="accounts.html">Accounts and usage</a></li>
            <li><a href="troubleshooting.html">Troubleshooting</a></li>
          </ul>
        </nav>
        <nav class="footer-col" aria-labelledby="f-ref">
          <h3 id="f-ref">Reference</h3>
          <ul>
            <li><a href="privacy.html">Privacy and security</a></li>
            <li><a href="ports-and-files.html">Ports and files</a></li>
            <li><a href="status-labels.html">Status labels</a></li>
            <li><a href="glossary.html">Glossary</a></li>
            <li><a href="faq.html">Questions</a></li>
          </ul>
        </nav>
      </div>
      <div class="footer-bar">
        <span>&copy; <span data-year>2026</span> Kelvra. These docs describe the current release; features still being built carry a status label.</span>
        <a class="to-top" href="#docs-main" data-top>Back to top <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg></a>
      </div>
    </div>
    <span class="footer-word" aria-hidden="true">Kelvra</span>
  </footer>"""


def sidebar(current: str) -> str:
    parts: list[str] = []
    for group, pages in NAV:
        gid = "g-" + slugify(group)
        items = []
        for slug, title, _, badge in pages:
            cur = ' aria-current="page"' if slug == current else ""
            b = ""
            if badge:
                cls = "docs-badge note" if badge == "Not published" else "docs-badge"
                b = f'<span class="{cls}">{html.escape(badge)}</span>'
            items.append(f'<li><a href="{page_url(slug)}"{cur}>{html.escape(title)}{b}</a></li>')
        parts.append(f'<section class="docs-group" aria-labelledby="{gid}"><h2 id="{gid}">{html.escape(group)}</h2><ul>{"".join(items)}</ul></section>')
    return f'<aside class="docs-side" id="docs-side" aria-label="Documentation">{"".join(parts)}</aside>'


FIGURE = re.compile(r'<figure class="shot"([^>]*)>(.*?)</figure>', re.S)
ATTR = re.compile(r'([a-z-]+)="([^"]*)"')
_mask_n = [0]


def shot(m: re.Match) -> str:
    """Turns <figure class="shot" data-src data-spots data-crop data-alt> into a
    screenshot that darkens everything except the spots, with an outline on each
    spot. data-labels names each spot (separated by ;). Coordinates are pixels
    of the original capture. Without script, all spots stay lit at once."""
    a = dict(ATTR.findall(m.group(1)))
    src = a.get("data-src", "")
    if src not in SHOT_SIZES:
        raise SystemExit(f"unknown screenshot in a figure: {src}")
    W, H = SHOT_SIZES[src]
    pad = 10
    spots = []
    for part in filter(None, a.get("data-spots", "").split(";")):
        x, y, w, h = (float(v) for v in part.split(","))
        spots.append((max(0, x - pad), max(0, y - pad), w + 2 * pad, h + 2 * pad))
    cx, cy, cw, ch = (float(v) for v in a.get("data-crop", f"0,0,{W},{H}").split(","))
    _mask_n[0] += 1
    mid = f"spot-{_mask_n[0]}"
    holes = "".join(f'<rect x="{x:.0f}" y="{y:.0f}" width="{w:.0f}" height="{h:.0f}" rx="14" fill="black"/>' for x, y, w, h in spots)
    rings = "".join(f'<rect x="{x:.0f}" y="{y:.0f}" width="{w:.0f}" height="{h:.0f}" rx="14" fill="none" stroke="#D97757" stroke-width="{max(3, cw / 400):.1f}"/>' for x, y, w, h in spots)
    labels = [s.strip() for s in a.get("data-labels", "").split(";") if s.strip()]
    if len(labels) != len(spots):
        raise SystemExit(f"{src}: {len(spots)} spots but {len(labels)} labels in a figure")
    # Spots as percentages of the visible (cropped) frame, for js/docs.js, which
    # lights one spot at a time and puts its numbered name tag inside the frame.
    rel = ";".join(
        f"{(x - cx) / cw * 100:.3f},{(y - cy) / ch * 100:.3f},{w / cw * 100:.3f},{h / ch * 100:.3f}"
        for x, y, w, h in spots)
    names = html.escape(";".join(labels))
    inner = (f'width:{W / cw * 100:.3f}%;left:{-cx / cw * 100:.3f}%;top:{-cy / ch * 100:.3f}%')
    cap = m.group(2).strip()
    return (
        f'<figure class="docs-shot"><div class="docs-shot-frame" style="aspect-ratio:{cw:.0f} / {ch:.0f}"'
        f' data-spots="{rel}" data-labels="{names}">'
        f'<div class="docs-shot-inner" style="{inner}">'
        f'<img src="../assets/shots/{src}" width="{W}" height="{H}" loading="lazy" alt="{html.escape(a.get("data-alt", ""))}" />'
        f'<svg class="docs-shot-dim" viewBox="0 0 {W} {H}" preserveAspectRatio="none" aria-hidden="true">'
        f'<defs><mask id="{mid}"><rect width="{W}" height="{H}" fill="white"/>{holes}</mask></defs>'
        f'<rect width="{W}" height="{H}" fill="#0A0A09" fill-opacity="0.66" mask="url(#{mid})"/>{rings}</svg>'
        f'</div></div>{cap}</figure>')


def enrich(body: str) -> tuple[str, list[tuple[int, str, str]]]:
    """Adds ids to h2 and h3, classes to tables, and collects the contents list."""
    body = FIGURE.sub(shot, body)
    toc: list[tuple[int, str, str]] = []
    seen: set[str] = set()

    def heading(m: re.Match) -> str:
        level, attrs, text = m.group(1), m.group(2), m.group(3)
        hid = slugify(text) or "section"
        while hid in seen:
            hid += "-2"
        seen.add(hid)
        toc.append((int(level), hid, re.sub(r"<[^>]+>", "", text)))
        return f'<h{level} id="{hid}"{attrs}>{text}</h{level}>'

    body = re.sub(r"<h([23])((?:\s[^>]*)?)>(.*?)</h\1>", heading, body, flags=re.S)
    body = re.sub(r"<table>", '<div class="docs-scroll"><table class="docs-table">', body)
    body = body.replace("</table>", "</table></div>")
    return body, toc


def build() -> int:
    flat = [(group, *p) for group, pages in NAV for p in pages]
    problems: list[str] = []
    index: list[dict] = []
    for i, (group, slug, title, desc, badge) in enumerate(flat):
        src = SRC / f"{slug}.html"
        if not src.is_file():
            problems.append(f"missing source: docs/_src/{slug}.html")
            continue
        raw = src.read_text(encoding="utf-8")
        for n, line in enumerate(raw.splitlines(), 1):
            for pattern, what in PRIVATE:
                if pattern.search(line):
                    problems.append(f"docs/_src/{slug}.html:{n}: looks like {what}")
            if EMOJI.search(line):
                problems.append(f"docs/_src/{slug}.html:{n}: emoji or pictograph")
        body, toc = enrich(raw)
        toc_html = ""
        if any(level == 2 for level, _, _ in toc):
            items = "".join(f'<li><a href="#{hid}">{html.escape(t)}</a></li>' for level, hid, t in toc if level == 2)
            toc_html = f'<nav class="docs-toc" aria-labelledby="toc-h"><h2 id="toc-h">On this page</h2><ul>{items}</ul></nav>'
        prev_l = next_l = ""
        if i > 0:
            p = flat[i - 1]
            prev_l = f'<a class="prev" href="{page_url(p[1])}"><small>Previous</small><b>{html.escape(p[2])}</b></a>'
        if i < len(flat) - 1:
            n_ = flat[i + 1]
            next_l = f'<a class="next" href="{page_url(n_[1])}"><small>Next</small><b>{html.escape(n_[2])}</b></a>'
        doc_title = "Kelvra Docs" if slug == "index" else f"{title} - Kelvra Docs"
        page = f"""<!DOCTYPE html>
<html lang="en" class="no-js">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>{html.escape(doc_title)}</title>
  <meta name="description" content="{html.escape(desc)}" />
  <meta name="theme-color" content="#1A1918" />
  <link rel="icon" type="image/png" href="../assets/favicon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&amp;family=JetBrains+Mono:wght@400;500&amp;family=Lora:wght@400;500&amp;display=swap" />
  <link rel="stylesheet" href="../css/site.css" />
  <link rel="stylesheet" href="../css/docs.css" />
</head>
<body class="docs">
<!-- Generated by .github/scripts/build_docs.py from docs/_src/{slug}.html. Edit the source, not this file. -->{header()}
  <section class="docs-band" aria-label="Kelvra Docs">
    <div class="wrap-wide docs-band-inner">
      <div>
        <p class="eyebrow">Documentation</p>
        <p class="docs-band-title"><a href="index.html">Kelvra Docs</a></p>
      </div>
      <button class="docs-band-search" type="button" data-search-open aria-haspopup="dialog">{ICON_SEARCH}<span>Search the docs</span><kbd>Ctrl K</kbd></button>
    </div>
  </section>
  <div class="docs-shell">
    <button class="docs-menu-btn" type="button" aria-expanded="false" aria-controls="docs-side" data-docs-menu>{ICON_MENU}<span>Docs menu</span></button>
    {sidebar(slug)}
    <main class="docs-main" id="docs-main">
      <p class="docs-crumb">{html.escape(group)}</p>
      <h1>{html.escape(title)}</h1>
      <p class="docs-lede">{html.escape(desc)}</p>
      <article class="docs-body">
{body.strip()}
      </article>
      <nav class="docs-pager" aria-label="Previous and next">{prev_l}{next_l}</nav>
    </main>
    {toc_html}
  </div>
  <div class="docs-search" data-search role="dialog" aria-modal="true" aria-label="Search the docs" hidden>
    <div class="docs-search-panel">
      <div class="docs-search-field">{ICON_SEARCH}<div class="docs-query" contenteditable="true" role="searchbox" aria-label="Search the docs" aria-controls="docs-results" data-placeholder="Search the docs" spellcheck="false" data-query></div></div>
      <ul class="docs-results" id="docs-results" role="listbox" aria-label="Results" data-results></ul>
      <div class="docs-search-foot"><span><kbd>Enter</kbd> open</span><span><kbd>Up</kbd> <kbd>Down</kbd> move</span><span><kbd>Esc</kbd> close</span></div>
    </div>
  </div>{footer()}
  <script src="../js/site.js"></script>
  <script src="search-index.js"></script>
  <script src="../js/docs.js"></script>
</body>
</html>
"""
        (OUT / page_url(slug)).write_text(page, encoding="utf-8")
        text = re.sub(r"<[^>]+>", " ", body)
        text = html.unescape(re.sub(r"\s+", " ", text)).strip()
        index.append({"t": title, "g": group, "u": page_url(slug), "d": desc,
                      "h": [t for _, _, t in toc], "x": text[:4000]})
    if problems:
        print("\n".join(problems))
        return 1
    (OUT / "search-index.js").write_text(
        "/* Generated by .github/scripts/build_docs.py. */\nwindow.KELVRA_DOCS = " + json.dumps(index, ensure_ascii=True) + ";\n",
        encoding="utf-8")
    print(f"Docs built: {len(index)} pages.")
    return 0


if __name__ == "__main__":
    sys.exit(build())
