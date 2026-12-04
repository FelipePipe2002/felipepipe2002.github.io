# Portfolio — TODO

The site is "The Grimoire": a blue book that opens and turns its pages; projects are quest chapters inside it.
`rebuild-grimoire` holds the finished HTML book; the WebGL work happens on `webgl-library` (branched from it). `main` (the live site) is untouched until we merge.
Completed work is in the git history; this file only lists what's still open.

---

## Where we're going

The book moves into a **WebGL scene** (three.js, free CC0 textures): a student reading at a desk in a library that feels like Hogwarts, without copying it (our own crest and art, no official names or logos).

- The book stays upright and straight-on on a reading stand (easy to read). The open spread stays **real HTML** on top of the 3D pages (crisp text, links, keyboard, screen readers, URLs). While pages turn, WebGL draws them as curled sheets.
- Real materials lit by a flickering desk candle: worn leather, brass with rust and patina, gilded edges, aged paper. Surface-relief maps make the light catch the wear.
- The background is flat or parallax layers (not a full 3D room), drawn once per frame. The target is **144 Hz on desktop**; phones get a lighter version.
- `book.js` keeps the reading logic (spread, stacked turns, scroll, keys, drag, routing, thumb index). Only the drawing moves to WebGL.

## Done so far (see git history)

W0 prototype, W1 foundation and W2 the book in WebGL: the HTML book is the reading layer and the controller; the scene draws the room and the 3D book from its leaves (worn leather covers, brass corners and clasp, gilded page-edge blocks with cut corners and the deeper thumb tabs in sockets, ribbon, curled turns with shading and shadows, aged paper, rough fore-edges). `index.html` runs it in full quality; lite (phones, reduced motion, no acceleration) is the HTML book. Turn starts no longer have long frames.

## W3 — The desk

Done: an old worn tabletop (Poly Haven, CC0) marked by ink and wax, a stitched green leather blotter with leather corners, a chamberstick candle (an uneven burned-down pillar with a molten pool, wax runs, a curled wick, a layered flame; the scene's flickering main light), a round glass inkwell with a brass collar and a curved quill, a stack of old books (boards, rounded spine with gold bands, page blocks), a parchment scroll with a ribbon and a stamped wax seal, a numbered d20 in red resin, an hourglass whose sand shows the reading progress, and soft contact shadows cast away from the candle. Everything stays on screen at any window size.

- [ ] The quill twitches when a page inks in.

## Easter eggs

Built (click on the desk):

- [x] **d20:** the wand casts "Depulso" and throws it at the book; it bounces off the book and the desk, rolls to a stop on a face, and its number is spoken over it ("Natural 20!" with gold sparks, "Natural 1").
- [x] **Quill:** "Wingardium Leviosa": the quill rises out of the inkwell, floats turning slowly, and drifts back in.
- [x] **Candle:** snuffs out (the flame and its light fade, a wisp of smoke rises); click again to light it.
- [x] **Hourglass:** turns over about its middle; the sand then runs back down, steadily, to the reading level (a little more sand falls with every page turned).

Ideas, not built yet:

- [ ] **Scroll:** unrolls across the desk with a short hidden message (a joke, or "Mischief managed"-style closing line in our own words), then rolls back up.
- [ ] **Inkwell:** dipping the quill writes the visitor's initials or a tiny doodle on the blotter, fading after a while.
- [ ] **Books in the stack:** clicking the spine pulls the book out a little and shows its title (fake tomes: "Advanced Pointer Arithmetic", "Hogwash and Heap Corruption"...).
- [ ] **Typed spells:** typing "lumos" brightens the candle and the room, "nox" dims it, "accio" makes the d20 hop toward the book.
- [ ] **Konami code:** the book's gold leaf shimmers, or a phoenix feather drifts down.
- [ ] **The window:** an owl lands on the sill now and then; clicking it makes it hoot and fly off (W4).
- [ ] **Raven:** after "Send a raven", the raven sometimes comes back later with a tiny reply scroll.
- [ ] **Ten d20 rolls:** a hidden achievement line appears in the colophon ("Thou hast rolled ten times").
- [ ] **Long idle:** after a few minutes untouched, the candle burns a little lower and the walkers multiply.

## W4 — The library

- [ ] Tall shelves of book spines fading into darkness (blurred, varied colours).
- [ ] Tall arched window: night sky, stars, moon; a cool moonbeam with dust floating in it.
- [ ] Floating candles high up, flickering.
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