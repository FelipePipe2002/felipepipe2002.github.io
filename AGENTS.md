# AGENTS.md

## What this is
- A portfolio presented as a literal book ("The Grimoire"): a closed blue book that opens and turns its pages as the visitor scrolls, swipes or presses keys. There is no other view, no header and no terminal; everything lives on the book's pages.
- Dependency-free static site: no `package.json`, build step, test runner, linter, or CI. Only Google Fonts are loaded from outside.

## Files
- `index.html` is the only entrypoint. It loads classic `defer` scripts in this order, all attaching to one global `window.Portfolio`:
  `js/core/util.js` → `js/core/markdown.js` → `js/core/data.js` → `js/effects/embers.js` → `js/book/art.js` → `js/book/content.js` → `js/book/paginate.js` → `js/book/motion.js` → `js/book/book.js` → `js/main.js`.
  A file may only use what earlier files define.
- `js/book/art.js`: all SVG art (original raven crest, flourishes, head/tailpieces, drop caps, skill sigils, project emblems, margin doodles, candles, wax seal, wand, ravens, constellation) and the shared SVG defs. Strokes meant to draw themselves use `pathLength="1"` inside a `.draw` group. `content.js`: turns data into covers, title/contents/colophon pages and chapter blocks. `paginate.js`: flows blocks onto pages by measuring them. `motion.js`: wand spell, sparks, seals, raven post, ink reveal, backdrop, candlelight. `book.js`: leaves, the page-turning controller (eased turns, bending paper, wheel/touch/keys/corners/clasp), routing, quest navigation, the thumb index, keyboard focus and the one-time hints.
- Styles: `css/base.css` (fonts, reset, background, embers, reduced motion), `css/book.css` (everything about the book).
- Cache busting is manual: bump the `?v=` query on changed CSS/JS links in `index.html`.
- `TODO.md` lists only open work (done work lives in git history). `suggestions.md` is an old loose idea list. Neither is configuration.

## Content (data/)
- **All portfolio text lives in `data/`. Never hard-code profile text, skills or projects in HTML/JS.** Code reads it only through `Portfolio.data`.
- `data/profile.json`: name, role, tagline, headline, location, summary, currentFocus, interests, contact (full `https://` URLs), skills `[{category, items}]`, languages `[{name, level}]`, notes `[{title, items}]`, experience/education `[{title, organization, period}]`.
- `data/projects/index.json` lists project folders in order. Each folder has `project.json` (`id`, `name`, `description`, optional `liveUrl`, `repoUrl`, `emblem`) and `README.md`. `emblem` is one of `staff`, `d20`, `purse`, `orb`, `tablet`, `lantern`, `scroll` (default). Optional `context` (e.g. "Graduation project · UNCPBA") shows under the quest title; use it instead of repeating a project as a Journey entry. Each project is a chapter of the book (its pages follow the Quest Log): an intro built from `project.json`, then the README laid out across pages (headings stay with what follows, list items flow one by one). A README's `## Technologies` section (inline-code items) becomes the "Spell components" chips on the intro. All READMEs are loaded at start-up, before pagination. Update all three together when adding/renaming a project. Keep `id`s lowercase.
- The `<meta>` description/OG tags in `index.html` are the one intentional static copy of profile text (crawlers don't run JS).

## How the book works
- Content is paginated at runtime for the current screen, so page count and page numbers change with the viewport. Add content as chapter *blocks* in `content.js`; a block never splits across pages. A block taller than a page scrolls inside its page (a fallback; none do today). A chapter never ends with a lonely block if the previous page can spare one (`balanceEnding` in `paginate.js`).
- Desktop shows two-page spreads with cover boards and endpapers; narrow screens (spread page width < 330px) show one page at a time with simpler motion.
- The document never scrolls (`html, body { overflow: hidden }`). `book.js` owns the reading position (`spread`) and animates every turn itself: each leaf has its own angle, paper bends (see below), boards are slower and rigid, multi-page jumps are a staggered riffle of the real pages in between.
- Per-frame style work is kept small: values that change every frame are set only on the element that reads them (never on the book or stage), shading lives on empty `.shade` overlays, and `setStyle`/`setVar` in `book.js` skip writes that don't change anything. Keep it that way when adding effects.
- Turns stack: each arrow press (or page-corner click) is one page; pressing again during a turn starts the next page right away in the same direction (`addTurningLeaf`), otherwise it waits (`pending`).
- Scrolling turns pages by amount: every `WHEEL_PAGE` (100 px, one mouse-wheel notch) is one page; less than that lifts the next page a little as a hint and lets it fall back after `WHEEL_IDLE_MS`; one gesture (incl. trackpad momentum) turns at most `WHEEL_MAX_PAGES` (3). Wheel over a scrollable page scrolls it instead. On touch the page follows the finger and completes or falls back on release.
- Thumb index: each main chapter has a coloured half-moon tab with its numeral on one sheet: the right-hand page of the spread where the chapter opens (even when its title is on the left page), on both sides of that sheet. Every other sheet has a real hole at that height (`holeClip` clips the paper and its shading with a computed `clip-path`, so holes turn and bend with the page), so the tab is seen through the pages: on the right while the chapter is ahead, on the left once it's behind. Tabs deeper than the sheets on show are drawn on the page-edge blocks (`.stack`, `updateStackTabs`), which sit between the boards and the paper. Each chapter keeps its own height (`--i`, size `--notch` set by `book.js`). Phones show painted hollows instead (ahead on the right edge, behind on the left). Hovering names the chapter.
- Every control that jumps somewhere (contents links, thumb-index tabs and holes, View project, the clasp, the colophon links) goes through `castTo`: the wand touches it and says "Aperio", then the book turns. Page corners, arrows, wheel and swipes turn pages directly.
- The side of a leaf facing away is hidden (`.is-turned`), so it can't be clicked or focused through the page in front.
- A turning paper page is split into hinged strips (`.flap`, nested copies of the page; 4 on desktop, 3 on phones, 2 in fast jumps) whose joints bend progressively, with per-strip shading, so it curls without a crease.
- "View project" breaks the seal, casts the wand spell (via `castTo`) and turns to the quest chapter (pushes a history entry so the browser's Back returns to the Quest Log). There is no Esc shortcut and no previous/next quest links: quests are simply read through, and the thumb index jumps between chapters. Quest chapter ids are `project/<id>`, which is also their URL hash.
- URLs: `/` closed book, `#about`, `#skills`, `#notes`, `#projects`, `#journey`, `#contact` and `#project/<id>` open at that chapter or quest (kept in sync while reading; Back/Forward turn the book).
- Pages ink in the first time they open (`awaits-ink` → `is-inking`); pages flying past in a jump appear as they are.
- Keyboard: after a keyboard turn, focus moves to the new page (`focusSpread`); the first Tab press, and the first small scroll that falls back, each show a one-time hint (remembered in `localStorage`).
- The URL keeps its chapter while that chapter is still on the open spread; links that name a target (contents, thumb index, View project) set it explicitly.
- Respect `prefers-reduced-motion`: pages switch without rotating; no wand, ink, dust or raven flight; looping animations show their final state.
- `assets/og-cover.jpg` is a screenshot of the closed book (1200×630) for link previews; regenerate it if the cover changes.

## Markdown
- READMEs are rendered by `js/core/markdown.js`: `#`–`######` headings, paragraphs, `-`/`*`/`+` bullets, numbered lists, `---`, `**bold**`, `*italic*`, `` `code` ``, `[links](url)`, `![images](url)`, bare `http(s)` URLs. Everything else is escaped plain text. Relative URLs resolve against the project folder; `javascript:`/`data:` URLs are dropped.

## Local Verification
- Serve over HTTP (data is loaded with `fetch()`): `python -m http.server 8000`, open `http://localhost:8000/`.
- No automated checks. Verify in the browser console and exercise: open the book by scrolling and with the clasp, a single wheel notch (one page) and a small scroll (lifts and falls back), several quick arrow presses (stacked turns), the thumb-index tabs and holes (also mid-turn), a touch drag at phone size, contents links, a project (View project, reading through its pages, browser Back, a `#project/<id>` link), a `#chapter` deep link, the back cover (End key).
- Check a desktop width and a phone width (~390px), and resizing between them.

## Deploy
- `deploy.bat` copies `index.html`, `assets/`, `css/`, `js/` and `data/`. Add any new top-level file or folder to its `scp` line.
- The deploy fails if the word "todo" appears anywhere under `js/`.
