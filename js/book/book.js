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

    const { util, data, markdown, content, art, paginate, motion } = window.Portfolio;
    const { escapeHtml: esc } = util;

    const BOARD_OVERHANG = 10;
    const FONT_FACES = [
        '400 17px "EB Garamond"', 'italic 400 17px "EB Garamond"', '600 17px "EB Garamond"',
        '400 16px Cinzel', '700 16px Cinzel', '700 30px "Cinzel Decorative"', '64px "Photograph Signature"'
    ];

    // Turning feel.
    const PAGE_TURN_MS = 950;   // one paper page
    const BOARD_TURN_MS = 1150; // covers are heavier
    const JUMP_TURN_MS = 720;   // each page of a multi-page jump
    const LIFT = 16;            // px the page rises toward the reader mid-turn
    // A turning page is made of hinged strips; each joint bends a share of the total curve,
    // more toward the free edge, so the paper curls smoothly instead of creasing.
    const BEND = { spread: 50, single: 34, jump: 30 };       // total curve, degrees
    const STRIPS = { spread: 4, single: 3, jump: 2 };
    const JOINT_WEIGHTS = { 2: [1], 3: [0.4, 0.6], 4: [0.22, 0.33, 0.45] };

    const STACK_MAX = 8; // px of page edges visible beside the open book
    // A small doodle in the margin of each chapter's first page.
    const DOODLES = { about: 'quill', skills: 'potion', notes: 'candle', journey: 'compass', contact: 'stars' };

    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const easeOutCubic = t => 1 - Math.pow(1 - t, 3);

    class Book {
        constructor(root, { profile }) {
            this.root = root;
            this.profile = profile;
            this.projects = { state: 'loading', list: [] };
            this.spread = 0;
            this.angles = [];
            this.flights = new Map(); // leaf index -> animation state
            this.flightTarget = null; // spread being turned to
            this.pending = null;      // one queued target while a turn is running
            this.frame = null;
            this.drag = null;
            this.wheel = { last: 0, magnitude: 0, total: 0, armed: true };
            this.readmes = {};
            this.casting = false;      // a wand spell is playing
            this.focusAfterLanding = null;
        }

        async start() {
            art.install();
            this.root.innerHTML = `
                <div class="book-stage">
                    <div class="book" role="region" aria-roledescription="book" aria-label="The Grimoire of ${esc(this.profile.name)}"></div>
                    ${motion.dust()}
                    <div class="spell-layer" aria-hidden="true"></div>
                </div>`;
            this.stage = this.root.querySelector('.book-stage');
            this.bookEl = this.root.querySelector('.book');
            this.spellLayer = this.root.querySelector('.spell-layer');
            motion.createBackdrop(this.root);
            motion.bindCandlelight(this.bookEl);
            // Pages ink in the first time they are opened (not after a resize rebuild).
            this.inkEnabled = !util.prefersReducedMotion();

            await Promise.all([this.loadFonts(), this.loadProjects()]);
            this.build();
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
            let pageH = Math.min(vh - 72, 780);
            const pageW = Math.min((vw - 72) / 2, pageH / 1.38);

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
            this.cancelFlights();
            const layout = (this.layout = this.computeLayout());
            const spread = layout.mode === 'spread';
            this.bendMode = layout.mode;
            this.stage.classList.toggle('is-spread', spread);
            this.stage.classList.toggle('is-single', !spread);
            this.stage.style.setProperty('--page-w', `${layout.pageW}px`);
            this.stage.style.setProperty('--page-h', `${layout.pageH}px`);
            this.stage.style.setProperty('--board', `${spread ? BOARD_OVERHANG : 0}px`);

            // Content pages, measured at the current page size.
            this.chapters = content.buildChapters(this.profile, this.projects, this.readmes);
            const chapterPages = paginate(this.stage, this.chapters);
            const firstPageOf = {};
            chapterPages.forEach((page, index) => {
                page.folio = index + 1;
                if (page.isChapterStart) firstPageOf[page.chapterId] = page.folio;
            });
            this.pages = [
                { kind: 'title', html: content.titlePage(this.profile) },
                { kind: 'contents', html: content.contentsPage(this.chapters, firstPageOf) },
                ...chapterPages.map(page => ({ kind: 'chapter', ...page })),
                { kind: 'colophon', html: content.colophon(this.profile) }
            ];

            // Leaves.
            const leaves = [];
            if (spread) {
                leaves.push({ board: true, front: content.cover(this.profile), back: content.endpaper() });
                for (let i = 0; i < this.pages.length; i += 2) {
                    leaves.push({
                        front: this.pageFace(i, 'right'),
                        back: i + 1 < this.pages.length ? this.pageFace(i + 1, 'left') : this.blankFace('left')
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
                    <div class="face face--front">${leaf.front}</div>
                    ${leaf.back ? `<div class="face face--back">${leaf.back}</div>` : ''}
                </div>`).join('') + `
                <div class="stack stack--left" aria-hidden="true"></div>
                <div class="stack stack--right" aria-hidden="true"></div>
                <div class="turn-shadow turn-shadow--left" aria-hidden="true"></div>
                <div class="turn-shadow turn-shadow--right" aria-hidden="true"></div>
                <div class="opening-glow" aria-hidden="true"></div>
                <div class="candlelight" aria-hidden="true"></div>`;
            this.leafEls = Array.from(this.bookEl.querySelectorAll('.leaf'));
            this.overlays = Array.from(this.bookEl.querySelectorAll('.turn-shadow, .opening-glow'));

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
            if (isChapter && page.chapterId === 'projects') margin = `<div class="marginalia marginalia--${outer}">${art.footprints()}</div>`;
            else if (isChapter && page.isChapterStart && DOODLES[page.chapterId]) margin = `<div class="marginalia marginalia--${outer}">${art.doodle(DOODLES[page.chapterId])}</div>`;
            const ink = this.inkEnabled ? ' awaits-ink' : '';

            return `
                <div class="page page--${page.kind}${page.quest ? ' page--quest' : ''} page--${side}${ink}" data-page-index="${index}">
                    ${margin}
                    <div class="page-inner">
                        <div class="page-running">${esc(running)}</div>
                        <div class="page-body${page.overflows ? ' page-body--scroll' : ''}">${page.html}</div>
                        <div class="page-folio">${isChapter ? page.folio : ''}</div>
                    </div>
                    ${corners}
                </div>`;
        }

        blankFace(side) {
            return `<div class="page page--blank page--${side}"><div class="page-inner"></div></div>`;
        }

        // ---------- turning: state ----------

        resetAngles() {
            this.angles = this.leafEls.map((_, j) => (j < this.spread ? -180 : 0));
        }

        isBoard(j) {
            return this.leafEls[j].classList.contains('leaf--board');
        }

        pageEl(index) {
            return this.bookEl.querySelector(`.leaf [data-page-index="${index}"]`);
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
            if (target !== this.spread) this.startFlight(target);
        }

        // One page forward or back. During a turn, at most one more page is queued.
        turn(direction) {
            if (this.flightTarget !== null) {
                const next = clamp(this.flightTarget + direction, 0, this.maxProgress);
                this.pending = next === this.flightTarget ? null : next;
                return;
            }
            this.goTo(this.spread + direction);
        }

        startFlight(target) {
            const from = this.spread;
            const direction = Math.sign(target - from);
            const count = Math.abs(target - from);
            const leaves = Array.from({ length: count }, (_, k) => (direction > 0 ? from + k : from - 1 - k));
            const jump = count > 1;
            const stagger = jump ? Math.min(110, 650 / count) : 0;
            const now = performance.now();

            this.flightTarget = target;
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
                    bendAngle: 0
                });
                if (!board) this.addFlap(this.leafEls[j], STRIPS[jump ? 'jump' : this.bendMode]);
            });
            this.requestTick();
        }

        // Pages flying past appear as they are; pages waiting underneath ink as they're revealed.
        prepareTurn(flyingLeaves, target) {
            flyingLeaves.forEach(j => this.leafEls[j].querySelectorAll('.awaits-ink').forEach(page => page.classList.remove('awaits-ink')));
            this.visiblePages(target).forEach(index => motion.inkPage(this.pageEl(index)));
        }

        requestTick() {
            if (!this.frame) this.frame = requestAnimationFrame(time => this.tick(time));
        }

        tick(now) {
            this.frame = null;
            let running = false;
            this.flights.forEach((flight, j) => {
                if (flight.interactive) {
                    running = true;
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
            this.render();
            if (running) this.requestTick();
            else this.finishFlight();
        }

        finishFlight() {
            this.flights.forEach((flight, j) => {
                this.angles[j] = flight.toLocal === 1 ? flight.toAngle : flight.fromAngle;
                this.removeFlap(this.leafEls[j]);
            });
            this.flights.clear();
            const landed = this.flightTarget ?? this.spread;
            this.flightTarget = null;
            this.spread = landed;
            this.render();
            this.onSpreadChange();
            if (this.focusAfterLanding && this.pending === null) {
                this.root.querySelector(`.leaf [data-project-id="${CSS.escape(this.focusAfterLanding)}"]`)?.focus({ preventScroll: true });
                this.focusAfterLanding = null;
            }
            if (this.pending !== null) {
                const next = this.pending;
                this.pending = null;
                if (next !== this.spread) this.goTo(next);
            }
        }

        cancelFlights() {
            if (this.frame) cancelAnimationFrame(this.frame);
            this.frame = null;
            this.flights.forEach((_, j) => this.removeFlap(this.leafEls[j]));
            this.flights.clear();
            this.flightTarget = null;
            this.pending = null;
            this.drag = null;
        }

        // ---------- turning: bending paper ----------

        // While a paper leaf turns it is split into hinged strips: the original faces keep the
        // strip at the spine, and each further strip is a copy of the page ("flap") nested in the
        // previous one, so every joint can bend a little and the page curls smoothly.
        addFlap(leaf, strips) {
            if (leaf.flaps) return;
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
                flap.innerHTML = `<div class="flap-face flap-face--front"><div class="flap-clip" style="left:${frontShift}">${front.innerHTML}</div></div>${
                    back ? `<div class="flap-face flap-face--back"><div class="flap-clip" style="left:${backShift}">${back.innerHTML}</div></div>` : ''}`;
                parent.appendChild(flap);
                this.cleanCopy(flap, [front, back]);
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
                flap.style.transform = `rotateY(${joint.toFixed(2)}deg)`;
                angles.push(angles[k] + joint);
            });
            const dark = angles.map(a => 0.5 * (1 - Math.abs(Math.cos(a * Math.PI / 180))));
            const at = i => (i <= 0 ? dark[0] : i >= dark.length ? dark[dark.length - 1] : (dark[i - 1] + dark[i]) / 2);
            const strips = [leaf, ...flaps];
            strips.forEach((strip, i) => {
                strip.style.setProperty('--shade-a', at(i).toFixed(3));
                strip.style.setProperty('--shade-b', at(i + 1).toFixed(3));
            });
        }

        // Copies of pages must look exactly like the originals (same scroll, no replayed ink)
        // and must not be found or focused as real pages.
        cleanCopy(copy, originals, side = null) {
            copy.querySelectorAll('.awaits-ink, .is-inking').forEach(el => el.classList.remove('awaits-ink', 'is-inking'));
            if (side) {
                // A page copied onto the other side of a leaf is mirrored like a real page would be.
                copy.querySelectorAll(':scope > .page').forEach(page => {
                    page.classList.remove('page--left', 'page--right', 'page--single');
                    page.classList.add(`page--${side}`);
                });
            }
            copy.querySelectorAll('[data-page-index]').forEach(el => el.removeAttribute('data-page-index'));
            copy.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
            const originalScrollers = originals.filter(Boolean).flatMap(el => Array.from(el.querySelectorAll('.page-body--scroll')));
            copy.querySelectorAll('.page-body--scroll').forEach((scroller, i) => {
                if (originalScrollers[i]) scroller.scrollTop = originalScrollers[i].scrollTop;
            });
        }

        // ---------- turning: drawing ----------

        render() {
            const { pageW, mode } = this.layout;
            const count = this.leafEls.length;
            let p = 0;
            let shadeRight = 0;
            let shadeLeft = 0;

            this.leafEls.forEach((leaf, j) => {
                const angle = this.angles[j];
                const turned = clamp(-angle / 180, 0, 1);
                const flight = this.flights.get(j);
                const lift = flight ? Math.sin(turned * Math.PI) : 0;
                p += turned;

                // Lift first (toward the reader), then rotate, so the page never leaves the spine.
                leaf.style.transform = `${lift ? `translateZ(${(lift * LIFT).toFixed(1)}px) ` : ''}rotateY(${angle.toFixed(2)}deg)`;
                // Right-hand leaves: lower index on top. Left-hand: higher index on top. Turning leaves above both.
                leaf.style.zIndex = (angle > -90 ? count - j : count + j) + (flight ? count * 2 : 0);
                // Only leaves near the open spread (or turning) are drawn; boards always are.
                const near = Math.abs(j - this.spread) <= 1 || (this.flightTarget !== null && Math.abs(j - this.flightTarget) <= 1);
                leaf.style.visibility = flight || near || leaf.classList.contains('leaf--board') ? '' : 'hidden';
                leaf.style.setProperty('--turn', turned.toFixed(3));

                if (flight) {
                    if (leaf.flaps) this.bendStrips(leaf, angle, flight.bendAngle);
                    if (lift > Math.max(shadeLeft, shadeRight)) {
                        shadeRight = turned < 0.5 ? lift : 0;
                        shadeLeft = turned >= 0.5 ? lift : 0;
                    }
                }
            });

            // A closed book is centered on its cover (start) or back cover (end).
            const open = clamp(-this.angles[0] / 180, 0, 1);
            const closing = mode === 'spread' ? clamp(-this.angles[count - 1] / 180, 0, 1) : 0;
            const shift = mode === 'spread' ? (closing - (1 - open)) * pageW / 2 : 0;
            this.bookEl.style.transform = `translateX(${shift.toFixed(1)}px)`;
            this.stage.style.setProperty('--open', open.toFixed(3));

            // Light from inside while the cover opens; shadow cast by a turning page.
            const reduced = util.prefersReducedMotion();
            this.stage.style.setProperty('--glow', (reduced ? 0 : Math.sin(open * Math.PI)).toFixed(3));
            this.bookEl.style.setProperty('--shade-right', shadeRight.toFixed(3));
            this.bookEl.style.setProperty('--shade-left', shadeLeft.toFixed(3));
            this.overlays.forEach(overlay => { overlay.style.zIndex = count * 2; });

            // Page edges: the read pages pile up on the left, the rest on the right.
            const read = clamp((p - 1) / Math.max(1, this.maxProgress - 2), 0, 1);
            this.bookEl.style.setProperty('--stack-left', `${(read * STACK_MAX).toFixed(1)}px`);
            this.bookEl.style.setProperty('--stack-right', `${((1 - read) * STACK_MAX).toFixed(1)}px`);
            // A stack only shows on a side that actually holds pages.
            this.bookEl.style.setProperty('--stack-left-on', p >= 0.999 ? '1' : '0');
            this.bookEl.style.setProperty('--stack-right-on', mode === 'single' || p <= this.maxProgress - 0.999 ? '1' : '0');
            this.root.style.setProperty('--p', p.toFixed(3));
        }

        onSpreadChange() {
            // Before the first routing the URL still holds the requested chapter.
            if (!this.routed) return;
            const chapterPage = this.visiblePages(this.spread)
                .map(index => this.pages[index])
                .reverse()
                .find(page => page && page.kind === 'chapter');
            const hash = chapterPage ? `#${chapterPage.chapterId}` : '';
            if (decodeURIComponent(location.hash) !== hash) {
                history.replaceState(history.state, '', hash || location.pathname + location.search);
            }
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

        // Scrolling is an intent: one deliberate wheel or trackpad gesture turns one page.
        // Trackpad momentum (a stream of shrinking events) doesn't turn more pages.
        handleWheel(event) {
            if (event.ctrlKey) return; // pinch-zoom on trackpads
            const scroller = event.target.closest?.('.page-body--scroll');
            if (scroller && this.canScroll(scroller, event.deltaY)) return; // let a long page scroll
            event.preventDefault();

            const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
            const delta = (Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX) * unit;
            const magnitude = Math.abs(delta);
            const now = performance.now();
            const gap = now - this.wheel.last;
            const newGesture = gap > 200
                || magnitude > this.wheel.magnitude * 1.8 + 6 // a new swipe, not decaying momentum
                || (magnitude >= 50 && gap > 45); // separate mouse-wheel notches (trackpads send every ~16 ms)
            if (newGesture) {
                this.wheel.armed = true;
                this.wheel.total = 0;
            }
            this.wheel.last = now;
            this.wheel.magnitude = magnitude;
            if (!this.wheel.armed) return;

            this.wheel.total += delta;
            if (Math.abs(this.wheel.total) >= 24) {
                this.wheel.armed = false;
                this.turn(Math.sign(this.wheel.total));
            }
        }

        canScroll(element, deltaY) {
            if (deltaY > 0) return element.scrollTop + element.clientHeight < element.scrollHeight - 1;
            if (deltaY < 0) return element.scrollTop > 0;
            return false;
        }

        dragStart(event) {
            if (event.pointerType === 'mouse' || !event.isPrimary || this.flightTarget !== null) return;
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
                if (target < 0 || target > this.maxProgress || this.flightTarget !== null) {
                    this.drag = null;
                    return;
                }
                drag.leaf = drag.direction > 0 ? this.spread : this.spread - 1;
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
            if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key === 'Escape' && this.currentQuest()) {
                event.preventDefault();
                this.returnToQuestLog();
                return;
            }
            const onControl = event.target.closest('button, a, input, textarea');
            const keys = {
                ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': onControl ? 0 : 1,
                ArrowLeft: -1, ArrowUp: -1, PageUp: -1
            };
            if (keys[event.key]) {
                event.preventDefault();
                this.turn(keys[event.key]);
            } else if (event.key === 'Home' || event.key === 'End') {
                event.preventDefault();
                this.goTo(event.key === 'Home' ? 0 : this.maxProgress);
            }
        }

        handleClick(event) {
            const target = event.target.closest('[data-project-id], [data-turn], [data-goto-chapter], [data-action]');
            if (!target) return;

            if (target.dataset.projectId) {
                this.openQuest(target.dataset.projectId, target);
            } else if (target.dataset.turn) {
                this.turn(target.dataset.turn === 'next' ? 1 : -1);
            } else if (target.dataset.gotoChapter) {
                event.preventDefault();
                this.goTo(this.progressForChapter(target.dataset.gotoChapter));
            } else {
                const action = target.dataset.action;
                if (action === 'open') this.unbuckle(target);
                else if (action === 'restart') this.goTo(0);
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

        // #about, #skills… open the book at a chapter; #project/<id> opens a project.
        // Also runs on Back/Forward: the book turns to the chapter or quest in the URL.
        route({ initial = false } = {}) {
            const hash = decodeURIComponent(location.hash.slice(1));
            const target = hash ? this.progressForChapter(hash) : null;
            if (initial) this.goTo(target ?? 0, { instant: true });
            else if (target !== null) this.goTo(target);
        }

        // ---------- quests ----------

        // The quest showing on the open spread (right page first), if any.
        currentQuest() {
            if (this.flightTarget !== null) return null;
            const page = this.visiblePages(this.spread).map(index => this.pages[index]).reverse().find(p => p && p.quest);
            return page ? page.chapterId.slice('project/'.length) : null;
        }

        // The spread whose Quest Log page lists this quest's card.
        cardSpread(projectId) {
            const index = this.pages.findIndex(page => page.chapterId === 'projects' && page.html.includes(`data-project-id="${projectId}"`));
            return index === -1 ? this.progressForChapter('projects') : this.progressForPage(index);
        }

        // "View project": the seal cracks, the wand flicks, and the book turns to the quest.
        async openQuest(projectId, origin) {
            const target = this.progressForChapter(`project/${projectId}`);
            if (target === null || this.casting) return;
            if (!util.prefersReducedMotion() && origin) {
                this.casting = true;
                await motion.breakSeal(origin);
                await motion.castSpell(this.spellLayer, origin, 'Aperio');
                this.casting = false;
            }
            // A history entry, so the browser's Back button returns to the Quest Log.
            history.pushState(null, '', `#project/${encodeURIComponent(projectId)}`);
            this.goTo(target);
            if (origin) setTimeout(() => motion.mendSeal(origin), 1600);
        }

        // Esc on a quest: back to the Quest Log page that lists it (the browser's Back does too).
        returnToQuestLog() {
            const projectId = this.currentQuest();
            if (!projectId || this.casting) return;
            this.focusAfterLanding = projectId;
            this.goTo(this.cardSpread(projectId));
        }

        // The clasp lifts off before the cover swings open.
        async unbuckle(clasp) {
            if (!util.prefersReducedMotion()) {
                clasp.classList.add('is-unbuckling');
                await motion.wait(260);
            }
            this.goTo(1);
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
