// Prototype page: the site with the WebGL scene (js/gl/), plus dev keys, a stats panel and the
// dev bridge (node prototype/devserver.js + node prototype/bridge.js).
//
// The HTML book handles reading as on the site (arrows, wheel, drag, corners, links, tabs…).
// Extra keys: R riffle 10 pages · C close/open the book · D the HTML book on its own (WebGL
// paused) · P parallax on/off · H hide the panel.

import { startScene } from '../js/gl/scene.js';
import { startBridge } from './bridge-client.js';

const hud = document.getElementById('hud');
const quality = window.Portfolio.util.renderQuality();
const evalCommand = async ({ code }) => {
    const value = await (0, eval)(code);
    try { return JSON.parse(JSON.stringify(value)); } catch { return String(value); }
};
const reload = () => { setTimeout(() => location.reload(), 100); return 'reloading'; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

if (quality.lite) {
    // Phones, reduced motion and browsers drawing without the graphics card: the HTML book.
    const liteInfo = () => ({ mode: 'lite (HTML book)', ...quality, viewport: [window.innerWidth, window.innerHeight], devicePixelRatio: window.devicePixelRatio, userAgent: navigator.userAgent });
    startBridge({ stats: liteInfo, info: liteInfo, commands: { info: liteInfo, stats: liteInfo, eval: evalCommand, reload } });
} else {
    document.documentElement.classList.add('gl-scene'); // (as js/gl/boot.js does on the site)
    const canvas = document.createElement('canvas');
    canvas.className = 'gl-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    let gl;
    try {
        gl = await startScene({ canvas });
    } catch (error) {
        hud.textContent = error.message;
        throw error;
    }

    window.addEventListener('keydown', event => {
        const k = event.key.toLowerCase();
        const actions = { r: () => gl.riffle(10), c: () => gl.cover(), d: () => gl.htmlView(), p: () => gl.parallax(), h: () => { hud.hidden = !hud.hidden; } };
        if (!actions[k] || event.target.closest?.('input, textarea')) return;
        actions[k]();
        event.preventDefault();
    });

    setInterval(() => {
        if (hud.hidden) return;
        const s = gl.stats();
        const gpu = typeof s.gpuMsPerFrame === 'object' ? `p50 ${s.gpuMsPerFrame.p50} / p95 ${s.gpuMsPerFrame.p95} ms` : 'n/a';
        hud.innerHTML = `<b>WebGL prototype</b>  ${s.fps} fps · frame p50 ${s.frameMs.p50} ms · p95 ${s.frameMs.p95} ms · slow (>144 Hz) ${s.slowFor144Hz}/${s.frames} · cpu per frame p50 ${s.cpuMsPerFrame.p50} / p95 ${s.cpuMsPerFrame.p95} ms
gpu per frame ${gpu} · spread ${s.spread} · pages captured ${s.captures.count} (avg ${s.captures.avgMs} ms, ${s.captures.queued} queued) · ${s.drawCalls} draw calls · pixel ratio ${s.pixelRatio}
R riffle 10 · C close/open · D HTML view${gl.htmlViewOn ? ' (on: WebGL paused)' : ''} · P parallax${gl.parallaxOn ? '' : ' (off)'} · H hide · everything else reads like the site`;
    }, 400);

    // ---------- dev bridge commands ----------

    const commands = {
        stats: ({ reset } = {}) => gl.stats({ reset }),
        info: () => gl.info(),
        wait: async ({ ms = 1000 }) => { await sleep(ms); return gl.stats(); },
        turn: async ({ dir = 1, count = 1, gap = 110 }) => {
            for (let i = 0; i < count; i++) { gl.turn(Math.sign(dir) || 1); if (i < count - 1) await sleep(gap); }
            await gl.settle();
            return { spread: gl.spread };
        },
        riffle: async ({ count = 10 }) => { gl.riffle(count); await gl.settle(); return { spread: gl.spread }; },
        cover: async ({ open }) => { gl.cover(open === undefined ? undefined : !!open); await gl.settle(); return { spread: gl.spread }; },
        // Stats over one action: idle (3 s), turn, stacked (4 quick turns), riffle (10 pages).
        bench: async ({ kind = 'riffle' }) => {
            await gl.settle();
            gl.stats({ reset: true });
            const last = gl.html.maxProgress - 1;
            if (kind === 'idle') await sleep(3000);
            else if (kind === 'turn') await commands.turn({ dir: gl.spread < last ? 1 : -1 });
            else if (kind === 'stacked') await commands.turn({ dir: gl.spread + 4 <= last ? 1 : -1, count: 4 });
            else if (kind === 'riffle') await commands.riffle({ count: 10 });
            else throw new Error('kind: idle | turn | stacked | riffle');
            return { kind, ...gl.stats() };
        },
        set: (options = {}) => {
            if (options.hud !== undefined) hud.hidden = !options.hud;
            if (options.parallax !== undefined) gl.parallax(!!options.parallax);
            if (options.html !== undefined) gl.htmlView(!!options.html);
            return gl.set(options);
        },
        screenshot: ({ type, quality: q } = {}) => ({ image: gl.screenshot({ type, quality: q }) }),
        eval: evalCommand,
        reload
    };
    window.__gl = gl;
    startBridge({ stats: () => gl.stats(), info: () => gl.info(), commands });
}
