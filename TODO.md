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

## On hold
- [ ] **The raven crest:** don't change the crest drawing until Felipe decides. (The Send a Raven flight is planned in W5.)

## Done so far (see git history)
W0 prototype, W1 foundation and W2 the book in WebGL: the HTML book is the reading layer and the controller; the scene draws the room and the 3D book from its leaves (worn leather covers, brass corners and clasp, gilded page-edge blocks with cut corners and the deeper thumb tabs in sockets, ribbon, curled turns with shading and shadows, aged paper, rough fore-edges). `index.html` runs it in full quality; lite (phones, reduced motion, no acceleration) is the HTML book. Turn starts no longer have long frames.

## Left over from W2
- [ ] Background page captures cost ~20–30 ms of main thread each (idle time only, never mid-turn); fine at 60 Hz, may drop a frame of the candle at 144 Hz. Ideas: fewer, smaller captures; capture only pages likely to be reached.
- [ ] `js/gl/` modules have no `?v=` cache busting (only `boot.js` does): make sure the server revalidates them, or version their imports, before deploying.
- [ ] In Felipe's Brave a turning page once showed a fallback font (its capture was drawn before the inlined web fonts applied). Captures now check with a hidden probe and wait (`[snapshot] fonts … ` in the console): confirm in Brave; if it says "never applied", Brave blocks fonts inside SVG images and captures need another way.
- [ ] A page's first frame of motion softens its text slightly (the curled sheet resamples the capture); fine, but could start the takeover a degree later.

## W3 — The desk
- [ ] Dark scratched wood and a worn leather blotter.
- [ ] Desk candle in a brass holder: the scene's main light, flickering (replaces the pointer candlelight).
- [ ] Inkwell and quill (the quill twitches when a page inks in).
- [ ] A small stack of old books, a rolled scroll with a wax seal.
- [ ] Hourglass that shows how far through the book you are (reading position).
- [ ] D&D dice; clicking the d20 rolls it (easter egg).

## W4 — The library
- [ ] Tall shelves of book spines fading into darkness (blurred, varied colours).
- [ ] Tall arched window: night sky, stars, moon; a cool moonbeam with dust floating in it.
- [ ] Floating candles high up, flickering.
- [ ] Rare, subtle life: an owl on the window ledge that blinks or turns its head, a page stirring somewhere, a distant ghost drifting past the shelves.

## W5 — The raven
- [ ] "Send a raven": the raven takes the letter and flies out through the library window. (The crest stays as it is until decided.)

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
