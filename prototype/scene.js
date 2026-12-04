// Browser test page. Uses the site's own WebGL boot and adds keys and performance stats.
import '../js/gl/boot.js';

const hud = document.getElementById('hud');
const { bookExit, sceneReady } = window.Portfolio;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const gl = await sceneReady;
if (gl) startTests(gl);
else hud.hidden = true;

function startTests(gl) {
    const keys = {
        r: () => gl.riffle(),
        c: () => gl.cover(),
        d: () => gl.htmlView(),
        h: () => { hud.hidden = !hud.hidden; }
    };
    window.addEventListener('keydown', event => {
        if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey
            || event.target.closest?.('input, textarea, [contenteditable]')) return;
        const key = event.key.toLowerCase();
        if (!Object.hasOwn(keys, key)) return;
        if (key === 'c' && /acc?$/.test(gl.html.spellKeys)) return; // Accio leaves the cover alone.
        keys[key]();
        event.preventDefault();
    }, { signal: bookExit.signal });

    const statsTimer = setInterval(() => {
        if (hud.hidden) return;
        const s = gl.stats();
        const gpu = typeof s.gpuMsPerFrame === 'object' ? `p50 ${s.gpuMsPerFrame.p50} / p95 ${s.gpuMsPerFrame.p95} ms` : 'n/a';
        hud.innerHTML = `<b>WebGL test</b>  ${s.fps} fps · frame p50 ${s.frameMs.p50} ms · p95 ${s.frameMs.p95} ms · CPU p95 ${s.cpuMsPerFrame.p95} ms
GPU ${gpu} · spread ${s.spread} · captures ${s.captures.count} (${s.captures.queued} queued) · ${s.drawCalls} draw calls
R riffle · C close/open · D HTML view${gl.htmlViewOn ? ' (on)' : ''} · H hide stats`;
    }, 400);
    bookExit.signal.addEventListener('abort', () => clearInterval(statsTimer), { once: true });

    // Measure one action from the browser console: await __gl.bench('riffle').
    gl.bench = async (kind = 'riffle') => {
        await gl.settle();
        gl.stats({ reset: true });
        const last = gl.html.maxProgress - 1;
        if (kind === 'idle') await sleep(3000);
        else if (kind === 'turn') gl.turn(gl.spread < last ? 1 : -1);
        else if (kind === 'stacked') {
            const dir = gl.spread + 4 <= last ? 1 : -1;
            for (let i = 0; i < 4; i++) {
                gl.turn(dir);
                if (i < 3) await sleep(110);
            }
        } else if (kind === 'riffle') gl.riffle();
        else throw new Error('kind: idle | turn | stacked | riffle');
        await gl.settle();
        return { kind, ...gl.stats() };
    };
    window.__gl = gl;
}
