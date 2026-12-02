# AGENTS.md

## What this is
- A portfolio presented as a literal book ("The Grimoire"): a closed blue book that opens and turns its pages as the visitor scrolls, swipes or presses keys. There is no other view, no header and no terminal; everything lives on the book's pages.
- Dependency-free static site: no `package.json`, build step, test runner, linter, or CI. Only Google Fonts are loaded from outside.

## Files
- `index.html` is the only entrypoint. It loads classic `defer` scripts in this order, all attaching to one global `window.Portfolio`:
  `js/core/util.js` → `js/core/markdown.js` → `js/core/data.js` → `js/effects/embers.js` → `js/book/art.js` → `js/book/content.js` → `js/book/paginate.js` → `js/book/motion.js` → `js/book/book.js` → `js/main.js`.
  A file may only use what earlier files define.
- `js/book/art.js`: all SVG art (original raven crest, flourishes, head/tailpieces, drop caps, skill sigils, project emblems, margin doodles, candles, wax seal, wand, ravens, constellation) and the shared SVG defs. Strokes meant to draw themselves use `pathLength="1"` inside a `.draw` group. `content.js`: turns data into covers, title/contents/colophon pages and chapter blocks. `paginate.js`: flows blocks onto pages by measuring them. `motion.js`: wand spell, sparks, seals, raven post, ink reveal, backdrop, candlelight. `book.js`: leaves, the page-turning controller (eased turns, bending paper, wheel/touch/keys/corners/clasp), routing, riffles and queued project transitions.
- Styles: `css/base.css` (fonts, reset, background, embers, reduced motion), `css/book.css` (everything about the book).
- Cache busting is manual: bump the `?v=` query on changed CSS/JS links in `index.html`.
- `TODO.md` lists only open work (done work lives in git history). `suggestions.md` is an old loose idea list. Neither is configuration.

## Content (data/)
- **All portfolio text lives in `data/`. Never hard-code profile text, skills or projects in HTML/JS.** Code reads it only through `Portfolio.data`.
- `data/profile.json`: name, role, tagline, headline, location, summary, currentFocus, interests, contact (full `https://` URLs), skills `[{category, items}]`, languages `[{name, level}]`, notes `[{title, items}]`, experience/education `[{title, organization, period}]`.
- `data/projects/index.json` lists project folders in order. Each folder has `project.json` (`id`, `name`, `description`, optional `liveUrl`, `repoUrl`, `emblem`) and `README.md`. `emblem` is one of `staff`, `d20`, `purse`, `orb`, `tablet`, `lantern`, `scroll` (default). Optional `context` (e.g. "Graduation project · UNCPBA") shows under the quest title; use it instead of repeating a project as a Journey entry. Each project is a chapter of the book (its pages follow the Quest Log): an intro built from `project.json`, then the README laid out across pages (headings stay with what follows, list items flow one by one). A README's `## Technologies` section (inline-code items) becomes the "Spell components" chips on the intro. All READMEs are loaded at start-up, before pagination. Update all three together when adding/renaming a project. Keep `id`s lowercase.
- The `<meta>` description/OG tags in `index.html` are the one intentional static copy of profile text (crawlers don't run JS).

## How the book works
- Content is paginated at runtime for the current screen, so page count and page numbers change with the viewport. Add content as chapter *blocks* in `content.js`; a block never splits across pages. A block taller than a page scrolls inside its page.
- Desktop shows two-page spreads with cover boards and endpapers; narrow screens (spread page width < 330px) show one page at a time with simpler motion.
- The document never scrolls (`html, body { overflow: hidden }`). `book.js` owns the reading position (`spread`) and animates every turn itself: each leaf has its own angle, paper bends (a hinged copy of the outer half, `.flap`, lags behind), boards are slower and rigid, multi-page jumps are a staggered riffle of real pages.
- Input is intent-based: one wheel/trackpad gesture = one page (momentum ignored; at most one more page queued during a turn); keys (arrows, PageUp/Down, Space, Home/End), page corners (mouse only), contents links and the clasp request turns; on touch the page follows the finger and completes or falls back on release. Wheel over a scrollable page (long README) scrolls it instead.
- A turning paper page is split into hinged strips (`.flap`, nested copies of the page; 4 on desktop, 3 on phones, 2 in fast jumps) whose joints bend progressively, with per-strip shading, so it curls without a crease.
- "View project" breaks the seal, casts the wand spell and turns to the quest chapter (pushes a history entry so Back returns); Esc (or Back) turns back to the quest's card. Quest chapter ids are `project/<id>`, which is also their URL hash.
- URLs: `/` closed book, `#about`, `#skills`, `#notes`, `#projects`, `#journey`, `#contact` and `#project/<id>` open at that chapter or quest (kept in sync while reading; Back/Forward turn the book).
- Pages ink in the first time they open (`awaits-ink` → `is-inking`); open, next/previous and close of a project are queued so input during an animation can't leave the book half-open.
- Respect `prefers-reduced-motion`: pages switch without rotating; no wand, riffle, ink, dust or raven flight; looping animations show their final state.
- `assets/og-cover.jpg` is a screenshot of the closed book (1200×630) for link previews; regenerate it if the cover changes.

## Markdown
- READMEs are rendered by `js/core/markdown.js`: `#`–`######` headings, paragraphs, `-`/`*`/`+` bullets, numbered lists, `---`, `**bold**`, `*italic*`, `` `code` ``, `[links](url)`, `![images](url)`, bare `http(s)` URLs. Everything else is escaped plain text. Relative URLs resolve against the project folder; `javascript:`/`data:` URLs are dropped.

## Local Verification
- Serve over HTTP (data is loaded with `fetch()`): `python -m http.server 8000`, open `http://localhost:8000/`.
- No automated checks. Verify in the browser console and exercise: open the book by scrolling and with the clasp, a single wheel notch and a trackpad flick (one page each), a touch drag at phone size, contents links, arrow keys, a project (View project, reading through its pages, previous/next quest, Esc, browser Back, a `#project/<id>` link), a `#chapter` deep link, the back cover (End key).
- Check a desktop width and a phone width (~390px), and resizing between them.

## Deploy
- `deploy.bat` copies `index.html`, `assets/`, `css/`, `js/` and `data/`. Add any new top-level file or folder to its `scp` line.
- The deploy fails if the word "todo" appears anywhere under `js/`.
