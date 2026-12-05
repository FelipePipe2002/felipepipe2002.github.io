// The WebGL scene: a student's reading desk in a library at night, with the grimoire on a stand.
//
//   import { startScene } from './js/gl/scene.js';
//   const scene = await startScene({ canvas });
//
// The HTML book (js/book/, window.Portfolio.htmlBook) stays the reading layer and the controller:
// it handles every input and animates its leaves; the scene draws the room and the 3D book from
// those leaves (book3d.js). At rest the HTML pages lie exactly on the 3D pages (crisp, clickable);
// while leaves move, the HTML book is hidden and the scene draws them. Only in full quality
// (util.renderQuality()); phones and browsers without graphics acceleration keep the HTML book.

import * as THREE from 'three';
import { createRenderer } from './renderer.js';
import { createAssets, pageLightUniforms } from './assets.js';
import { createLibrary } from './library.js';
import { createDesk } from './desk.js';
import { createBook } from './book3d.js';

const FOG = 0x0a0910;
const root = document.documentElement;

export async function startScene({ canvas }) {
    const signal = window.Portfolio.bookExit.signal;
    const loader = showLoader();
    signal.addEventListener('abort', () => {
        // Until the renderer exists, the kept context belongs directly to this canvas.
        canvas.keptContext?.getExtension('WEBGL_lose_context')?.loseContext();
        loader.remove();
        canvas.remove();
    }, { once: true });
    try {
        const scene = await buildScene(canvas, loader, signal);
        signal.throwIfAborted();
        loader.finish();
        return scene;
    } catch (error) {
        loader.remove();
        if (signal.aborted) return null;
        throw error;
    }
}

async function buildScene(canvas, loader, signal) {
    const html = await window.Portfolio.bookReady;
    if (!html) throw new Error('The HTML book is unavailable');
    await document.fonts.ready;
    // Keep the room, desk and book builds in separate tasks behind the loading screen.
    const yieldToMain = async () => {
        await window.Portfolio.util.yieldToMain();
        signal.throwIfAborted();
    };
    loader.phase(2, 'Building the library…');
    await yieldToMain();

    const view = createRenderer(canvas);
    let book = null;
    let pageLight = null;
    let sceneReady = false;
    let active = false;     // the scene is drawing (two-page layout, not the HTML view)
    signal.addEventListener('abort', () => {
        sceneReady = active = false;
        view.stop();
        book?.dispose();
        view.renderer.dispose();
        if (!view.gl.isContextLost()) view.renderer.forceContextLoss();
        pageLight?.remove();
    }, { once: true });
    const assets = createAssets(view.renderer);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(FOG);
    scene.fog = new THREE.Fog(FOG, 1, 2);
    // The room's light from outside (the sky, the moon or the sun through the window) follows
    // the visitor's local time; the library sets it (createLibrary, `daylight`).
    const ambient = new THREE.HemisphereLight(0xb8bcd0, 0x2a1c10, 1.25);
    const skyLight = new THREE.DirectionalLight(0xa9bcff, 0.4);
    skyLight.position.set(900, 1100, 700);
    scene.add(ambient, skyLight);
    await yieldToMain();
    const library = createLibrary(assets, { ambient, skyLight, scene });
    await yieldToMain();
    const desk = createDesk(assets);
    if (html.lightSpell) desk.typedSpell(html.lightSpell);
    scene.add(library.group, desk.group, desk.light);

    // The candle's light on the pages, over both the HTML pages and the 3D ones.
    pageLight = document.createElement('div');
    pageLight.className = 'page-light';
    pageLight.setAttribute('aria-hidden', 'true');
    document.body.appendChild(pageLight);

    let introPlayed = false;
    let htmlView = false;   // the HTML book shown on its own (dev)

    // ---------- the 3D book follows the HTML book (rebuilt when it re-paginates) ----------

    async function makeBook() {
        if (book) {
            scene.remove(book.group);
            book.dispose();
        }
        book = createBook({ assets, renderer: view.renderer, html });
        lastSpread = null;
        scene.add(book.group);
        layout();
        await book.start();
        if (signal.aborted) return;
        if (introPlayed) book.playIntro(true); // (a rebuilt book: the cover's intro has played)
    }

    // Where the HTML book lies on screen becomes where the 3D book lies (1 CSS px = 1 unit).
    function layout() {
        view.resize();
        const { width: vw, height: vh, distance } = view.size;
        scene.fog.near = distance + 500;
        scene.fog.far = distance + 3200;
        library.setView(distance, view.renderer.getPixelRatio());
        if (!book || html.layout.mode !== 'spread') return;
        const rect = html.bookEl.getBoundingClientRect();
        const open = Math.min(1, -html.angles[0] / 180);
        const closing = Math.min(1, -html.angles[html.leafEls.length - 1] / 180);
        const domShift = (closing - (1 - open)) * html.layout.pageW / 2;
        const cx = rect.left + rect.width / 2 - domShift;
        const cy = rect.top + rect.height / 2;
        book.place({ x: cx - vw / 2, y: vh / 2 - cy, distance });
        // (pageGap: from the desk up to the pages' bottom edge.)
        desk.layout({ half: book.W + book.OV, y: vh / 2 - cy - (book.H / 2 + book.OV + 28) - 2, cx: cx - vw / 2, vw, distance, pageGap: book.OV + 28 + 2 });
        // (The layer is laid out taller and wider than the pages, as its gradients are measured
        // on it, but it shows only over the book: the pages and the boards beside them, or the
        // one closed board (placePageLight). The 3D book's parts past that are lit the same way
        // in their shaders: assets.js, litByPage.)
        const extra = book.H * 0.25;
        const pad = Math.max(book.OV, book.STACK) + 6;
        const side = pad - book.OV;
        Object.assign(pageLight.style, {
            left: `${cx - book.W - pad}px`, top: `${cy - book.H / 2 - extra}px`, width: `${2 * (book.W + pad)}px`, height: `${book.H + 2 * extra}px`
        });
        pageLight.style.setProperty('--lw', `${2 * book.W}px`);
        pageLight.style.setProperty('--pad', `${pad}px`);
        lightBox = { left: cx - book.W - pad, top: cy - book.H / 2 - extra, width: 2 * (book.W + pad), height: book.H + 2 * extra, extra, side, pad };
        lastLight = null;
    }

    // The layer shows only where the book lies (both boards open, or the one closed board, as the
    // boards swing), shifted with it; the 3D book's shaders light what lies past it as the layer
    // would.
    let lightBox = null;
    let lastLight = null;
    function placePageLight(shift) {
        if (!lightBox) return;
        const { left, top, width, height, extra, pad } = lightBox;
        const key = `${shift.toFixed(1)},${book.span.left.toFixed(1)},${book.span.right.toFixed(1)}`;
        if (key === lastLight) return;
        lastLight = key;
        // (In the layer: the spine is at W + pad from its left edge.)
        const x0 = book.W + pad + book.span.left;
        const x1 = book.W + pad + book.span.right;
        pageLight.style.transform = `translateX(${shift}px)`;
        pageLight.style.clipPath = `inset(${extra}px ${(width - x1).toFixed(1)}px ${extra}px ${x0.toFixed(1)}px)`;
        const x = left + shift;
        pageLightUniforms.uPLRect.value.set(x, top, width, height);
        pageLightUniforms.uPLClip.value.set(x + x0, top + extra, x + x1, top + height - extra);
        pageLightUniforms.uPLSize.value.set(2 * book.W, pad, view.renderer.getPixelRatio());
        pageLightUniforms.uPLViewH.value = view.renderer.domElement.height;
    }

    function setActive(on) {
        active = on;
        html.prepareRiffle = on ? (leaves, from, target) => book.prepareRiffle(leaves, from, target) : null;
        root.classList.toggle('gl-active', on);
        canvas.style.visibility = on ? '' : 'hidden';
        pageLight.hidden = !on;
        html.bookEl.classList.remove('gl-hidden');
        if (on) view.start(frame);
        else view.stop();
    }

    // The HTML book re-paginates on resize (its own debounce is 200 ms): follow it.
    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (htmlView || !sceneReady) return;
            const spread = html.layout.mode === 'spread';
            if (spread !== active) setActive(spread);
            layout();
        }, 320);
    });

    // The desk's easter eggs (the d20, the quill, the candle, the hourglass) and the owl on the
    // window ledge answer a click (anywhere that isn't the book's own pages or controls).
    const ndc = new THREE.Vector2();
    const onDesk = event => {
        if (!active || window.Portfolio.leavingForCV || event.target.closest?.('.leaf, button, a, input, .gpu-note, .key-hint')) return null;
        ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
        return desk.pick(ndc, view.camera) || library.pick(ndc, view.camera);
    };
    window.addEventListener('click', event => {
        const hit = onDesk(event);
        if (hit) hit.act();
    });
    desk.onScroll = scroll => {
        const { min, max } = new THREE.Box3().setFromObject(scroll);
        const corners = [];
        for (const x of [min.x, max.x]) {
            for (const y of [min.y, max.y]) {
                for (const z of [min.z, max.z]) corners.push(new THREE.Vector3(x, y, z).project(view.camera));
            }
        }
        const xs = corners.map(p => (p.x + 1) * window.innerWidth / 2);
        const ys = corners.map(p => (1 - p.y) * window.innerHeight / 2);
        const x = Math.min(...xs);
        const y = Math.min(...ys);
        window.Portfolio.openPlainCV({ x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y });
    };
    let hovering = false;
    window.addEventListener('pointermove', event => {
        const over = !!onDesk(event);
        if (over !== hovering) {
            hovering = over;
            document.documentElement.classList.toggle('desk-hover', over);
        }
    }, { passive: true });
    // The desk's spells: the wand appears over the thing (as over the book's controls) and says
    // the word; the d20's result is spoken over it the same way, with sparks.
    const anchor = document.createElement('div');
    anchor.style.cssText = 'position:fixed;width:24px;height:24px;margin:-12px 0 0 -12px;pointer-events:none';
    document.body.appendChild(anchor);
    const anchorAt = object => {
        const at = new THREE.Vector3();
        object.getWorldPosition(at);
        at.project(view.camera);
        anchor.style.left = `${(at.x + 1) / 2 * window.innerWidth}px`;
        anchor.style.top = `${(1 - at.y) / 2 * window.innerHeight}px`;
        return anchor;
    };
    desk.onCast = async (object, word) => {
        const motion = window.Portfolio.motion;
        if (!motion) return;
        const el = anchorAt(object);
        await motion.castSpell(html.spellLayer, el, word, { mirror: el.getBoundingClientRect().left > window.innerWidth * 0.62 });
    };
    // The owl on the window ledge, clicked, hoots and flies off.
    library.onHoot = head => {
        const motion = window.Portfolio.motion;
        if (motion) motion.speak(html.spellLayer, anchorAt(head), 'Hoo-hoo!');
    };
    desk.onRolled = (die, value) => {
        html.recordRoll();
        const motion = window.Portfolio.motion;
        if (!motion) return;
        const el = anchorAt(die);
        motion.speak(html.spellLayer, el, value === 20 ? 'Natural 20!' : value === 1 ? '1 — alas' : String(value));
        if (value === 20) {
            const r = el.getBoundingClientRect();
            motion.sparks(html.spellLayer, r.left + 12, r.top + 12, { count: 34, spread: 140 });
        }
    };

    // ---------- the frame ----------

    let rebuilding = false;
    let wasHidden = false;
    let lastSpread = null;
    function frame(now) {
        const t = now / 1000;
        // One page at a time (a narrow window): the HTML book on its own.
        if (html.layout.mode !== 'spread') {
            setActive(false);
            return;
        }
        if (html.leafEls !== book.leafEls) {
            // The HTML book was rebuilt (new pages): show it as it is until the 3D one follows.
            html.bookEl.classList.remove('gl-hidden');
            if (!rebuilding) {
                rebuilding = true;
                makeBook().finally(() => { rebuilding = false; });
            }
            return;
        }
        // The pages around the open spread are kept captured in full as the reader moves on.
        if (html.spread !== lastSpread) {
            lastSpread = html.spread;
            book.preload();
        }
        // While the HTML book's leaves move, hide it, but only if this frame can draw them all.
        // (Not for the first degree and a half of a turn, nor the last: the crisp HTML page
        // stays on top until the curled copy, which resamples its image a little, really moves.)
        const complete = book.sync();
        let lifted = false;
        html.flights.forEach((_, j) => { if (html.angles[j] < -1.5 && html.angles[j] > -178.5) lifted = true; });
        // (Also while the thrown d20 flies over the pages: the scene's pages let it pass in front.)
        const hide = (lifted || desk.dieOverPages()) && complete;
        html.bookEl.classList.toggle('gl-hidden', hide);
        // (Shown again after the scene drew a turn: the pages' animations carry on from the
        // moment the scene's images of them were taken. Or a turn that never hid it ended.)
        if (hide) wasHidden = true;
        else if (wasHidden) { wasHidden = false; book.resume(); }
        else if (!html.flights.size) book.resume();
        const covered = html.angles[0] > -179.9 || html.angles[html.leafEls.length - 1] < -0.1;
        html.bookEl.classList.toggle('gl-covered', covered);
        book.updatePrints(hide || covered);
        placePageLight(book.shift);
        desk.update(t, html.readingProgress, html.idle);
        library.update(t);
        view.render(scene);
    }

    loader.phase(3, 'Preparing the covers and room textures…');
    await yieldToMain();
    await Promise.all([assets.loaded(), makeBook()]);
    signal.throwIfAborted();
    // Compile every shader now (a turning sheet included), not on the frame something first appears.
    const cool = book.warmUp();
    // (three.js compiles only what's visible, and the browser finishes a shader only when it
    // first draws with it: the turn shadows, the deeper tabs, the owl, the ghost and the like
    // start hidden, and would each stall the frame they first appear in. So they are drawn
    // behind the loading screen.)
    const hidden = [];
    scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    await warmScene(scene, view, book.introTextures(), yieldToMain, loader);
    hidden.forEach(o => { o.visible = false; });
    setTimeout(() => { if (!signal.aborted) cool(); }, 1500);
    sceneReady = true;
    setActive(html.layout.mode === 'spread');
    book.playIntro(); // the cover's name writes itself, its tooling draws in
    introPlayed = true;

    // ---------- browser test controls ----------

    const sleep = ms => new Promise(r => setTimeout(r, ms));
    async function settle(maxMs = 10000) {
        const end = performance.now() + maxMs;
        while ((html.flights.size || html.rifflePrep || html.flightTarget !== null || html.casting) && performance.now() < end) await sleep(50);
        await sleep(300);
    }
    return {
        html,
        get book() { return book; },
        typedSpell(spell) {
            if (active || spell !== 'accio') desk.typedSpell(spell);
        },
        pageInked() { if (active) desk.twitchQuill(); },
        turn(dir) { html.turn(dir > 0 ? 1 : -1); },
        riffle(count = 10) {
            const target = html.spread + count <= html.maxProgress - 1 ? html.spread + count : Math.max(1, html.spread - count);
            html.goTo(target);
        },
        cover(open = html.spread === 0) { html.goTo(open ? 1 : 0); },
        // The HTML book on its own (its own boards, turns and background); the scene stops.
        htmlView(on = !htmlView) {
            htmlView = on;
            setActive(!on && html.layout.mode === 'spread');
            if (!on) layout();
            return htmlView;
        },
        settle,
        stats: ({ reset = false } = {}) => ({ ...view.timings({ reset }), spread: html.spread, turning: html.flights.size, active, captures: book.captures() }),
        info: view.info,
        set({ pixelRatio, library: lib, desk: dk, dust, fog } = {}) {
            if (pixelRatio !== undefined) { view.setPixelRatio(pixelRatio); layout(); }
            if (lib !== undefined) library.group.visible = !!lib;
            if (dk !== undefined) desk.group.visible = !!dk;
            if (dust !== undefined) library.dust.visible = !!dust;
            if (fog !== undefined) scene.fog = fog ? new THREE.Fog(FOG, view.size.distance + 500, view.size.distance + 3200) : null;
            return { pixelRatio: view.renderer.getPixelRatio(), library: library.group.visible, desk: desk.group.visible, dust: library.dust.visible, fog: !!scene.fog };
        },
        screenshot({ type = 'jpeg', quality = 0.85 } = {}) {
            view.renderer.render(scene, view.camera);
            return canvas.toDataURL(type === 'png' ? 'image/png' : 'image/jpeg', quality);
        },
        get spread() { return html.spread; },
        get htmlViewOn() { return htmlView; },
        // Where the library window is on screen (CSS px), or null if it's out of view.
        windowPoint() {
            if (!active) return null;
            const v = library.windowCenter.clone();
            library.group.localToWorld(v);
            v.project(view.camera);
            const x = (v.x + 1) / 2 * window.innerWidth;
            const y = (1 - v.y) / 2 * window.innerHeight;
            return x > -50 && x < window.innerWidth + 50 && y > -50 && y < window.innerHeight + 50 ? { x, y } : null;
        },
        scene, view, desk, library
    };
}

async function warmScene(scene, view, introTextures, yieldToMain, loader) {
    const { renderer, camera } = view;
    const textures = new Set(introTextures);
    const objects = [];
    const addTexture = texture => {
        if (texture?.isTexture && !texture.isRenderTargetTexture && texture.image) textures.add(texture);
    };
    scene.traverse(object => {
        if (!object.material) return;
        objects.push([object, object.layers.mask]);
        for (const material of [].concat(object.material)) {
            for (const value of Object.values(material)) addTexture(value);
            for (const uniform of Object.values(material.uniforms || {})) addTexture(uniform.value);
        }
    });
    // Upload the actual textures ahead of their first draw, in small tasks. This keeps their
    // resolution and sampler settings, while avoiding a single long burst of driver work.
    loader.phase(4, 'Uploading textures…');
    await yieldToMain();
    let started = performance.now();
    let uploaded = 0;
    for (const texture of textures) {
        renderer.initTexture(texture);
        uploaded++;
        if (performance.now() - started >= 8) {
            loader.advance(uploaded, textures.size);
            await yieldToMain();
            started = performance.now();
        }
    }
    loader.phase(5, 'Warming up the lighting…');
    await yieldToMain();
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
    else renderer.compile(scene, camera);

    // Finish programs at their first draw, in batches. Layers leave every light in the scene
    // and keep the renderable descendants of masked parents available for their own batch.
    objects.forEach(([object]) => { object.layers.mask = 0; });
    const batch = 48;
    for (let i = 0; i < objects.length; i += batch) {
        await yieldToMain();
        const visible = objects.slice(i, i + batch);
        visible.forEach(([object, mask]) => { object.layers.mask = mask; });
        view.render(scene);
        visible.forEach(([object]) => { object.layers.mask = 0; });
        loader.advance(Math.min(i + batch, objects.length), objects.length);
    }
    objects.forEach(([object, mask]) => { object.layers.mask = mask; });
}

function showLoader() {
    const el = document.createElement('div');
    el.className = 'gl-loader';
    el.innerHTML = `
        <div class="gl-loader-candle" aria-hidden="true">
            <span class="gl-loader-glow"></span>
            <span class="gl-loader-flame"></span>
            <span class="gl-loader-wax"></span>
            <span class="gl-loader-tray"></span>
        </div>
        <p class="gl-loader-title">Lighting the candles…</p>
        <progress class="gl-loader-progress" max="5" value="0" aria-label="Library setup"></progress>
        <p class="gl-loader-phase" role="status" aria-atomic="true">Typesetting the grimoire…</p>
        <a class="loader-cv-link" href="cv.html" data-plain-cv>Skip to the Codex</a>`;
    const progress = el.querySelector('progress');
    const status = el.querySelector('.gl-loader-phase');
    let completed = 0;
    document.body.appendChild(el);
    return {
        phase(step, message) {
            completed = progress.value = step - 1;
            status.textContent = message;
        },
        advance(done, total) {
            progress.value = completed + done / total;
        },
        finish() {
            progress.value = progress.max;
            el.inert = true;
            el.classList.add('is-done');
            setTimeout(() => el.remove(), 700);
        },
        remove() { el.remove(); }
    };
}
