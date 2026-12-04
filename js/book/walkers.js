// Footsteps of unseen walkers wandering over the pages.
//
// Walkers come over time while a page is on show (none the moment it opens; the first one to
// five seconds later, then more now and then, at most three at once on the pages on show
// together); each starts at an edge or
// simply somewhere on the page, wanders with no set
// route (a heading that drifts and curves, a pause now and then, turning back before an edge:
// they never leave the page) and leaves alternating footprints that fade behind it, until it
// stops.
//
// Walkers only walk on pages that are on show or turning (`track`): a page that turns away
// keeps walking until the paper covers it, and freezes until it's seen again. The prints are
// drawn on a canvas inside the page (the HTML book); the WebGL scene draws the same prints,
// from `prints(page)`, on its 3D pages while they turn, so they carry on there unbroken.
// Nothing walks when the visitor prefers reduced motion, nor in soft quality.
(() => {
    const { util, art } = window.Portfolio;

    const PRINT = { w: 7, h: 13.3 };  // px, a footprint (the art's 10 × 19 box)
    const INK = [92, 62, 34];         // sepia, like old ink
    const LIFE = 7;                   // s a print stays
    const STEP = [0.36, 0.5];         // s between steps
    const STRIDE = [13, 18];          // px per step
    const GAIT = 3.6;                 // px either side of the path
    const MARGIN = 14;                // px a walker keeps from the page's edges
    const MAX_WALKERS = 3;            // at once, on all the pages on show together

    // The footprint, drawn once (toes up); the scene uses the same image.
    const sprite = document.createElement('canvas');
    sprite.width = 40;
    sprite.height = 76;
    {
        const g = sprite.getContext('2d');
        g.scale(sprite.width / 10, sprite.height / 19);
        g.fillStyle = `rgb(${INK.join(',')})`;
        g.fill(new Path2D(art.footprintPath));
    }

    const random = (a, b) => a + Math.random() * (b - a);
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

    const states = new WeakMap();
    let tracked = new Set();
    let frame = null;
    let last = 0;
    let idle = false;

    // Walkers come over time while a page is on show: the first a while after it opens, then
    // more now and then, never more than MAX_WALKERS at once; each walks a while and stops.
    const nextArrival = state => state.clock + (idle ? random(0.9, 2) : state.walkers.length ? random(3, 10) : random(1.5, 7));

    function stateOf(page) {
        let state = states.get(page);
        if (!state) {
            state = { clock: 0, walkers: [], prints: [], next: random(1, 5), canvas: null, drawn: false };
            states.set(page, state);
        }
        return state;
    }

    // Just inside an edge, heading in, or anywhere, heading anywhere. It walks a while (a
    // number of steps) and then stops there; its prints fade behind it.
    function spawn(page, state, idleOnly) {
        const w = page.offsetWidth;
        const h = page.offsetHeight;
        let x, y, heading;
        if (Math.random() < 0.55) {
            const edge = Math.floor(Math.random() * 4);
            x = edge === 0 ? MARGIN : edge === 1 ? w - MARGIN : random(0.15, 0.85) * w;
            y = edge === 2 ? MARGIN : edge === 3 ? h - MARGIN : random(0.15, 0.85) * h;
            heading = Math.atan2(h / 2 - y, w / 2 - x) + gauss() * 0.6;
        } else {
            x = random(0.15, 0.85) * w;
            y = random(0.12, 0.88) * h;
            heading = Math.random() * Math.PI * 2;
        }
        state.walkers.push({ x, y, heading, turn: gauss() * 0.15, foot: Math.random() < 0.5 ? 1 : -1, steps: Math.round(random(18, 70)), next: state.clock + random(0.1, 0.4), idleOnly });
    }

    function stepWalker(page, state, walker) {
        const w = page.offsetWidth;
        const h = page.offsetHeight;
        // A heading that drifts and curves (its own turn rate wanders too)...
        walker.turn = Math.max(-0.35, Math.min(0.35, walker.turn + gauss() * 0.1));
        walker.heading += walker.turn + gauss() * 0.16;
        const stride = random(STRIDE[0], STRIDE[1]);
        // ...and that turns back toward the middle before it would step off the page.
        for (let tries = 0; tries < 8; tries++) {
            const nx = walker.x + Math.cos(walker.heading) * stride;
            const ny = walker.y + Math.sin(walker.heading) * stride;
            if (nx > MARGIN && nx < w - MARGIN && ny > MARGIN && ny < h - MARGIN) break;
            const home = Math.atan2(h / 2 - walker.y, w / 2 - walker.x);
            const away = Math.atan2(Math.sin(home - walker.heading), Math.cos(home - walker.heading));
            walker.heading += Math.sign(away || 1) * 0.5;
            walker.turn = Math.sign(away || 1) * 0.2;
        }
        walker.x = Math.max(MARGIN, Math.min(w - MARGIN, walker.x + Math.cos(walker.heading) * stride));
        walker.y = Math.max(MARGIN, Math.min(h - MARGIN, walker.y + Math.sin(walker.heading) * stride));
        walker.foot = -walker.foot;
        const side = walker.heading + Math.PI / 2;
        state.prints.push({
            x: walker.x + Math.cos(side) * GAIT * walker.foot,
            y: walker.y + Math.sin(side) * GAIT * walker.foot,
            heading: walker.heading + gauss() * 0.08,
            foot: walker.foot,
            born: state.clock
        });
        // Now and then it stops for a moment; at the end of its walk, for good.
        walker.next = state.clock + (Math.random() < 0.05 ? random(0.9, 2.2) : random(STEP[0], STEP[1]));
        if (--walker.steps <= 0) state.walkers.splice(state.walkers.indexOf(walker), 1);
    }

    // `walking`: how many walk on all the pages on show (a spread holds at most MAX_WALKERS).
    function update(page, state, dt, walking) {
        state.clock += dt;
        if (state.clock >= state.next) {
            if (walking.count < (idle ? 6 : MAX_WALKERS)) {
                spawn(page, state, walking.count >= MAX_WALKERS);
                walking.count++;
            }
            state.next = nextArrival(state);
        }
        state.walkers.slice().forEach(walker => {
            if (state.clock >= walker.next) stepWalker(page, state, walker);
        });
        state.prints = state.prints.filter(print => state.clock - print.born < LIFE);
    }

    // How strongly a print shows: in quickly, out slowly.
    function alphaOf(state, print) {
        const age = state.clock - print.born;
        const fade = age < LIFE * 0.45 ? 1 : 1 - (age - LIFE * 0.45) / (LIFE * 0.55);
        return 0.5 * Math.min(1, age / 0.15) * Math.max(0, fade);
    }

    function draw(page, state) {
        if (!state.prints.length && !state.drawn) return;
        if (!state.canvas) {
            state.canvas = document.createElement('canvas');
            state.canvas.className = 'walkers';
            state.canvas.setAttribute('aria-hidden', 'true');
            page.appendChild(state.canvas);
        }
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.round(page.offsetWidth * ratio);
        const h = Math.round(page.offsetHeight * ratio);
        if (state.canvas.width !== w || state.canvas.height !== h) {
            state.canvas.width = w;
            state.canvas.height = h;
        }
        const g = state.canvas.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, w, h);
        state.prints.forEach(print => {
            g.setTransform(ratio, 0, 0, ratio, 0, 0);
            g.translate(print.x, print.y);
            g.rotate(print.heading + Math.PI / 2);
            if (print.foot < 0) g.scale(-1, 1);
            g.globalAlpha = alphaOf(state, print);
            g.drawImage(sprite, -PRINT.w / 2, -PRINT.h / 2, PRINT.w, PRINT.h);
        });
        g.globalAlpha = 1;
        state.drawn = state.prints.length > 0;
    }

    function tick(now) {
        frame = null;
        const dt = Math.min(0.1, (now - (last || now)) / 1000);
        last = now;
        // (While the scene draws a turn, the HTML pages are hidden: no need to paint them.)
        const hidden = !!document.querySelector('.book.gl-hidden');
        const walking = { count: 0 };
        tracked.forEach(page => {
            if (!page.isConnected) return;
            const state = stateOf(page);
            if (!idle) {
                for (let i = state.walkers.length - 1; i >= 0; i--) {
                    if (state.walkers[i].idleOnly) state.walkers.splice(i, 1);
                }
            }
            walking.count += state.walkers.length;
        });
        tracked.forEach(page => {
            if (!page.isConnected) return;
            const state = stateOf(page);
            update(page, state, dt, walking);
            if (!hidden) draw(page, state);
        });
        if (tracked.size) frame = requestAnimationFrame(tick);
        else last = 0;
    }

    window.Portfolio.walkers = {
        setIdle(on) {
            idle = on;
            if (on) tracked.forEach(page => {
                const state = stateOf(page);
                state.next = Math.min(state.next, nextArrival(state));
            });
        },
        // The pages on show or turning: they walk; the rest wait.
        track(pages) {
            if (util.calmEffects()) pages = new Set();
            tracked = pages;
            if (tracked.size && !frame) frame = requestAnimationFrame(tick);
        },
        // A page's prints now, in page px from its top left: { x, y, heading, foot, alpha }.
        prints(page) {
            const state = states.get(page);
            if (!state || !state.prints.length) return null;
            return state.prints.map(print => ({ x: print.x, y: print.y, heading: print.heading, foot: print.foot, alpha: alphaOf(state, print) }));
        },
        sprite,
        PRINT,
        INK
    };
})();
