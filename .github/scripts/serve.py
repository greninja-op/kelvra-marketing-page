"""Local preview of the website that never lets the browser cache a page.

    python .github/scripts/serve.py        then open http://127.0.0.1:8080

Plain `python -m http.server` lets browsers keep old copies, so a changed page
can look unchanged until a hard refresh. This one sends no-store on every file.
"""
from __future__ import annotations

import functools
import http.server
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store, max-age=0")
        # Pages cached by an earlier plain http.server are reused on link clicks
        # without asking the server. One page load from here clears them all.
        path = self.path.split("?", 1)[0]
        if path.endswith((".html", "/")):
            self.send_header("Clear-Site-Data", '"cache"')
        super().end_headers()


if __name__ == "__main__":
    handler = functools.partial(NoCache, directory=str(ROOT))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 8080), handler) as httpd:
        print("Serving the Kelvra website on http://127.0.0.1:8080")
        httpd.serve_forever()
