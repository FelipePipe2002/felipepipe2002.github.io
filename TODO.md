# Portfolio — TODO

The site is "The Grimoire": a blue book that opens and turns its pages; projects are quest chapters inside it.
`rebuild-grimoire` holds the finished HTML book; the WebGL work happens on `webgl-library` (branched from it). `main` (the live site) is untouched until we merge.
Completed work is in the git history; this file only lists what's still open.

---

## Where we're going

The book moves into a **WebGL scene** (three.js, free CC0 textures): a student reading at a desk in a library that feels like Hogwarts, without copying it (our own crest and art, no official names or logos).

- The book stays upright and straight-on on a reading stand (easy to read). The open spread stays **real HTML** on top of the 3D pages (crisp text, links, keyboard, screen readers, URLs). While pages turn, WebGL draws them as curled sheets.
- Real materials lit by a flickering desk candle: worn leather, brass with rust and patina, gilded edges, aged paper. Surface-relief maps make the light catch the wear.
- The background is a shallow room behind the desk (not a full 3D room), with no parallax, drawn once per frame. The target is **144 Hz on desktop**; phones get a lighter version.
- `book.js` keeps the reading logic (spread, stacked turns, scroll, keys, drag, routing, thumb index). Only the drawing moves to WebGL.

## Done so far (see git history)

W0 prototype, W1 foundation and W2 the book in WebGL: the HTML book is the reading layer and the controller; the scene draws the room and the 3D book from its leaves (worn leather covers, brass corners and clasp, gilded page-edge blocks with cut corners and the deeper thumb tabs in sockets, ribbon, curled turns with shading and shadows, aged paper, rough fore-edges). `index.html` runs it in full quality; lite (phones, reduced motion, no acceleration) is the HTML book. Turn starts no longer have long frames.

W3 the desk, and W5 the raven ("Send a raven" flies in and out through the library window). W3: an old worn tabletop (Poly Haven, CC0) with ink and wax marks, a stitched leather blotter, a burned-down candle in a brass chamberstick (the scene's flickering main light), a glass inkwell and quill, old books, a sealed scroll, a numbered d20, an hourglass that follows the reading progress, soft contact shadows; and the first easter eggs (click the d20, the quill, the candle, the hourglass).

## Easter eggs

Ideas, not built yet (built so far, in git history: the d20 thrown by "Depulso", the levitating quill, the candle, the hourglass):

- [ ] **Quill:** twitches when a page inks in.
- [ ] **Books in the stack:** clicking the spine pulls the book out a little and shows its title (fake tomes: "Advanced Pointer Arithmetic", "Hogwash and Heap Corruption"...).
- [ ] **Typed spells:** typing "lumos" brightens the candle and the room, "nox" dims it, "accio" makes the d20 hop toward the book.
- [ ] **Konami code:** the book's gold leaf shimmers, or a phoenix feather drifts down.
- [ ] **The window:** an owl lands on the sill now and then; clicking it makes it hoot and fly off (W4).
- [ ] **Raven:** after "Send a raven", the raven sometimes comes back later with a tiny reply scroll.
- [ ] **Ten d20 rolls:** a hidden achievement line appears in the colophon ("Thou hast rolled ten times").
- [ ] **Long idle:** after a few minutes untouched, the candle burns a little lower and the walkers multiply.

## W4 — The library
Done: stone bays with pilasters and an oak wainscot, a carved bookcase of old books, a pointed leaded-glass window, a sky and room light that follow the visitor's local time (night, dawn, day, dusk), floating candles, no parallax.
- [ ] Rare, subtle life: an owl on the window ledge that blinks or turns its head, a page stirring somewhere, a distant ghost drifting past the shelves.

## W6 — Phones and fallbacks

The switch exists (`util.renderQuality()`): full (desktop with graphics acceleration) gets the WebGL scene; lite (phones, or no acceleration, with a note on how to turn it on) gets the HTML book with rigid page turns.

- [ ] Check lite on a real mid-range phone (turn speed, the backdrop), and on a desktop with acceleration off.

## W7 — Accessibility and performance

- [ ] Screen readers: announce turns ("Page 7, Quest Log") and check the reading order.
- [ ] Keyboard and focus with the new rendering.
- [ ] 144 Hz check on desktop (several pages turning, riffles), Lighthouse (performance and accessibility).

## Content

- [ ] **CV download:** add the PDF and a "Download CV" link on the Send a Raven page.
- [ ] **Search engines and no-JS visitors** only see "This book needs JavaScript". Add a hidden plain-text summary or pre-rendered content, still generated from `data/` (e.g. a small script run before deploy).

## Final checks

- [ ] Final responsive and keyboard pass.
- [ ] Print stylesheet: printing gives a clean one- or two-page CV instead of the book.
- [ ] Deploy and verify the live site.