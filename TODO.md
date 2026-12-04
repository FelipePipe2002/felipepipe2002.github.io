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

W4 the library: stone bays with pilasters and an oak wainscot, a carved bookcase of old books, a pointed leaded-glass window, a sky and room light that follow the visitor's local time (night, dawn, day, dusk), floating candles, no parallax, a carved oak book rest; and rare, subtle life (an owl that lands on the window ledge now and then, blinks and turns its head, and hoots and flies off when clicked; a loose note on the desk's book stack stirring in a draft; a faint ghost drifting past the shelves once in a long while). W6 phones and fallbacks: lite checked on an emulated mid-range phone (4× slower CPU: turns, quick turns, a riffle and a swipe hold 60 fps) and with graphics acceleration off (lite with the note on how to turn it on).

W7 accessibility and content: turns are announced to screen readers ("Pages 6–7, Quest Log"); only the pages on show can be focused or read (pages under a closed cover or under the open spread are inert); each chapter is one stop in the thumb index (holes that show a tab; empty notches are click-only), with a clearer focus glow; a plain CV generated from `data/` (`tools/build-static.js`, run by `deploy.bat`) for search engines and no-JS visitors, also used as the print stylesheet (a clean two-page CV); responsive and keyboard pass at 390, 768, 1024, 1366 and 1920 px.

W3 the desk, and W5 the raven ("Send a raven" flies in and out through the library window). W3: an old worn tabletop (Poly Haven, CC0) with ink and wax marks, a stitched leather blotter, a burned-down candle in a brass chamberstick (the scene's flickering main light), a glass inkwell and quill, old books, a sealed scroll, a numbered d20, an hourglass that follows the reading progress, soft contact shadows; and the first easter eggs (click the d20, the quill, the candle, the hourglass).

## Easter eggs

Ideas, not built yet (built so far, in git history: the d20 thrown by "Depulso", the levitating quill, the candle, the hourglass, the owl on the window ledge):

- [ ] **Quill:** twitches when a page inks in.
- [ ] **Books in the stack:** clicking the spine pulls the book out a little and shows its title (fake tomes: "Advanced Pointer Arithmetic", "Hogwash and Heap Corruption"...).
- [ ] **Typed spells:** typing "lumos" brightens the candle and the room, "nox" dims it, "accio" makes the d20 hop toward the book.
- [ ] **Konami code:** the book's gold leaf shimmers, or a phoenix feather drifts down.
- [ ] **Raven:** after "Send a raven", the raven sometimes comes back later with a tiny reply scroll.
- [ ] **Ten d20 rolls:** a hidden achievement line appears in the colophon ("Thou hast rolled ten times").
- [ ] **Long idle:** after a few minutes untouched, the candle burns a little lower and the walkers multiply.

## Optimization

Turns, stacked turns, riffles and long jumps now hold the 144 Hz budget in the WebGL scene (GPU about 2–3.3 ms a frame at p95, no frame over 20 ms), once the small page images have been taken in idle time after start-up. The scene shows about 1.5 s after navigation (warm cache). Lighthouse: accessibility, best practices and SEO 100. Its performance score (about 45–60 on desktop) doesn't see the WebGL canvas: its "largest paint" is the HTML cover painted under the loading screen.

- [ ] A long jump in the first few seconds after loading, before the small page images exist, still captures pages on the spot (~25 ms of main-thread work each).
- [ ] Start-up blocking time behind the loading screen (Lighthouse TBT 1.3–1.9 s desktop): the first page captures (`snapshot.js`, mostly the browser painting each page's SVG image), building and paginating the book (`book.js`) and the 3D book (`book3d.js`).

## Final checks

- [ ] Deploy and verify the live site.
