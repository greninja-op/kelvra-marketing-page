# Kelvra website

The marketing site for Kelvra Bench and the tools around it. Plain HTML, CSS and JavaScript, with no build step.

## Pages

| Page | What it covers |
| --- | --- |
| `index.html` | Landing page: Kelvra Bench, a tour of its modes, the agent tools it runs, the Kelvra family, download |
| `bench.html` | Kelvra Bench in detail, with a step-by-step first session |
| `voice.html` | Kelvra Voice: dictation, clean-up, dictionary, style, transforms |
| `space.html` | Kelvra Space: the graph, search and the MCP server for agents |
| `ward.html` | Kelvra Ward: reviews, evidence, verified repairs and the release gate |
| `mobile.html` | Kelvra Mobile for Android and iPad |

## How it is built

- `css/site.css` uses only the Kelvra design tokens (`design-reference/` in the KELVRA workspace): the warm charcoal surfaces, cream text, coral `#D97757` for the primary action, Lora, Inter and JetBrains Mono, the 3/6/8/12 px radius scale and the `cubic-bezier(0.16, 1, 0.3, 1)` curve.
- `js/site.js` handles the menu, the scroll reveals, the hero frame that settles as you scroll, and the scroll stories that swap screenshots. Motion uses transform and opacity only, follows scroll or a click, and stops for `prefers-reduced-motion`.
- The Windows download link is set in one place: `CONFIG.downloadUrl` at the top of `js/site.js`.

## Screens

- `assets/shots/` holds captures of the real apps: Bench, Voice and Space were captured from running builds in headless Chrome with every non-GET request blocked, so nothing in the apps changed. Personal paths and e-mail addresses were redacted in the page before capture. Terminal text in the Bench grid and some chat titles are sample content; the interface is unchanged. The Ward screens come from Ward's own QA runs.
- The phone screens on `mobile.html` are rebuilt in HTML from the Android app's Compose code (`Theme.kt`, `Components.kt`, `SessionsScreen.kt`, `SessionScreen.kt`, `PairScreen.kt`), with the app's own colours, sizes and text. Replace them with device captures when they exist.
- Agent tool icons in `assets/icons/` are the same files Kelvra Bench ships in `ui/assets/icons/`.

## Rules for content

Only describe what the products do today and what their tests cover. `.github/scripts/check_site.py` fails the build if a removed claim comes back (for example SLSA Level 3, Cosign, air-gap, macOS or Linux downloads), if a link or asset is broken, if an emoji appears, or if a native tooltip or form control is used.

## Docs

`docs/` holds the documentation as normal pages of the site, with the same menu, footer and styles (`css/docs.css`, `js/docs.js`). Each page's content is a fragment in `docs/_src/<page>.html`. After editing one, rebuild the pages, the sidebar and the search index:

```bash
python .github/scripts/build_docs.py
```

The sidebar order and categories are the `NAV` list at the top of that script. The build stops if a fragment contains anything that looks private (a personal folder path, an e-mail address, a key or a token), and `check_site.py` checks the same on every page. Features that are not finished carry a status label on their page.

## Local preview

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`.

## Checks

```bash
python .github/scripts/check_site.py
```
