"""Static checks for the Kelvra website. Run from the repository root.

Fails when a page is missing, a local link or image does not resolve, an
emoji or pictograph appears in the source, a native browser tooltip or form
control slips in, or a claim the products cannot back up comes back.
"""
from __future__ import annotations

import posixpath
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE_PAGES = ["index.html", "bench.html", "voice.html", "space.html", "ward.html", "mobile.html"]
DOC_PAGES = sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / "docs").glob("*.html"))
PAGES = SITE_PAGES + DOC_PAGES
SOURCES = PAGES + ["css/site.css", "css/launch.css", "css/docs.css", "js/site.js", "js/docs.js"]
SOURCES += sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / "docs" / "_src").glob("*.html"))

# Nothing private may be published: personal folders, names, e-mail, keys or tokens.
PRIVATE = [
    (re.compile(r"[A-Za-z]:\\Users\\(?!<)[^\\\s<\"']+", re.I), "a personal Windows folder"),
    (re.compile(r"/(home|Users)/[a-z0-9_.-]+/", re.I), "a personal home folder"),
    (re.compile(r"\\AppData\\(Local|Roaming)\\(?!Programs\b)[^\\\s<\"']+\\", re.I), "a personal app-data path"),
    (re.compile(r"[\w.+-]+@[\w-]+\.(com|net|org|io|dev|in|co)\b", re.I), "an e-mail address"),
    (re.compile(r"\b(sk|rk)-[A-Za-z0-9_-]{20,}"), "an API key"),
    (re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}"), "a GitHub token"),
    (re.compile(r"\bAKIA[0-9A-Z]{16}\b"), "an AWS key"),
    (re.compile(r"\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}"), "a token"),
]

EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u26FF\u2700-\u27BF\u2B50\u2B55\uFE0F]")

# Claims removed on purpose: untested or untrue for the shipping products.
BANNED = [
    r"SLSA\s+Level\s+3", r"\bCosign\b", r"\bSigstore\b", r"air-?gap", r"zero[- ]egress",
    r"tamper-evident", r"\bSPDX\b", r"Silero", r"sub-150\s*ms", r"Ctrl\s*\+\s*Space",
    r"Download for (macOS|Linux)", r"open[- ]source", r"\bMIT\b", r"worktree isolation",
]


class Collector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.refs: list[str] = []
        self.ids: set[str] = set()
        self.problems: list[str] = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.add(a["id"])
        for key in ("href", "src"):
            if a.get(key):
                self.refs.append(a[key])
        if "title" in a and tag != "symbol":
            self.problems.append(f"native title tooltip on <{tag}>")
        if tag in ("select", "input", "textarea", "progress", "meter", "datalist"):
            self.problems.append(f"native <{tag}> control")


def main() -> int:
    errors: list[str] = []
    for rel in SOURCES:
        if not (ROOT / rel).is_file():
            errors.append(f"missing file: {rel}")
    if errors:
        print("\n".join(errors))
        return 1

    ids_by_page: dict[str, set[str]] = {}
    refs_by_page: dict[str, list[str]] = {}
    for page in PAGES:
        text = (ROOT / page).read_text(encoding="utf-8")
        if "</html>" not in text or "</body>" not in text:
            errors.append(f"{page}: document is not closed")
        c = Collector()
        c.feed(text)
        ids_by_page[page] = c.ids
        refs_by_page[page] = c.refs
        errors += [f"{page}: {p}" for p in c.problems]

    for page, refs in refs_by_page.items():
        base = posixpath.dirname(page)
        for ref in refs:
            if ref.startswith(("http://", "https://", "mailto:")):
                continue
            path, _, frag = ref.partition("#")
            target = page if path == "" else posixpath.normpath(posixpath.join(base, path))
            if path and not (ROOT / target).exists():
                errors.append(f"{page}: broken link or asset: {ref}")
                continue
            if frag and target in ids_by_page and frag not in ids_by_page[target]:
                errors.append(f"{page}: missing anchor #{frag} in {target}")

    for rel in SOURCES:
        text = (ROOT / rel).read_text(encoding="utf-8")
        for n, line in enumerate(text.splitlines(), 1):
            if EMOJI.search(line):
                errors.append(f"{rel}:{n}: emoji or pictograph")
            for pattern in BANNED:
                if re.search(pattern, line, re.IGNORECASE):
                    errors.append(f"{rel}:{n}: removed claim is back: {pattern}")
            for pattern, what in PRIVATE:
                if pattern.search(line):
                    errors.append(f"{rel}:{n}: looks like {what}; private details must not be published")

    for sheet in ("css/site.css", "css/launch.css", "css/docs.css"):
        css = (ROOT / sheet).read_text(encoding="utf-8")
        if re.search(r"transition:\s*all", css):
            errors.append(f"{sheet}: transition: all")
        if "prefers-reduced-motion" not in css:
            errors.append(f"{sheet}: no reduced-motion rule")

    if errors:
        print("\n".join(errors))
        return 1
    print(f"Site checks passed: {len(SITE_PAGES)} site pages, {len(DOC_PAGES)} docs pages, {sum(len(r) for r in refs_by_page.values())} links and assets.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
