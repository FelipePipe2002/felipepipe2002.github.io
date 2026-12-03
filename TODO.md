# Portfolio — TODO

The site is "The Grimoire": a blue book that opens and turns its pages; projects are quest chapters inside it.
Work happens on the `rebuild-grimoire` branch; `main` (the live site) is untouched until we merge.
Completed work is in the git history; this file only lists what's still open.

---

## On hold
- [ ] **The raven:** don't change the raven (the crest drawing and the Send a Raven flight) until Felipe says what to do with it. A professional crest illustration is an option once decided.

## Polish (Phase 3)
- [ ] **Low-end phones and big screens:** turns no longer repaint anything per frame, and the idle book paints nothing; check on a real mid-range phone and on a 4K/high-DPI desktop. If a phone still struggles, pause the backdrop (candles, stars, footprints, embers) while a page turns.
- [ ] **Screen readers:** only the open spread is reachable and nothing announces a turn. Add a polite announcement ("Page 7, Quest Log") and check the reading order with a screen reader.
- [ ] **Phones:** the single-page turn swings the page away with no back side. Consider a lighter paper peel that still feels like turning.
- [ ] **Reading position:** with no scrollbar, a small page marker could show how far through the book you are.

## Content
- [ ] **CV download:** add the PDF and a "Download CV" link on the Send a Raven page.
- [ ] **Search engines and no-JS visitors** only see "This book needs JavaScript". Add a hidden plain-text summary or pre-rendered content, still generated from `data/` (e.g. a small script run before deploy).

## Final checks
- [ ] Final responsive and keyboard pass.
- [ ] Lighthouse check (performance and accessibility).
- [ ] Print stylesheet: printing gives a clean one- or two-page CV instead of the book.
- [ ] Deploy and verify the live site.
