// The book: a closed cover that opens and turns its pages.
//
// Model: the book is a stack of "leaves". Each leaf turns around the spine (its left edge).
//   Spread mode (desktop): leaf = front face (a right page) + back face (the next left page).
//     [cover board | endpaper] [title | contents] [pages…] [endpaper | back cover board]
//   Single mode (phones): one page per leaf, front face only.
// `spread` is the whole spread being read (0 = closed, 1 = first spread, …): leaves
// 0…spread-1 are turned. Turning is animated here (not by the browser's scrolling): every
// leaf has its own angle, paper bends while it turns, and covers turn slower than paper.
// Scroll, keys, swipes, page corners and links all ask for a turn; one gesture = one page.
// Projects are chapters of the book too: each quest's pages follow the Quest Log.
(function () {
    'use strict';

    const { util, data, markdown, content, art, paginate, motion, walkers } = window.Portfolio;
    const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    const QUICK_EGGS = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
        && new URLSearchParams(location.search).get('eggs') === 'fast';
    const IDLE_MS = QUICK_EGGS ? 10000 : 180000;
    const ROLLS_KEY = 'grimoire-d20-rolls';
    const { escapeHtml: esc } = util;

    const BOARD_OVERHANG = 10;
    const FONT_FACES = [
        '400 17px "EB Garamond"', 'italic 400 17px "EB Garamond"', '600 17px "EB Garamond"',
        '400 16px Cinzel', '700 16px Cinzel', '700 30px "Cinzel Decorative"', '900 30px "Cinzel Decorative"',
        '64px "Photograph Signature"'
    ];

    // Turning feel.
    // (Soft quality, a browser drawing without the graphics card: quicker turns, so fewer
    // frames are painted by the CPU.)
    const SOFT = util.renderQuality().soft;
    const PAGE_TURN_MS = SOFT ? 520 : 950;   // one paper page
    const BOARD_TURN_MS = SOFT ? 640 : 1150; // covers are heavier
    const JUMP_TURN_MS = SOFT ? 520 : 720;   // each page of a multi-page jump
    const UNLOCK_MS = 360;      // the clasp unlocking before the cover opens (keys, a wheel notch)
    const LIFT = 16;            // px the page rises toward the reader mid-turn
    // A turning page is made of hinged strips; each joint bends a share of the total curve,
    // more toward the free edge, so the paper curls smoothly instead of creasing.
    const BEND = { spread: 50, single: 34, jump: 30 };       // total curve, degrees
    // Lite quality (phones, browsers drawing without the graphics card): pages turn as single
    // rigid sheets (one strip = no copies of the page) and jumps riffle fewer pages.
    const LITE = util.renderQuality().lite;
    const glActive = () => document.documentElement.classList.contains('gl-active'); // (the WebGL scene draws the turns)
    const STRIPS = LITE ? { spread: 1, single: 1, jump: 1 } : { spread: 4, single: 3, jump: 2 };
    const JOINT_WEIGHTS = { 2: [1], 3: [0.4, 0.6], 4: [0.22, 0.33, 0.45] };

    // Scrolling: down turns forward, up turns back. A page takes WHEEL_PAGE px of scroll (three
    // mouse-wheel notches, or a firm trackpad swipe); less lifts it as a preview and lets it
    // fall back. One push turns one page: once it has turned, the rest of that push (and a
    // trackpad's momentum) is ignored until the scrolling pauses or pushes again.
    const WHEEL_PAGE = 300;         // three notches: the first two lift the page, the third turns it
    const WHEEL_IDLE_MS = 220;      // a push ends after this long without wheel events
    const WHEEL_HOLD_MS = 750;      // ...and scroll short of a page is kept this long (notch by notch)
    const WHEEL_AHEAD = 1;          // scrolling never gets more than this many pages ahead of the book
    const WHEEL_HINT_LIFT = 0.3;    // how far (of a full turn) the page has lifted just before turning
    const FALL_MS = 520;            // a lifted page falling back

    const RIFFLE_MAX = LITE ? 4 : 8;   // a jump turns at most this many real leaves...
    const RIFFLE_HEAD = LITE ? 1 : 3;  // ...this many from where it starts, the rest from where it lands
    const STACK_MAX = 8; // px of page edges visible beside the open book
    // A small doodle in the margin of each chapter's first page.
    const DOODLES = { about: 'quill', skills: 'potion', notes: 'candle', journey: 'compass', contact: 'stars' };

    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

    // Style writes that change nothing still make the browser recheck styles, so every
    // per-frame write goes through these and is skipped when the value is the same.
    function setStyle(element, property, value) {
        const cache = element._styles || (element._styles = {});
        if (cache[property] === value) return;
        cache[property] = value;
        element.style[property] = value;
    }

    function setVar(element, name, value) {
        const cache = element._styles || (element._styles = {});
        if (cache[name] === value) return;
        cache[name] = value;
        element.style.setProperty(name, value);
    }
    const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
    // A lifted page falling back flat: it drops (faster as it goes), lands, rises a hair and settles.
    const fallBack = t => (t < 0.68 ? (t / 0.68) ** 2 : 1 - 0.08 * Math.sin(Math.PI * (t - 0.68) / 0.32));

    class Book {
        constructor(root, { profile }) {
            this.root = root;
            this.profile = profile;
            this.projects = { state: 'loading', list: [] };
            this.spread = 0;
            this.angles = [];
            this.flights = new Map(); // leaf index -> animation state
            this.flightTarget = null; // spread being turned to
            this.rifflePrep = null;   // a cold WebGL jump waiting for its page images
            this.riffling = false;
            this.skipped = new Set(); // leaves a jump moves over at once (hidden until it lands)
            this.pending = null;      // one queued target while a turn is running
            this.frame = null;
            this.drag = null;
            this.wheel = { direction: 0, amount: 0, pages: 0, hint: null, timer: null, holdTimer: null, spent: false, last: 0 };
            this.inkGate = null; // (set by the WebGL scene: whether it drew a page blank)
            this.flightDirection = null; // direction of a running (non-interactive) turn
            this.readmes = {};
            this.casting = false;      // a wand spell is playing
            this.spellKeys = '';
            this.konami = 0;
            this.lastEggKey = 0;
            this.lastActivity = 0;
            this.idle = false;
            this.lightSpell = '';
            this.rolls = 0;
            try { this.rolls = clamp(Number(localStorage.getItem(ROLLS_KEY)) || 0, 0, 10); } catch { /* session only */ }
        }

        async start() {
            art.install();
            this.root.innerHTML = `
                <div class="book-stage">
                    <div class="book" role="region" aria-roledescription="book" aria-label="The Grimoire of ${esc(this.profile.name)}"></div>
                    ${motion.dust()}
                    <div class="spell-layer" aria-hidden="true"></div>
                    <div class="turn-announcer visually-hidden" role="status" aria-live="polite" aria-atomic="true"></div>
                </div>`;
            this.stage = this.root.querySelector('.book-stage');
            this.bookEl = this.root.querySelector('.book');
            this.spellLayer = this.root.querySelector('.spell-layer');
            this.announcer = this.root.querySelector('.turn-announcer');
            this.backdrop = motion.createBackdrop(this.root);
            if (!SOFT) {
                this.motes = motion.createMotes(this.stage);
                motion.bindCandlelight(this.bookEl);
            }
            // Pages ink in the first time they are opened (not after a resize rebuild).
            this.inkEnabled = !util.calmEffects();

            await Promise.all([this.loadFonts(), this.loadProjects()]);
            const exit = window.Portfolio.bookExit.signal;
            if (exit.aborted) return;
            let chunk = performance.now();
            for (const _ of this.buildSteps()) {
                if (performance.now() - chunk < 8) continue;
                await util.yieldToMain();
                if (exit.aborted) return;
                chunk = performance.now();
            }
            this.bindEvents();
            this.route({ initial: true });
            this.routed = true;
            this.onSpreadChange();
            document.body.classList.add('is-ready');
        }

        // ---------- loading ----------

        async loadFonts() {
            // Pages are measured, so the real fonts must be ready first (with a time limit).
            const fonts = Promise.all(FONT_FACES.map(face => document.fonts.load(face).catch(() => null)));
            await Promise.race([fonts, new Promise(resolve => setTimeout(resolve, 3000))]);
        }

        // Projects and their READMEs (each quest's pages are laid out with the rest of the book).
        async loadProjects() {
            try {
                const list = await data.loadProjects();
                await Promise.all(list.map(project => data.loadProjectReadme(project)
                    .then(text => { this.readmes[project.id] = text; })
                    .catch(error => console.error(`Failed to load README for ${project.id}:`, error))));
                this.projects = { state: 'ready', list };
            } catch (error) {
                console.error('Failed to load projects:', error);
                this.projects = { state: 'error', list: [] };
            }
        }

        // ---------- layout ----------

        computeLayout() {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            // Inside the WebGL scene (html.gl-scene) the book is a little smaller, so the desk
            // and the library show around it.
            const scene = document.documentElement.classList.contains('gl-scene');
            let pageH = scene ? Math.min(vh * 0.74, 780) : Math.min(vh - 72, 780);
            const pageW = scene ? Math.min((vw * 0.68) / 2, pageH / 1.38) : Math.min((vw - 72) / 2, pageH / 1.38);

            // One page at a time on narrow screens, or when a single page would be much
            // larger than half a spread (portrait tablets).
            const singleW = Math.min(vw - 32, 520);
            const singleH = Math.min(vh - 40, singleW * 1.6);
            const portrait = vh > vw;
            if (pageW >= 330 && (!portrait || singleW < pageW * 1.25)) {
                pageH = Math.min(pageH, pageW * 1.5);
                return { mode: 'spread', pageW: Math.floor(pageW), pageH: Math.floor(pageH) };
            }
            return { mode: 'single', pageW: Math.floor(singleW), pageH: Math.floor(singleH) };
        }

        build() {
            for (const _ of this.buildSteps()) { /* resize uses the same layout in one task */ }
        }

        *buildSteps() {
            this.cancelFlights();
            const layout = (this.layout = this.computeLayout());
            const spread = layout.mode === 'spread';
            this.bendMode = layout.mode;
            this.stage.classList.toggle('is-spread', spread);
            this.stage.classList.toggle('is-single', !spread);
            this.stage.style.setProperty('--page-w', `${layout.pageW}px`);
            this.stage.style.setProperty('--page-h', `${layout.pageH}px`);
            this.stage.style.setProperty('--board', `${spread ? BOARD_OVERHANG : 0}px`);
            this.notch = Math.round(clamp(layout.pageH * 0.058, 30, 42));
            this.stage.style.setProperty('--notch', `${this.notch}px`);
            // Inside the WebGL scene a tab ends at the page edge, as it does in the page's capture.
            if (document.documentElement.classList.contains('gl-scene')) this.stage.style.setProperty('--tab-edge', '0px');
            else this.stage.style.removeProperty('--tab-edge');

            // Content pages, measured at the current page size.
            this.chapters = content.buildChapters(this.profile, this.projects, this.readmes);
            const chapterPages = [];
            for (const pages of paginate(this.stage, this.chapters)) {
                chapterPages.push(...pages);
                yield;
            }
            const firstPageOf = {};
            chapterPages.forEach((page, index) => {
                page.folio = index + 1;
                if (page.isChapterStart) firstPageOf[page.chapterId] = page.folio;
            });
            this.pages = [
                { kind: 'title', html: content.titlePage(this.profile) },
                { kind: 'contents', html: content.contentsPage(this.chapters, firstPageOf) },
                ...chapterPages.map(page => ({ kind: 'chapter', ...page })),
                { kind: 'colophon', html: content.colophon(this.profile, this.rolls >= 10) }
            ];

            // The thumb index: where each main chapter starts.
            this.indexChapters = this.chapters.filter(chapter => !chapter.quest)
                .map((chapter, i) => ({ ...chapter, i, start: this.pages.findIndex(page => page.chapterId === chapter.id) }))
                .filter(chapter => chapter.start !== -1);

            // Leaves.
            const leaves = [];
            if (spread) {
                leaves.push({ board: true, front: content.cover(this.profile), back: content.endpaper() });
                for (let i = 0; i < this.pages.length; i += 2) {
                    leaves.push({
                        front: this.pageFace(i, 'right'),
                        frontHoles: this.holeRows(i, 'right'),
                        back: i + 1 < this.pages.length ? this.pageFace(i + 1, 'left') : this.blankFace(this.pages.length, 'left'),
                        backHoles: this.holeRows(i + 1, 'left')
                    });
                }
                leaves.push({ board: true, front: content.endpaper(), back: content.backCover() });
                this.maxProgress = leaves.length;
            } else {
                leaves.push({ front: content.cover(this.profile) });
                this.pages.forEach((page, i) => leaves.push({ front: this.pageFace(i, 'single') }));
                this.maxProgress = leaves.length - 1;
            }

            this.bookEl.innerHTML = leaves.map((leaf, j) => `
                <div class="leaf${leaf.board ? ' leaf--board' : ''}" data-leaf="${j}">
                    <div class="face face--front"${this.holesAttr(leaf.frontHoles, 'right')}>${leaf.front}<span class="shade" aria-hidden="true"${this.holeClip(leaf.frontHoles, 'right')}></span></div>
                    ${leaf.back ? `<div class="face face--back"${this.holesAttr(leaf.backHoles, 'left')}>${leaf.back}<span class="shade" aria-hidden="true"${this.holeClip(leaf.backHoles, 'left')}></span></div>` : ''}
                </div>`).join('') + `
                <div class="stack stack--left" aria-hidden="true">${spread ? this.stackTabs('left') : ''}</div>
                <div class="stack stack--right" aria-hidden="true">${spread ? this.stackTabs('right') : ''}</div>
                <div class="turn-shadow turn-shadow--left" aria-hidden="true"></div>
                <div class="turn-shadow turn-shadow--right" aria-hidden="true"></div>
                <div class="opening-glow" aria-hidden="true"></div>
                <div class="candlelight" aria-hidden="true"><span></span></div>`;
            this.leafEls = Array.from(this.bookEl.querySelectorAll('.leaf'));
            this.pageEls = Array.from(this.bookEl.querySelectorAll('.page[data-page-index]'));
            this.walkerKey = null;
            this.overlays = Array.from(this.bookEl.querySelectorAll('.turn-shadow, .opening-glow'));
            // Elements that read per-frame values get them directly (not the whole book).
            this.fx = {
                clasp: this.bookEl.querySelector('.clasp'),
                glow: [this.bookEl.querySelector('.opening-glow'), this.stage.querySelector('.dust')],
                dust: this.stage.querySelector('.dust'),
                shadeLeft: this.bookEl.querySelector('.turn-shadow--left'),
                shadeRight: this.bookEl.querySelector('.turn-shadow--right'),
                stackLeft: this.bookEl.querySelector('.stack--left'),
                stackRight: this.bookEl.querySelector('.stack--right')
            };
            this.stackTabEls = Array.from(this.bookEl.querySelectorAll('.stack .thumb-tab'));
            this.stackKey = null;

            this.spread = clamp(this.spread, 0, this.maxProgress);
            this.resetAngles();
            this.render();
            this.inkEnabled = false;
        }

        pageFace(index, side) {
            const page = this.pages[index];
            const isChapter = page.kind === 'chapter';
            const running = isChapter && !page.isChapterStart
                ? (side === 'left' ? (page.quest ? 'Quest Log' : this.profile.name) : page.chapterTitle) : '';
            const corners = [
                side !== 'right' ? '<button type="button" class="page-corner page-corner--prev" data-turn="prev" tabindex="-1" aria-label="Previous page"></button>' : '',
                side !== 'left' ? '<button type="button" class="page-corner page-corner--next" data-turn="next" tabindex="-1" aria-label="Next page"></button>' : ''
            ].join('');

            const outer = side === 'left' ? 'left' : 'right';
            let margin = '';
            if (isChapter && page.isChapterStart && DOODLES[page.chapterId]) margin = `<div class="marginalia marginalia--${outer}">${art.doodle(DOODLES[page.chapterId])}</div>`;
            const ink = this.inkEnabled ? ' awaits-ink' : '';

            return `
                <div class="page page--${page.kind}${page.quest ? ' page--quest' : ''} page--${side}${ink}" data-page-index="${index}"${page.chapterId ? ` data-chapter="${esc(page.chapterId)}"` : ''}${this.pageStyle(index, side)}>
                    ${margin}
                    <div class="page-inner">
                        <div class="page-running${running.length > 34 ? ' is-long' : ''}">${esc(running)}</div>
                        <div class="page-body${page.overflows ? ' page-body--scroll' : ''}">${page.html}</div>
                        <div class="page-folio">${isChapter ? page.folio : ''}</div>
                    </div>
                    ${corners}
                </div>${this.thumbCuts(index, side)}`;
        }

        blankFace(index, side) {
            return `<div class="page page--blank page--${side}"${this.pageStyle(index, side)}><div class="page-inner"></div></div>${this.thumbCuts(index, side)}`;
        }

        // Thumb index: each main chapter has a half-moon tab on one sheet (both sides), and every
        // other sheet is cut through at that height, on both sides (a sheet keeps its holes when
        // it turns). Looking down a cut you see the tab at its depth: on the right while the
        // chapter is ahead, on the left once it's behind; the other way the cut is an empty notch
        // down to the cover. The tab's sheet is the right-hand page of the spread where the
        // chapter opens (even when its title is on the left page), so a tab on the right always
        // means "this spread", and one seen through a hole means "turn further". Holes are real
        // (the paper is clipped, see holeClip), so they turn and bend with it. Tabs deeper than
        // the sheets on show are drawn on the page-edge blocks (stackTabs). Each chapter keeps its
        // own height (--i). Phones (one page at a time) keep it simple: painted hollows,
        // ahead on the right edge and behind on the left.
        leafOfPage(index) {
            return 1 + Math.floor(index / 2);
        }

        tabLeaf(chapter) {
            return this.progressForPage(chapter.start);
        }

        // What a face shows for each chapter: its tab, a hole, or plain paper.
        thumbRows(index, side) {
            if (side === 'single') {
                return this.indexChapters.map(chapter => ({ chapter, kind: 'tab', edge: chapter.start >= index ? 'right' : 'left' }));
            }
            const leaf = this.leafOfPage(index);
            return this.indexChapters.map(chapter => {
                const at = this.tabLeaf(chapter);
                if (at === leaf) return { chapter, kind: 'tab', edge: side };
                return { chapter, kind: 'hole', edge: side }; // (every other row is cut, on both sides)
            }).filter(Boolean);
        }

        thumbButton(chapter, edge, { hole = false, here = false, empty = false } = {}) {
            return `<button type="button" class="${hole ? 'thumb-hole' : `thumb-tab thumb-tab--${chapter.i}`} is-${edge}${here ? ' is-here' : ''}" data-tab="${chapter.id}" style="--i:${chapter.i}"${
                here ? ' tabindex="-1" aria-current="page"' : empty ? ' tabindex="-1"' : ''} aria-label="Chapter ${chapter.numeral}: ${esc(chapter.title)}">${hole ? '' : `<span class="thumb-numeral" aria-hidden="true">${chapter.numeral}</span>`}</button>`;
        }

        thumbCuts(index, side) {
            const leaf = this.leafOfPage(index);
            // (A hole is a stop for the keyboard only where a tab shows through it: chapters ahead on
            // the right, behind on the left; the empty notches can still be clicked.)
            const cuts = this.thumbRows(index, side).map(({ chapter, kind, edge }) => {
                const at = this.tabLeaf(chapter);
                const empty = kind === 'hole' && side !== 'single' && (side === 'right' ? at <= leaf : at >= leaf);
                return this.thumbButton(chapter, edge, { hole: kind === 'hole', empty, here: kind === 'tab' && (side === 'single' ? chapter.start === index : side === 'right') });
            }).join('');
            return cuts ? `<div class="thumb-cuts">${cuts}</div>` : '';
        }

        // Holes are cut with a clip-path on the paper (and on its shading), so the page-edge
        // lines and the drop shadow around it stay, but not over a hole. `dx` shifts the holes
        // for a bending strip, whose copy of the page is offset.
        holeRows(index, side) {
            if (side === 'single') return [];
            return this.thumbRows(index, side).filter(row => row.kind === 'hole').map(row => row.chapter.i);
        }

        holesAttr(rows, side) {
            return rows && rows.length ? ` data-holes="${rows.join(',')}" data-side="${side}"` : '';
        }

        // A page's own look: its outline (thumb holes; inside the WebGL scene, a slightly rough
        // fore-edge too) and its age (which part of the foxing it shows, and now and then a drop
        // of sealing wax). The same page always looks the same.
        pageStyle(index, side) {
            const rnd = k => { const x = Math.sin((index + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
            const vars = [`--age-x:${Math.round(rnd(1) * 420)}px`, `--age-y:${Math.round(rnd(2) * 420)}px`];
            const pick = rnd(3);
            // (In a margin, never on the text.)
            const at = `${Math.round(rnd(4) < 0.5 ? 4 + rnd(6) * 5 : 91 + rnd(6) * 5)}% ${Math.round(20 + rnd(5) * 70)}%`;
            if (pick < 0.07) {
                vars.push(`--stain:radial-gradient(ellipse 7px 6px at ${at},rgba(122,24,20,0.6),rgba(122,24,20,0.42) 65%,transparent 100%)`);
            }
            const clip = this.pageOutline(this.holeRows(index, side), side);
            return ` style="${vars.join(';')}${clip ? `;clip-path:path(evenodd,'${clip}')` : ''}"`;
        }

        pageOutline(rows, side) {
            const rough = document.documentElement.classList.contains('gl-scene') && side !== 'single';
            if (!rough) return this.holePath(rows, side);
            // Deckled fore-edge: the outline steps in by up to 1.5 px along it.
            const { pageW: w, pageH: h } = this.layout;
            const pad = 80;
            const f = value => Math.round(value * 100) / 100;
            // Straight across the thumb holes: a step there would leave a sliver of paper in the hole.
            const n = this.notch;
            const bands = (rows || []).map(i => { const cy = h * 0.08 + i * (n + 10) + n / 2; return [cy - n / 2 - 3, cy + n / 2 + 3]; });
            const inBand = y => bands.some(([a, b]) => y >= a && y <= b);
            const jag = y => { if (inBand(y)) return 0; const x = Math.sin(y * 0.73 + 1.3) * 43758.5453; return 0.2 + (x - Math.floor(x)) * 1.3; };
            const ys = [];
            for (let y = 6; y < h; y += 6) ys.push(y);
            bands.forEach(([a, b]) => ys.push(a, b));
            ys.sort((a, b) => a - b);
            let d;
            if (side === 'right') {
                d = `M${-pad} ${-pad}H${w}V0`;
                ys.forEach(y => { d += `L${f(w - jag(y))} ${f(y)}`; });
                d += `L${w} ${h}V${h + pad}H${-pad}Z`;
            } else {
                d = `M${w + pad} ${-pad}H0V0`;
                ys.forEach(y => { d += `L${f(jag(y))} ${f(y)}`; });
                d += `L0 ${h}V${h + pad}H${w + pad}Z`;
            }
            return d + this.holePath(rows, side, 0, true);
        }

        // The page's thumb holes as a path (with the outer box unless `holesOnly`).
        holePath(rows, side, dx = 0, holesOnly = false) {
            if (!rows || !rows.length) return holesOnly ? '' : '';
            const { pageW: w, pageH: h } = this.layout;
            const n = this.notch;
            const r = n / 2;
            const pad = 80;
            const f = value => Math.round(value * 100) / 100;
            let d = holesOnly ? '' : `M${f(dx - pad)} ${-pad}H${f(dx + w + pad)}V${f(h + pad)}H${f(dx - pad)}Z`;
            rows.forEach(i => {
                const cx = (side === 'right' ? w : 0) + dx;
                const cy = h * 0.08 + i * (n + 10) + r;
                d += `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
            });
            return d;
        }

        holeClip(rows, side, dx = 0) {
            if (!rows || !rows.length) return '';
            const { pageW: w, pageH: h } = this.layout;
            const n = this.notch;
            const r = n / 2;
            const pad = 80;
            const f = value => Math.round(value * 100) / 100;
            let d = `M${f(dx - pad)} ${-pad}H${f(dx + w + pad)}V${f(h + pad)}H${f(dx - pad)}Z`;
            rows.forEach(i => {
                const cx = (side === 'right' ? w : 0) + dx;
                const cy = h * 0.08 + i * (n + 10) + r;
                d += `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
            });
            return ` style="clip-path:path(evenodd,'${d}')"`;
        }

        // Tabs deep in the book, seen through the holes: drawn on the page-edge block.
        stackTabs(side) {
            return this.indexChapters.map(chapter => this.thumbButton(chapter, side).replace('<button ', '<button tabindex="-1" ')).join('');
        }

        // The page-edge blocks show the tabs that no sheet on show carries: the sheets drawn are
        // the open spread's plus one beneath on each side. While turning, they show everything
        // past the near side's sheets (a riffle draws its waiting pages only when their turn
        // comes); a tab on a sheet that is drawn covers its copy on the block exactly.
        updateStackTabs() {
            if (!this.stackTabEls.length) return;
            const to = this.flightTarget ?? this.spread;
            const lo = Math.min(this.spread, to);
            const hi = Math.max(this.spread, to);
            const key = `${lo}:${hi}`;
            if (key === this.stackKey) return;
            this.stackKey = key;
            this.stackTabEls.forEach(tab => {
                const at = this.tabLeaf(this.indexChapters.find(chapter => chapter.id === tab.dataset.tab));
                tab.hidden = tab.classList.contains('is-right') ? at < lo + 2 : at > hi - 2;
            });
        }

        // ---------- turning: state ----------

        resetAngles() {
            this.angles = this.leafEls.map((_, j) => (j < this.spread ? -180 : 0));
        }

        isBoard(j) {
            return this.leafEls[j].classList.contains('leaf--board');
        }

        pageEl(index) {
            return this.pageEls[index] ?? null;
        }

        // Pages visible at a whole spread: [left page index, right page index] (or the single page).
        visiblePages(spreadIndex) {
            if (this.layout.mode === 'single') return [spreadIndex - 1].filter(index => index >= 0);
            const right = (spreadIndex - 1) * 2;
            return [right - 1, right].filter(index => index >= 0 && index < this.pages.length);
        }

        progressForPage(index) {
            if (this.layout.mode === 'single') return index + 1;
            return index % 2 === 0 ? 1 + index / 2 : 2 + (index - 1) / 2;
        }

        progressForChapter(chapterId) {
            const index = this.pages.findIndex(page => page.chapterId === chapterId);
            return index === -1 ? null : this.progressForPage(index);
        }

        // ---------- turning: requests ----------

        // Turn to a spread. While a turn is running, the latest request waits its turn.
        goTo(progress, { instant = false } = {}) {
            if (progress === null || progress === undefined || Number.isNaN(progress)) return;
            const target = clamp(Math.round(progress), 0, this.maxProgress);
            if (instant || util.prefersReducedMotion()) {
                this.cancelFlights();
                this.spread = target;
                this.resetAngles();
                this.render();
                this.visiblePages(target).forEach(index => motion.inkPage(this.pageEl(index)));
                this.onSpreadChange();
                return;
            }
            if (this.flightTarget !== null) {
                this.pending = target === this.flightTarget ? null : target;
                return;
            }
            if (target === this.rifflePrep?.target) return;
            this.rifflePrep = null;
            if (target !== this.spread) this.startFlight(target);
        }

        // One page forward or back. During a turn, at most one more page is queued.
        // One page forward or back. Pressing again during a turn stacks another page: in the
        // same direction it starts turning right away (like thumbing through); otherwise it waits.
        turn(direction) {
            if (this.flightTarget === null) {
                this.goTo((this.rifflePrep?.target ?? this.spread) + direction);
                return;
            }
            const next = clamp((this.pending ?? this.flightTarget) + direction, 0, this.maxProgress);
            if (this.pending === null && this.flightDirection === direction && next !== this.flightTarget) {
                this.addTurningLeaf(direction);
                return;
            }
            this.pending = next === this.flightTarget ? null : next;
        }

        addTurningLeaf(direction) {
            const leaf = direction > 0 ? this.flightTarget : this.flightTarget - 1;
            if (this.flights.has(leaf)) return;
            const target = this.flightTarget + direction;
            const board = this.isBoard(leaf);
            this.prepareTurn([leaf], target);
            this.flights.set(leaf, {
                fromAngle: this.angles[leaf],
                toAngle: direction > 0 ? -180 : 0,
                fromLocal: 0,
                toLocal: 1,
                local: 0,
                start: performance.now(),
                delay: 0,
                duration: board ? BOARD_TURN_MS : PAGE_TURN_MS * 0.85,
                ease: easeInOutCubic,
                bend: board ? 0 : direction * BEND[this.bendMode],
                bendAngle: 0
            });
            if (!board) this.addFlap(this.leafEls[leaf], STRIPS[this.bendMode]);
            this.flightTarget = target;
            this.requestTick();
        }

        riffleLeaves(target) {
            const direction = Math.sign(target - this.spread);
            const leaves = Array.from({ length: Math.abs(target - this.spread) },
                (_, k) => direction > 0 ? this.spread + k : this.spread - 1 - k);
            if (leaves.length <= RIFFLE_MAX) return { leaves, middle: [] };
            const tail = leaves.length - (RIFFLE_MAX - RIFFLE_HEAD);
            return { leaves: [...leaves.slice(0, RIFFLE_HEAD), ...leaves.slice(tail)], middle: leaves.slice(RIFFLE_HEAD, tail) };
        }

        startFlight(target, prepared = false) {
            const from = this.spread;
            const direction = Math.sign(target - from);
            const { leaves, middle } = this.riffleLeaves(target);
            if (!prepared && leaves.length > 1) {
                const waiting = this.prepareRiffle?.(leaves, from, target);
                if (waiting) {
                    const request = this.rifflePrep = { target };
                    const start = () => {
                        if (this.rifflePrep !== request) return;
                        this.rifflePrep = null;
                        this.startFlight(target, true);
                    };
                    waiting.then(start, start);
                    return;
                }
            }
            // A long jump riffles only the first and last few leaves; the ones in between move
            // straight to the other side while hidden (they'd fly past too fast to read anyway).
            if (middle.length) {
                middle.forEach(j => { this.angles[j] = direction > 0 ? -180 : 0; });
                // (They stay hidden until the jump lands, though one lies next to the open page:
                // otherwise it would show on top of it before anything has turned.)
                this.skipped = new Set(middle);
            }
            const count = leaves.length;
            const jump = count > 1;
            this.riffling = jump && glActive();
            const stagger = jump ? Math.min(110, 650 / count) : 0;
            // Opening the closed book: the clasp unlocks first.
            const now = performance.now() + (from === 0 && direction > 0 && this.unlock() ? UNLOCK_MS : 0);

            this.flightTarget = target;
            this.flightDirection = direction;
            this.prepareTurn(leaves, target);
            leaves.forEach((j, i) => {
                const board = this.isBoard(j);
                this.flights.set(j, {
                    fromAngle: this.angles[j],
                    toAngle: direction > 0 ? -180 : 0,
                    fromLocal: 0,
                    toLocal: 1,
                    local: 0,
                    start: now,
                    delay: i * stagger,
                    duration: board ? BOARD_TURN_MS : (jump ? JUMP_TURN_MS : PAGE_TURN_MS),
                    ease: easeInOutCubic,
                    bend: board ? 0 : direction * BEND[jump ? 'jump' : this.bendMode],
                    bendAngle: 0,
                    // In a riffle, a leaf is drawn (and its bending copy made) only when its turn
                    // comes, so a long jump doesn't build every page in between on its first frame.
                    strips: board ? 0 : STRIPS[jump ? 'jump' : this.bendMode],
                    hold: i > 1
                });
                if (i > 1) this.holding = true;
                if (!board && i === 0) this.addFlap(this.leafEls[j], STRIPS[jump ? 'jump' : this.bendMode]);
            });
            this.requestTick();
        }

        // Pages flying past appear as they are; pages waiting underneath ink as they're revealed.
        // (Inside the WebGL scene nothing inks during a turn: it lands first, see landed. Pages
        // flying past still appear as they are; the ones arriving wait.)
        prepareTurn(flyingLeaves, target) {
            if (glActive()) {
                const arriving = new Set(this.visiblePages(target).map(index => this.pageEl(index)));
                flyingLeaves.forEach(j => this.leafEls[j].querySelectorAll('.awaits-ink').forEach(page => {
                    if (!arriving.has(page)) page.classList.remove('awaits-ink');
                }));
                return;
            }
            flyingLeaves.forEach(j => this.leafEls[j].querySelectorAll('.awaits-ink').forEach(page => page.classList.remove('awaits-ink')));
            this.visiblePages(target).forEach(index => motion.inkPage(this.pageEl(index)));
        }

        requestTick() {
            if (!this.frame) this.frame = requestAnimationFrame(time => this.tick(time));
        }

        tick(now) {
            this.frame = null;
            let running = false;
            // Waiting leaves of a riffle stay hidden, except the next one (it lies on top).
            let next = Infinity;
            this.flights.forEach(flight => {
                if (!flight.interactive && now - flight.start < flight.delay) next = Math.min(next, flight.delay);
            });
            this.holding = false;
            this.flights.forEach((flight, j) => {
                const waiting = !flight.interactive && now - flight.start < flight.delay;
                flight.hold = waiting && flight.delay > next;
                if (flight.hold) this.holding = true;
                if (!waiting && flight.strips && !this.leafEls[j].flaps) this.addFlap(this.leafEls[j], flight.strips);
                if (flight.interactive) {
                    running = true;
                    // (A wheel's lift rises smoothly to where the scroll has got to.)
                    if (flight.target !== undefined) flight.local += (flight.target - flight.local) * 0.18;
                } else {
                    const time = clamp((now - flight.start - flight.delay) / flight.duration, 0, 1);
                    if (time < 1) running = true;
                    flight.local = flight.fromLocal + (flight.toLocal - flight.fromLocal) * flight.ease(time);
                }
                const local = clamp(flight.local, 0, 1);
                this.angles[j] = flight.fromAngle + (flight.toAngle - flight.fromAngle) * local;
                // The free half of the paper lags behind, then flexes back a little as it lands.
                let bend = flight.bend * Math.sin(Math.PI * local);
                if (flight.bend && !flight.interactive && flight.toLocal === 1 && local > 0.8) {
                    bend -= flight.bend * 0.16 * Math.sin(Math.PI * (local - 0.8) / 0.2);
                }
                flight.bendAngle = bend;
            });
            this.keepOrder();
            this.render();
            if (running) this.requestTick();
            else this.finishFlight();
        }

        // A leaf can't pass through the one lying on top of it (a page turned quickly right after
        // the cover waits under the cover until it lands; going back, the same on the left).
        keepOrder() {
            const turning = [...this.flights.keys()].sort((a, b) => a - b);
            if (turning.length < 2) return;
            if (this.flightDirection < 0) {
                for (let k = turning.length - 1; k > 0; k--) {
                    const j = turning[k];
                    if (turning[k - 1] === j - 1) this.angles[j - 1] = Math.min(this.angles[j - 1], this.angles[j]);
                }
            } else {
                for (let k = 1; k < turning.length; k++) {
                    const j = turning[k];
                    if (turning[k - 1] === j - 1) this.angles[j] = Math.max(this.angles[j], this.angles[j - 1]);
                }
            }
        }

        finishFlight() {
            this.flights.forEach((flight, j) => {
                this.angles[j] = flight.toLocal === 1 ? flight.toAngle : flight.fromAngle;
                this.removeFlap(this.leafEls[j]);
            });
            this.flights.clear();
            this.riffling = false;
            this.holding = false;
            this.skipped.clear();
            const landed = this.flightTarget ?? this.spread;
            const moved = landed !== this.spread;
            this.flightTarget = null;
            this.flightDirection = null;
            this.spread = landed;
            this.render();
            this.onSpreadChange();
            const goingOn = this.pending !== null && this.pending !== landed;
            if (!goingOn) this.landed(landed, moved);
            if (this.pending !== null) {
                const next = this.pending;
                this.pending = null;
                if (next !== this.spread) this.goTo(next);
            }
        }

        // The turn is over and the reader stays here. Inside the WebGL scene the new pages ink in
        // only now, when this book is showing again (the scene drew them in their first, blank
        // state during the turn). A page seen before just shows. Closing the book makes every
        // page ink in again the next time it opens.
        landed(spread, moved) {
            // (Inside the scene a page inks in only if the scene drew it blank during the turn:
            // one it drew whole, flying past in a quick run of pages, just shows.)
            if (glActive()) this.visiblePages(spread).map(index => this.pageEl(index)).forEach(page => {
                if (!page || !page.classList.contains('awaits-ink')) return;
                if (!this.inkGate || this.inkGate(page)) motion.inkPage(page);
                else page.classList.remove('awaits-ink');
            });
            if (!moved) return; // (a page lifted a little and fell back)
            if ((spread === 0 || spread === this.maxProgress) && !util.calmEffects()) {
                this.bookEl.querySelectorAll('.page:not(.awaits-ink)').forEach(page => {
                    if (!page.querySelector('.page-body')) return;
                    page.classList.remove('is-inking');
                    page.classList.add('awaits-ink');
                });
            }
        }

        cancelFlights() {
            this.rifflePrep = null;
            this.riffling = false;
            if (this.frame) cancelAnimationFrame(this.frame);
            this.frame = null;
            this.flights.forEach((_, j) => this.removeFlap(this.leafEls[j]));
            this.flights.clear();
            this.holding = false;
            this.skipped.clear();
            this.flightTarget = null;
            this.flightDirection = null;
            this.pending = null;
            this.drag = null;
            this.wheel.hint = null;
        }

        // ---------- turning: bending paper ----------

        // While a paper leaf turns it is split into hinged strips: the original faces keep the
        // strip at the spine, and each further strip is a copy of the page ("flap") nested in the
        // previous one, so every joint can bend a little and the page curls smoothly.
        addFlap(leaf, strips) {
            if (leaf.flaps || strips < 2) return; // one strip: the page turns as a rigid sheet
            // While the WebGL scene draws the turns, this book is invisible during them: no copies.
            if (document.documentElement.classList.contains('gl-active')) return;
            const front = leaf.querySelector(':scope > .face--front');
            const back = leaf.querySelector(':scope > .face--back');
            const share = 1 / strips;
            const flaps = [];
            let parent = leaf;
            for (let k = 1; k < strips; k++) {
                const flap = document.createElement('div');
                flap.className = 'flap';
                flap.setAttribute('aria-hidden', 'true');
                flap.inert = true;
                // The first strip sits after the spine strip; nested strips follow their parent.
                flap.style.left = k === 1 ? `${share * 100}%` : '100%';
                flap.style.width = k === 1 ? `${share * 100}%` : '100%';
                const frontShift = `calc(var(--page-w) * ${(-k * share).toFixed(4)} + 1px)`;
                const backShift = `calc(var(--page-w) * ${(-(strips - 1 - k) * share).toFixed(4)} + 1px)`;
                // The strip's shading gets the page's holes, shifted like the copy of the page.
                const shadeClip = (face, part) => face.dataset.holes
                    ? this.holeClip(face.dataset.holes.split(',').map(Number), face.dataset.side, this.layout.pageW * -part * share + 1) : '';
                flap.innerHTML = `<div class="flap-face flap-face--front"><div class="flap-clip" style="left:${frontShift}">${front.innerHTML}</div><span class="shade" aria-hidden="true"${shadeClip(front, k)}></span></div>${
                    back ? `<div class="flap-face flap-face--back"><div class="flap-clip" style="left:${backShift}">${back.innerHTML}</div><span class="shade" aria-hidden="true"${shadeClip(back, strips - 1 - k)}></span></div>` : ''}`;
                parent.appendChild(flap);
                this.cleanCopy(flap, [front, back]);
                flap.shades = Array.from(flap.querySelectorAll(':scope > .flap-face > .shade'));
                flaps.push(flap);
                parent = flap;
            }
            // The original faces show only the strip at the spine.
            const rest = `${((1 - share) * 100).toFixed(3)}%`;
            front.style.clipPath = `inset(0 ${rest} 0 0)`;
            if (back) back.style.clipPath = `inset(0 0 0 ${rest})`;
            leaf.flaps = flaps;
            leaf.classList.add('is-bending');
        }

        removeFlap(leaf) {
            if (!leaf || !leaf.flaps) return;
            leaf.flaps[0]?.remove();
            leaf.flaps = null;
            leaf.querySelectorAll(':scope > .face').forEach(face => { face.style.clipPath = ''; });
            (leaf.shades || []).forEach(shade => setStyle(shade, 'background', ''));
            leaf.classList.remove('is-bending');
        }

        // Each strip's angle and shading: a surface turned away from the reader gets darker;
        // shading is blended across joints so no line shows where two strips meet.
        bendStrips(leaf, angle, bend) {
            const flaps = leaf.flaps;
            const weights = JOINT_WEIGHTS[flaps.length + 1];
            const angles = [angle];
            flaps.forEach((flap, k) => {
                const joint = bend * weights[k];
                setStyle(flap, 'transform', `rotateY(${joint.toFixed(2)}deg)`);
                angles.push(angles[k] + joint);
            });
            const dark = angles.map(a => 0.5 * (1 - Math.abs(Math.cos(a * Math.PI / 180))));
            const at = i => (i <= 0 ? dark[0] : i >= dark.length ? dark[dark.length - 1] : (dark[i - 1] + dark[i]) / 2);
            // Shading lives on empty overlays: a flat tint plus a ramp (see .is-bending .shade),
            // of which only opacity and a flip change, so the GPU never redraws anything; the
            // pair adds up exactly to a gradient from a to b across the strip.
            [leaf.shades, ...flaps.map(flap => flap.shades)].forEach((shades, i) => {
                const a = at(i);
                const b = at(i + 1);
                const lo = Math.min(a, b);
                const ramp = (Math.max(a, b) - lo) / (1 - lo);
                shades.forEach(shade => {
                    // A front face runs a -> b left to right, a back face right to left.
                    if (shade.back === undefined) shade.back = shade.parentElement.matches('.face--back, .flap-face--back');
                    const left = shade.back ? b : a;
                    const right = shade.back ? a : b;
                    setVar(shade, '--flat', lo.toFixed(3));
                    setVar(shade, '--ramp', ramp.toFixed(3));
                    setVar(shade, '--flip', left > right ? '-1' : '1');
                    setStyle(shade, 'opacity', '1');
                });
            });
        }

        // Copies of pages must look exactly like the originals (same scroll, no replayed ink)
        // and must not be found or focused as real pages.
        cleanCopy(copy, originals) {
            copy.querySelectorAll('.awaits-ink, .is-inking').forEach(el => el.classList.remove('awaits-ink', 'is-inking'));
            copy.querySelectorAll('.flap-clip > .shade').forEach(el => el.remove());
            copy.querySelectorAll('[data-page-index]').forEach(el => el.removeAttribute('data-page-index'));
            copy.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
            const originalScrollers = originals.filter(Boolean).flatMap(el => Array.from(el.querySelectorAll('.page-body--scroll')));
            copy.querySelectorAll('.page-body--scroll').forEach((scroller, i) => {
                if (originalScrollers[i]) scroller.scrollTop = originalScrollers[i].scrollTop;
            });
        }

        // ---------- turning: drawing ----------

        // The pages on show and the ones turning: their walkers walk (walkers.js).
        trackWalkers() {
            let key = `${this.spread}:${this.flightTarget}:${util.calmEffects()}`;
            for (const [j, flight] of this.flights) if (!flight.hold) key += `:${j}`;
            if (key === this.walkerKey) return;
            this.walkerKey = key;

            const pages = new Set();
            [this.spread, this.flightTarget].forEach(spread => {
                if (spread !== null) this.visiblePages(spread).forEach(index => { const page = this.pageEl(index); if (page) pages.add(page); });
            });
            this.flights.forEach((flight, j) => {
                if (!flight.hold) this.leafEls[j].querySelectorAll(':scope > .face > .page').forEach(page => pages.add(page));
            });
            walkers.track(pages);
        }

        render() {
            this.trackWalkers();
            const { pageW, mode } = this.layout;
            const count = this.leafEls.length;
            let p = 0;
            let shadeRight = 0;
            let shadeLeft = 0;

            this.updateStackTabs();
            const nextToMoving = new Set();
            const gl = glActive() && this.layout.mode === 'spread';
            const closedBook = this.flights.size === 0 && (this.spread === 0 || (this.spread === this.maxProgress && this.layout.mode === 'spread'));
            const atRest = this.flights.size === 0;
            const shown = atRest ? new Set(this.visiblePages(this.spread).map(index => this.pageEl(index)?.closest('.leaf')).filter(Boolean)) : null;
            // (Only for a single page in motion: in a jump the leaves next to the riffling ones are
            // the skipped middle ones, which must stay hidden until a riffled page covers them.)
            if (this.flights.size === 1) this.flights.forEach((flight, k) => { if (!flight.hold) { nextToMoving.add(k - 1); nextToMoving.add(k + 1); } });
            this.leafEls.forEach((leaf, j) => {
                const angle = this.angles[j];
                const turned = clamp(-angle / 180, 0, 1);
                const flight = this.flights.get(j);
                const lift = flight ? Math.sin(turned * Math.PI) : 0;
                p += turned;

                // Lift first (toward the reader), then rotate, so the page never leaves the spine.
                setStyle(leaf, 'transform', `${lift ? `translateZ(${(lift * LIFT).toFixed(1)}px) ` : ''}rotateY(${angle.toFixed(2)}deg)`);
                // Right-hand leaves: lower index on top. Left-hand: higher index on top. Turning leaves above both.
                // (Doubled, so the page-edge blocks can sit between the boards and the paper.)
                setStyle(leaf, 'zIndex', String(2 * (angle > -90 ? count - j : count + j) + (flight ? count * 4 : 0)));
                // Only leaves near the open spread (or turning) are drawn; boards always are.
                // (The target's sheets wait until a riffle reaches them: they'd show through the holes.)
                // (And the leaves next to any page in motion: a lifted page falling back still lies
                // over the one beneath it.)
                // (Inside the WebGL scene only the sheets of the spread on show and the one turned
                // to are drawn: the scene draws what lies beneath, holes and deeper tabs included,
                // and a sheet first drawn as a turn starts is painted then, a long stall.)
                const near = gl
                    ? j === this.spread - 1 || j === this.spread || (this.flightTarget !== null && !this.holding && (j === this.flightTarget - 1 || j === this.flightTarget))
                    : (Math.abs(j - this.spread) <= 1 && !this.skipped.has(j)) || (this.flightTarget !== null && !this.holding && Math.abs(j - this.flightTarget) <= 1)
                        || nextToMoving.has(j);
                const off = !((flight && !flight.hold) || near || leaf.classList.contains('leaf--board'));
                setStyle(leaf, 'visibility', off ? 'hidden' : '');
                // Pages under a closed cover, or under the open spread, can't be seen: nor focused,
                // nor read. (Set only at rest, and only on drawn leaves: the hidden ones can't be
                // reached anyway, and each change restyles the whole leaf.)
                if (atRest && !off) {
                    const covered = !leaf.classList.contains('leaf--board') && (closedBook || !shown.has(leaf));
                    if (leaf.inert !== covered) leaf.inert = covered;
                }
                if (leaf.off !== off) {
                    leaf.off = off;
                    leaf.classList.toggle('is-off', off); // pauses its animations (see book.css)
                }
                // The side facing away is hidden, so it can't be clicked or focused through the page
                // in front (a turned right page's corner and hollows sit over the left page's).
                const away = angle < -90;
                if (leaf.away !== away) {
                    leaf.away = away;
                    leaf.classList.toggle('is-turned', away);
                }
                // A board darkens as it lifts; bending paper is shaded per strip in bendStrips().
                if (!leaf.shades) leaf.shades = Array.from(leaf.querySelectorAll(':scope > .face > .shade'));
                if (!leaf.flaps) {
                    // (Not inside the WebGL scene, which shades its own sheets: a change would
                    // repaint the whole page, unseen.)
                    const shade = flight && mode === 'spread' && !gl ? (Math.sin(turned * Math.PI) * 0.7).toFixed(3) : '0';
                    leaf.shades.forEach(element => setStyle(element, 'opacity', shade));
                }

                if (flight) {
                    if (leaf.flaps) this.bendStrips(leaf, angle, flight.bendAngle);
                    if (lift > Math.max(shadeLeft, shadeRight)) {
                        shadeRight = turned < 0.5 ? lift : 0;
                        shadeLeft = turned >= 0.5 ? lift : 0;
                    }
                }
            });

            // Skipped leaves cross at once for drawing. Count them at the pace of the visible
            // leaves for the hourglass, so a long jump starts and ends at the actual spreads.
            let reading = p;
            if (this.skipped.size && this.flights.size) {
                const skipped = this.skipped.size * this.flightDirection;
                reading = this.spread + (p - this.spread - skipped) * (1 + this.skipped.size / this.flights.size);
            }
            this.readingProgress = clamp(reading / Math.max(1, this.maxProgress), 0, 1);

            // A closed book is centered on its cover (start) or back cover (end).
            const open = clamp(-this.angles[0] / 180, 0, 1);
            const closing = mode === 'spread' ? clamp(-this.angles[count - 1] / 180, 0, 1) : 0;
            const shift = mode === 'spread' ? (closing - (1 - open)) * pageW / 2 : 0;
            setStyle(this.bookEl, 'transform', `translateX(${shift.toFixed(1)}px)`);
            const { fx } = this;
            if (fx.clasp) setVar(fx.clasp, '--open', open.toFixed(3));

            // Light from inside while the cover opens; shadow cast by a turning page.
            const reduced = util.calmEffects();
            const glow = (reduced ? 0 : Math.sin(open * Math.PI)).toFixed(3);
            fx.glow.forEach(element => element && setVar(element, '--glow', glow));
            // The dust only floats while the light shines out of the opening book.
            if (fx.dust && fx.dust.glowing !== glow > 0) {
                fx.dust.glowing = glow > 0;
                fx.dust.classList.toggle('is-glowing', fx.dust.glowing);
            }
            setVar(fx.shadeRight, '--shade-right', shadeRight.toFixed(3));
            setVar(fx.shadeLeft, '--shade-left', shadeLeft.toFixed(3));
            this.overlays.forEach(overlay => setStyle(overlay, 'zIndex', String(count * 4)));
            // Page-edge blocks: above the boards (so the tabs on them show through the holes),
            // below every paper leaf on their side.
            setStyle(fx.stackRight, 'zIndex', mode === 'spread' ? '3' : '1');
            setStyle(fx.stackLeft, 'zIndex', String(2 * count + 1));

            // Page edges: the read pages pile up on the left, the rest on the right.
            const read = clamp((p - 1) / Math.max(1, this.maxProgress - 2), 0, 1);
            // (Whole pixels: each change repaints the block, so it changes only now and then.)
            setVar(fx.stackLeft, '--stack-left', `${Math.round(read * STACK_MAX)}px`);
            setVar(fx.stackRight, '--stack-right', `${Math.round((1 - read) * STACK_MAX)}px`);
            // A stack only shows on a side that actually holds pages.
            // (It sits above the boards, so it shows only while a paper leaf lies flat on top of it.)
            setVar(fx.stackLeft, '--stack-left-on', mode === 'spread' && p >= 1.999 ? '1' : '0');
            setVar(fx.stackRight, '--stack-right-on', mode === 'single' || p <= this.maxProgress - 1.999 ? '1' : '0');
            // The backdrop drifts with reading progress (only the backdrop reads this). It changes
            // once per turn and the backdrop glides there (a transition), so the backdrop isn't
            // restyled on every frame of a turn. (In soft quality it holds still: with no
            // transitions there it would jump with every page.)
            if (this.backdrop && !SOFT) setVar(this.backdrop, '--p', String(Math.round(p)));
        }

        onSpreadChange() {
            if (this.keyboardTurn && this.flightTarget === null && this.pending === null) {
                this.keyboardTurn = false;
                this.focusSpread();
            }
            // Before the first routing the URL still holds the requested chapter.
            if (!this.routed) return;
            this.announceSpread();
            const visible = this.visiblePages(this.spread).map(index => this.pages[index]).filter(Boolean);
            // Keep the URL's chapter while it is still on the open spread (e.g. a quest that
            // shares a spread with the end of the Quest Log); otherwise use the right-hand page.
            const current = decodeURIComponent(location.hash.slice(1));
            if (visible.some(page => (page.chapterId || page.kind) === current)) return;
            const chapterPage = visible.findLast(page => page.kind === 'chapter');
            const hash = chapterPage ? `#${chapterPage.chapterId}` : '';
            if (decodeURIComponent(location.hash) !== hash) {
                history.replaceState(history.state, '', hash || location.pathname + location.search);
            }
        }

        // Screen readers hear where a turn lands ("Pages 6–7, Quest Log"), once the book is still.
        announceSpread() {
            if (!this.announcer || this.flightTarget !== null || this.pending !== null) return;
            let text;
            if (this.spread === 0) text = `Closed book: The Grimoire of ${this.profile.name}`;
            else if (this.spread === this.maxProgress && this.layout.mode === 'spread') text = 'Back cover';
            else {
                const parts = [];
                this.visiblePages(this.spread).forEach(index => {
                    const page = this.pages[index];
                    if (!page) return;
                    const what = page.kind === 'title' ? 'Title page' : page.kind === 'contents' ? 'Contents' : page.kind === 'colophon' ? 'Last page' : page.chapterTitle;
                    const last = parts[parts.length - 1];
                    if (page.kind === 'chapter' && last && last.what === what && last.folios.length) last.folios.push(page.folio);
                    else parts.push({ what, folios: page.kind === 'chapter' && page.folio ? [page.folio] : [] });
                });
                text = parts.map(({ what, folios }) => folios.length > 1 ? `Pages ${folios[0]}–${folios[folios.length - 1]}, ${what}` : folios.length ? `Page ${folios[0]}, ${what}` : what).join('; ');
            }
            if (text === this.announced) return;
            this.announced = text;
            this.announcer.textContent = text;
        }

        // ---------- input ----------

        bindEvents() {
            window.addEventListener('popstate', () => this.route());
            util.reducedMotionQuery.addEventListener('change', () => this.render());

            let resizeTimeout = null;
            let lastSize = { w: window.innerWidth, h: window.innerHeight };
            window.addEventListener('resize', () => {
                clearTimeout(resizeTimeout);
                resizeTimeout = setTimeout(() => {
                    const size = { w: window.innerWidth, h: window.innerHeight };
                    // Ignore small height changes (the mobile address bar showing/hiding).
                    if (size.w === lastSize.w && Math.abs(size.h - lastSize.h) < 120) return;
                    lastSize = size;
                    this.rebuild();
                }, 200);
            });

            document.addEventListener('keydown', event => this.handleKey(event));
            window.addEventListener('wheel', event => this.handleWheel(event), { passive: false });
            if (!util.calmEffects()) {
                const activity = () => this.noteActivity();
                for (const type of ['keydown', 'wheel', 'pointerdown', 'pointermove']) {
                    window.addEventListener(type, activity, { passive: true });
                }
                document.addEventListener('visibilitychange', activity);
                this.noteActivity();
            }

            this.root.addEventListener('click', event => this.handleClick(event));

            // Tabbing to something on another page turns the book to it.
            this.root.addEventListener('focusin', event => {
                const page = event.target.closest('[data-page-index]');
                if (!page) return;
                const target = this.progressForPage(Number(page.dataset.pageIndex));
                if (target !== this.spread) this.goTo(target);
            });

            // Touch: the page follows the finger (horizontal or vertical drag).
            this.stage.addEventListener('pointerdown', event => this.dragStart(event));
            window.addEventListener('pointermove', event => this.dragMove(event));
            window.addEventListener('pointerup', event => this.dragEnd(event));
            window.addEventListener('pointercancel', event => this.dragEnd(event));
        }

        // Scrolling turns pages: WHEEL_PAGE px is one page, a smaller scroll lifts the page as a
        // preview (falling back if you stop short), and one push never turns more than one.
        handleWheel(event) {
            if (window.Portfolio.leavingForCV) return;
            this.keyboardTurn = false;
            if (event.ctrlKey) return; // pinch-zoom on trackpads
            const scroller = event.target.closest?.('.page-body--scroll');
            if (scroller && this.canScroll(scroller, event.deltaY)) return; // let a long page scroll
            event.preventDefault();

            const unit = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? window.innerHeight : 1;
            const delta = (Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX) * unit;
            if (!delta) return;
            const direction = Math.sign(delta);
            const wheel = this.wheel;

            clearTimeout(wheel.timer);
            clearTimeout(wheel.holdTimer);
            wheel.timer = setTimeout(() => { wheel.spent = false; wheel.last = 0; }, WHEEL_IDLE_MS);
            wheel.holdTimer = setTimeout(() => this.endWheelGesture(), WHEEL_HOLD_MS);
            if (wheel.direction !== direction) {
                this.dropWheelHint();
                Object.assign(wheel, { direction, amount: 0, pages: 0, spent: false, last: 0 });
            }

            // Keep scrolling and the pages keep turning, at the pace they turn: scroll that
            // arrives while WHEEL_AHEAD pages are already on their way is dropped, so a fast
            // flick or trackpad momentum doesn't pile up pages that keep turning after you stop.
            // After a page has turned in this push, a trackpad's momentum (values that keep
            // shrinking) is ignored. A fresh push (a value clearly bigger than the last) or a mouse
            // wheel still turning (steady whole notches) counts again once the page is past halfway.
            const size = Math.abs(delta);
            const previous = wheel.last || 0;
            wheel.last = size;
            // The closed book opens on any scroll down: the clasp unlocks ("Alohomora") and the
            // cover swings open, however little was scrolled.
            if (this.spread === 0 && direction > 0 && this.flightTarget === null && !wheel.spent) {
                this.dropWheelHint();
                wheel.amount = 0;
                wheel.pages++;
                wheel.spent = true;
                this.turn(1);
                return;
            }
            if (wheel.spent) {
                const freshPush = size > previous * 1.6 + 4 || (size >= 50 && size >= previous);
                if (!freshPush || this.pagesAhead() >= WHEEL_AHEAD) return;
                wheel.spent = false;
                wheel.amount = 0;
            }
            wheel.amount += size;
            if (wheel.amount >= WHEEL_PAGE) {
                if (wheel.hint === null && this.pagesAhead() >= WHEEL_AHEAD) {
                    wheel.amount = 0;
                    return;
                }
                wheel.amount = 0;
                wheel.pages++;
                wheel.spent = true;
                if (wheel.hint !== null) this.commitWheelHint(direction);
                else this.turn(direction);
                return;
            }
            this.liftWheelHint(direction, wheel.amount / WHEEL_PAGE);
        }

        // Pages still on their way: turning leaves that haven't passed the middle, plus any waiting.
        pagesAhead() {
            const now = performance.now();
            let ahead = 0;
            this.flights.forEach(flight => {
                if (flight.interactive || now - flight.start - flight.delay < flight.duration * 0.55) ahead++;
            });
            if (this.pending !== null) ahead += Math.abs(this.pending - (this.flightTarget ?? this.spread));
            return ahead;
        }

        // The page lifts in proportion to how far the scroll got toward turning it.
        liftWheelHint(direction, fraction) {
            const wheel = this.wheel;
            if (fraction <= 0 || this.rifflePrep || util.prefersReducedMotion()) return;
            if (wheel.hint === null) {
                if (this.flightTarget !== null) return; // a page is already turning
                const target = this.spread + direction;
                if (target < 0 || target > this.maxProgress) return;
                const leaf = direction > 0 ? this.spread : this.spread - 1;
                const board = this.isBoard(leaf);
                if (leaf === 0 && direction > 0) this.unlock();
                this.flightTarget = target;
                this.prepareTurn([leaf], target);
                this.flights.set(leaf, {
                    interactive: true,
                    fromAngle: this.angles[leaf],
                    toAngle: direction > 0 ? -180 : 0,
                    fromLocal: 0,
                    toLocal: 1,
                    local: 0,
                    start: 0,
                    delay: 0,
                    duration: 1,
                    ease: easeOutCubic,
                    bend: board ? 0 : direction * BEND[this.bendMode],
                    bendAngle: 0
                });
                if (!board) this.addFlap(this.leafEls[leaf], STRIPS[this.bendMode]);
                wheel.hint = leaf;
                this.requestTick();
            }
            const flight = this.flights.get(wheel.hint);
            if (flight && flight.interactive) {
                flight.target = clamp(fraction, 0, 1) * WHEEL_HINT_LIFT; // (eased toward in tick)
                this.requestTick();
            }
        }

        // Enough scroll: the lifted page carries on and turns.
        commitWheelHint(direction) {
            const flight = this.flights.get(this.wheel.hint);
            this.wheel.hint = null;
            if (!flight) return;
            flight.interactive = false;
            flight.fromLocal = flight.local;
            flight.toLocal = 1;
            flight.start = performance.now();
            flight.duration = PAGE_TURN_MS * (1 - flight.local * 0.6);
            flight.ease = easeOutCubic;
            this.flightDirection = direction;
            this.requestTick();
        }

        // Not enough scroll: the lifted page falls back.
        dropWheelHint() {
            const flight = this.flights.get(this.wheel.hint);
            this.wheel.hint = null;
            if (!flight) return false;
            flight.interactive = false;
            flight.fromLocal = flight.local;
            flight.toLocal = 0;
            flight.start = performance.now();
            flight.duration = FALL_MS * (0.6 + flight.local / WHEEL_HINT_LIFT * 0.4);
            flight.ease = fallBack;
            this.flightTarget = this.spread;
            this.requestTick();
            return true;
        }

        endWheelGesture() {
            const wheel = this.wheel;
            const fellBack = this.dropWheelHint();
            if (fellBack && wheel.pages === 0) this.showHint('scroll');
            Object.assign(wheel, { direction: 0, amount: 0, pages: 0, spent: false, last: 0 });
        }

        canScroll(element, deltaY) {
            if (deltaY > 0) return element.scrollTop + element.clientHeight < element.scrollHeight - 1;
            if (deltaY < 0) return element.scrollTop > 0;
            return false;
        }

        dragStart(event) {
            this.keyboardTurn = false;
            if (event.pointerType === 'mouse' || !event.isPrimary || this.rifflePrep || this.flightTarget !== null) return;
            if (event.target.closest('a, button, .page-body--scroll')) return;
            this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: null, direction: 0, leaf: -1, samples: [] };
        }

        dragMove(event) {
            const drag = this.drag;
            if (!drag || event.pointerId !== drag.id) return;
            const dx = event.clientX - drag.x;
            const dy = event.clientY - drag.y;

            if (!drag.axis) {
                if (Math.hypot(dx, dy) < 10) return;
                drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
                // Swiping left or up turns forward, like reading on.
                drag.direction = (drag.axis === 'x' ? -dx : -dy) > 0 ? 1 : -1;
                const target = this.spread + drag.direction;
                if (target < 0 || target > this.maxProgress || this.rifflePrep || this.flightTarget !== null) {
                    this.drag = null;
                    return;
                }
                drag.leaf = drag.direction > 0 ? this.spread : this.spread - 1;
                if (drag.leaf === 0 && drag.direction > 0) this.unlock();
                this.flightTarget = target;
                this.prepareTurn([drag.leaf], target);
                const board = this.isBoard(drag.leaf);
                this.flights.set(drag.leaf, {
                    interactive: true,
                    fromAngle: this.angles[drag.leaf],
                    toAngle: drag.direction > 0 ? -180 : 0,
                    fromLocal: 0,
                    toLocal: 1,
                    local: 0,
                    start: 0,
                    delay: 0,
                    duration: 1,
                    ease: easeOutCubic,
                    bend: board ? 0 : drag.direction * BEND[this.bendMode],
                    bendAngle: 0
                });
                if (!board) this.addFlap(this.leafEls[drag.leaf], STRIPS[this.bendMode]);
                try { this.stage.setPointerCapture(event.pointerId); } catch (error) { /* not capturable */ }
                this.requestTick();
            }

            const distance = (drag.axis === 'x' ? -dx : -dy) * drag.direction;
            const span = this.layout.pageW * (drag.axis === 'x' ? 0.9 : 0.75);
            const flight = this.flights.get(drag.leaf);
            if (flight) flight.local = clamp(distance / span, 0, 1);
            drag.samples.push({ t: event.timeStamp, d: distance });
            if (drag.samples.length > 6) drag.samples.shift();
        }

        // On release the page completes the turn or falls back, depending on distance and speed.
        dragEnd(event) {
            const drag = this.drag;
            if (!drag || event.pointerId !== drag.id) return;
            this.drag = null;
            const flight = this.flights.get(drag.leaf);
            if (!flight) return;

            const first = drag.samples[0] || { t: 0, d: 0 };
            const last = drag.samples[drag.samples.length - 1] || first;
            const velocity = (last.d - first.d) / Math.max(1, last.t - first.t); // px per ms, in the turning direction
            const complete = event.type !== 'pointercancel' && (flight.local > 0.33 || (velocity > 0.35 && flight.local > 0.04));

            flight.interactive = false;
            flight.fromLocal = flight.local;
            flight.toLocal = complete ? 1 : 0;
            flight.start = performance.now();
            flight.duration = 160 + (complete ? 1 - flight.local : flight.local) * PAGE_TURN_MS * 0.7;
            flight.ease = easeOutCubic;
            this.flightTarget = complete ? this.spread + drag.direction : this.spread;
            this.requestTick();
        }

        handleKey(event) {
            if (window.Portfolio.leavingForCV) return;
            if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey
                || event.target.closest?.('input, textarea, select, [contenteditable]')) return;
            if (!event.repeat) this.handleEggKey(event.key);
            if (event.key === 'Tab') this.showHint('keys');
            const onControl = event.target.closest('button, a, input, textarea');
            const keys = {
                ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': onControl ? 0 : 1,
                ArrowLeft: -1, ArrowUp: -1, PageUp: -1
            };
            if (keys[event.key]) {
                event.preventDefault();
                this.keyboardTurn = true;
                this.turn(keys[event.key]);
            } else if (event.key === 'Home' || event.key === 'End') {
                event.preventDefault();
                this.keyboardTurn = true;
                this.goTo(event.key === 'Home' ? 0 : this.maxProgress);
            }
        }

        handleEggKey(key) {
            const now = performance.now();
            if (now - this.lastEggKey > 3000) {
                this.konami = 0;
                this.spellKeys = '';
            }
            this.lastEggKey = now;
            key = key.length === 1 ? key.toLowerCase() : key;
            if (key === KONAMI[this.konami]) {
                this.konami++;
                if (this.konami === KONAMI.length) {
                    this.konami = 0;
                    this.spellKeys = '';
                    motion.phoenixFeather(this.spellLayer, this.bookEl);
                    return;
                }
            } else {
                this.konami = key === KONAMI[0] ? (this.konami === 2 ? 2 : 1) : 0;
            }

            this.spellKeys = /^[a-z]$/.test(key) ? (this.spellKeys + key).slice(-5) : '';
            const spell = ['lumos', 'nox', 'accio'].find(word => this.spellKeys.endsWith(word));
            if (!spell) return;
            this.spellKeys = '';
            if (spell !== 'accio') {
                this.lightSpell = spell;
                this.backdrop.dataset.lightSpell = spell;
            }
            window.Portfolio.scene?.typedSpell(spell);
        }

        noteActivity() {
            this.lastActivity = performance.now();
            if (this.idle) {
                this.idle = false;
                walkers.setIdle(false);
            }
            if (this.idleTimer) return;
            const check = () => {
                this.idleTimer = null;
                if (document.hidden) return;
                const remaining = IDLE_MS - (performance.now() - this.lastActivity);
                if (remaining > 0) this.idleTimer = setTimeout(check, remaining);
                else {
                    this.idle = true;
                    walkers.setIdle(true);
                }
            };
            this.idleTimer = setTimeout(check, IDLE_MS);
        }

        recordRoll() {
            if (this.rolls >= 10) return;
            this.rolls++;
            try { localStorage.setItem(ROLLS_KEY, String(this.rolls)); } catch { /* session only */ }
            if (this.rolls === 10) {
                this.bookEl.querySelector('.colophon-achievement')?.classList.remove('is-locked');
            }
        }

        // After a keyboard turn, focus moves to the new page so reading continues there
        // (focus would otherwise stay on a page that has turned out of sight).
        focusSpread() {
            const index = this.visiblePages(this.spread)[0];
            const target = index === undefined ? this.bookEl : this.pageEl(index)?.querySelector('.page-body');
            if (!target) return;
            target.tabIndex = -1;
            target.focus({ preventScroll: true });
        }

        // One-time notes: the keyboard controls (first Tab press) and how far to scroll
        // (the first time a small scroll lifts a page and lets it fall back).
        showHint(kind) {
            const HINTS = {
                keys: '<kbd>&larr;</kbd><kbd>&rarr;</kbd> turn pages (press again to turn more)<span class="dot" aria-hidden="true">&middot;</span><kbd>Home</kbd><kbd>End</kbd> covers',
                scroll: 'Keep scrolling to turn the page &mdash; three notches each'
            };
            this.hintsShown = this.hintsShown || {};
            if (this.hintsShown[kind]) return;
            this.hintsShown[kind] = true;
            try {
                if (localStorage.getItem(`grimoire-hint-${kind}`)) return;
                localStorage.setItem(`grimoire-hint-${kind}`, '1');
            } catch (error) { /* storage unavailable: show it this time only */ }
            this.stage.querySelector('.key-hint')?.remove();
            const hint = document.createElement('div');
            hint.className = 'key-hint';
            hint.setAttribute('role', 'status');
            hint.innerHTML = HINTS[kind];
            this.stage.appendChild(hint);
            requestAnimationFrame(() => hint.classList.add('is-shown'));
            setTimeout(() => {
                hint.classList.remove('is-shown');
                setTimeout(() => hint.remove(), 600);
            }, 6500);
        }

        handleClick(event) {
            this.keyboardTurn = false;
            const target = event.target.closest('[data-project-id], [data-turn], [data-goto-chapter], [data-tab], [data-action]');
            if (!target) return;
            const chapterId = target.dataset.tab || target.dataset.gotoChapter;
            if (chapterId) {
                event.preventDefault();
                // The link names where we're going, so the URL follows it (even on a shared spread).
                this.castTo(target, this.progressForChapter(chapterId), { hash: `#${chapterId}` });
            } else if (target.dataset.projectId) {
                this.openQuest(target.dataset.projectId, target);
            } else if (target.dataset.turn) {
                this.turn(target.dataset.turn === 'next' ? 1 : -1);
            } else {
                const action = target.dataset.action;
                if (action === 'open') this.unbuckle(target);
                else if (action === 'restart') this.castTo(target, 0);
                else if (action === 'send-raven') this.sendRaven(target);
                else if (action === 'retry-projects') this.retryProjects();
            }
        }

        // Rebuild for a new screen size, staying on the same chapter.
        rebuild() {
            const pages = this.visiblePages(this.flightTarget ?? this.spread).map(index => this.pages[index]);
            const chapterId = pages.reverse().find(page => page && page.kind === 'chapter')?.chapterId;
            const atStart = (this.flightTarget ?? this.spread) === 0;
            this.build();
            if (atStart) this.goTo(0, { instant: true });
            else if (chapterId) this.goTo(this.progressForChapter(chapterId), { instant: true });
        }

        async retryProjects() {
            await this.loadProjects();
            this.rebuild();
        }

        // ---------- routing ----------

        // The URL can name a chapter or the front matter that the CV returns to.
        route({ initial = false } = {}) {
            const hash = decodeURIComponent(location.hash.slice(1));
            const front = hash === 'title' || hash === 'contents' ? this.pages.findIndex(page => page.kind === hash) : -1;
            const target = front >= 0 ? this.progressForPage(front) : hash ? this.progressForChapter(hash) : null;
            if (initial) this.goTo(target ?? 0, { instant: true });
            else if (target !== null) this.goTo(target);
        }

        // ---------- quests ----------

        // Every control that jumps somewhere (contents, thumb index, View project, the clasp,
        // the colophon links) does it the same way: the wand touches it, says "Aperio" (the clasp:
        // "Alohomora"), and the book turns there. `hash` (replaced, or pushed with `push`) names the destination.
        async castTo(origin, target, { hash = null, push = false, seal = false, before = null, word = 'Aperio' } = {}) {
            if (target === null || this.casting) return;
            if (!util.calmEffects() && origin) {
                this.casting = true;
                if (this.prepareRiffle && Math.abs(target - this.spread) > 1) {
                    this.prepareRiffle(this.riffleLeaves(target).leaves, this.spread, target)?.catch(() => {});
                }
                if (seal) await motion.breakSeal(origin);
                // The wand comes from whichever side has room.
                const rect = origin.getBoundingClientRect();
                const mirror = rect.left + rect.width / 2 > window.innerWidth * 0.62;
                await motion.castSpell(this.spellLayer, origin, word, { mirror });
                this.casting = false;
            }
            if (before) await before();
            if (hash) {
                if (push) history.pushState(null, '', hash);
                else history.replaceState(history.state, '', hash);
            }
            this.goTo(target);
        }

        // ---------- quests ----------

        // "View project": the seal cracks, the wand flicks, and the book turns to the quest
        // (a history entry, so the browser's Back button returns to the Quest Log).
        async openQuest(projectId, origin) {
            await this.castTo(origin, this.progressForChapter(`project/${projectId}`), {
                hash: `#project/${encodeURIComponent(projectId)}`, push: true, seal: true
            });
            if (origin) setTimeout(() => motion.mendSeal(origin), 1600);
        }

        // The book is opening from closed, however it was asked to (keys, wheel, a drag; the
        // clasp itself goes through unbuckle): the clasp unlocks ("Alohomora", a few sparks) and
        // lifts off. Returns whether it just unlocked (so a turn can wait for it).
        unlock() {
            const clasp = this.bookEl.querySelector('.clasp');
            if (!clasp || clasp.classList.contains('is-unbuckling') || util.calmEffects()) return false;
            clasp.classList.add('is-unbuckling');
            motion.speak(this.spellLayer, clasp, 'Alohomora');
            setTimeout(() => clasp.classList.remove('is-unbuckling'), 1400);
            return true;
        }

        // Unlocking the clasp ("Alohomora"): it lifts off before the cover swings open.
        async unbuckle(clasp) {
            await this.castTo(clasp, 1, {
                word: 'Alohomora',
                before: async () => {
                    if (util.calmEffects()) return;
                    clasp.classList.add('is-unbuckling');
                    await motion.wait(document.documentElement.classList.contains('gl-active') ? 440 : 260); // (the scene's strap tucks away first)
                }
            });
            setTimeout(() => clasp.classList.remove('is-unbuckling'), 1200);
        }

        // ---------- contact ----------

        // Copies the address; a raven seals the letter and flies off with it.
        async sendRaven(button) {
            const status = button.parentElement.querySelector('.copy-status');
            const copied = await util.copyText(this.profile.contact.email);
            status.textContent = copied ? 'Address copied. The raven is on its way!' : 'Copy the address from the link above.';
            clearTimeout(this.copyTimeout);
            this.copyTimeout = setTimeout(() => { status.textContent = ''; }, 4000);
            if (copied) motion.sendRaven(this.spellLayer, button);
        }
    }

    window.Portfolio.Book = Book;
})();
