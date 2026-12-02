# Portfolio — TODO

The site is "The Grimoire": a blue book that opens and turns its pages; projects are quest chapters inside it.
Work happens on the `rebuild-grimoire` branch; `main` (the live site) is untouched until we merge.
Completed work is in the git history; this file only lists what's still open.

---

## On hold
- [ ] **The raven:** don't change the raven (the crest drawing and the Send a Raven flight) until Felipe says what to do with it. A professional crest illustration is an option once decided.

## Polish (Phase 3)
- [ ] **Performance:** scroll progress (`--p`) and mouse position (`--mx`, `--my`) are set on the whole book view, and `--open`/`--glow` on the whole stage, every frame, so the browser rechecks the styles of the entire book on every turn and mouse move. Set them only on the elements that use them (backdrop, clasp, dust, opening light), then profile a turn on a mid-range phone.
- [ ] **Low-end phones:** many small looping animations (candles, stars, footprints, embers). Pause the backdrop while a page turns if phones struggle.
- [ ] **Unbalanced last pages:** a chapter can end with one lonely block on a page (e.g. the last quest card or the last Journey entry). Widow control in the paginator: pull a lonely last block back, or rebalance the chapter's last two pages.
- [ ] **Keyboard focus after turning:** after turning with the arrow keys, focus stays on an element of the previous (now hidden) page. Move focus to the new page's heading when turning by keyboard.
- [ ] **Keyboard discoverability:** page corners are mouse-only; show a one-time "← → turn pages" hint the first time someone uses the keyboard.
- [ ] **Screen readers:** only the open spread is reachable and nothing announces a turn. Add a polite announcement ("Page 7, Quest Log") and check the reading order with a screen reader.
- [ ] **Phones:** the single-page turn swings the page away with no back side. Consider a lighter paper peel that still feels like turning.
- [ ] **Reading position:** with no scrollbar, a small page marker could show how far through the book you are.
- [ ] **Cleanup:** remove styles left over from the old project spread, riffle copies and ribbon (`.project-layer`, `.project-spread`, `.readme`, `.riffle-snapshot`, `.leaf--decoy`, `.ribbon`, scroll cue); they are unused now.

## Content
- [ ] **CV download:** add the PDF and a "Download CV" link on the Send a Raven page.
- [ ] **Search engines and no-JS visitors** only see "This book needs JavaScript". Add a hidden plain-text summary or pre-rendered content, still generated from `data/` (e.g. a small script run before deploy).

## Final checks
- [ ] Final responsive and keyboard pass.
- [ ] Lighthouse check (performance and accessibility).
- [ ] Print stylesheet: printing gives a clean one- or two-page CV instead of the book.
- [ ] Deploy and verify the live site.
