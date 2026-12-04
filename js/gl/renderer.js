// The WebGL renderer and camera, sized to the window, with frame timing.
// - Pixel ratio is capped (MAX_PIXEL_RATIO): above it the cost grows faster than anyone sees.
// - The loop pauses while the tab is hidden and resumes when it's shown again.
// - World units are CSS pixels on the page plane (z = 0): the camera distance is chosen so
//   that the plane at z = 0 maps 1:1 to the window, so the 3D book can line up with HTML.

import * as THREE from 'three';

const MAX_PIXEL_RATIO = 2;
const FOV = 30;
const KEEP = 600; // frames of timing kept for stats

export function createRenderer(canvas) {
    // (A canvas that already has a context, util.renderQuality's, is used as it is.)
    const context = canvas.keptContext || undefined;
    const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 20000);
    const gl = renderer.getContext();

    const size = { width: 1, height: 1, distance: 1000 }; // window size and camera distance
    function resize() {
        size.width = window.innerWidth;
        size.height = window.innerHeight;
        renderer.setSize(size.width, size.height, false);
        camera.aspect = size.width / size.height;
        size.distance = (size.height / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
        camera.position.set(0, 0, size.distance);
        camera.near = size.distance * 0.05;
        camera.far = size.distance + 6000;
        camera.updateProjectionMatrix();
    }
    resize();

    // ---------- timing: frame intervals, CPU per frame, GPU per frame (when available) ----------

    const frameTimes = [];
    const workTimes = [];
    const gpuTimes = [];
    const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    let query = null;
    const keep = (list, value) => { list.push(value); if (list.length > KEEP) list.shift(); };
    function readQuery() {
        if (!query || !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) keep(gpuTimes, gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
        gl.deleteQuery(query);
        query = null;
    }
    function render(scene) {
        let timing = false;
        if (timer) {
            readQuery();
            if (!query) {
                query = gl.createQuery();
                gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
                timing = true;
            }
        }
        renderer.render(scene, camera);
        if (timing) gl.endQuery(timer.TIME_ELAPSED_EXT);
    }

    // ---------- the loop ----------

    let onFrame = null;
    let last = 0;
    let running = false;
    function loop(now) {
        const start = performance.now();
        const dt = last ? Math.min(now - last, 100) : 16.7; // (after a pause, no giant jump)
        if (last) keep(frameTimes, now - last);
        last = now;
        onFrame(now, dt);
        keep(workTimes, performance.now() - start);
    }
    function start(callback) {
        onFrame = callback;
        running = true;
        if (!document.hidden) renderer.setAnimationLoop(loop);
    }
    function stop() {
        running = false;
        renderer.setAnimationLoop(null);
    }
    document.addEventListener('visibilitychange', () => {
        if (!running) return;
        last = 0;
        renderer.setAnimationLoop(document.hidden ? null : loop);
    });

    const pct = (arr, q) => {
        const s = [...arr].sort((a, b) => a - b);
        return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(2) : null;
    };
    function timings({ reset = false } = {}) {
        const avg = frameTimes.reduce((sum, x) => sum + x, 0) / Math.max(1, frameTimes.length);
        const out = {
            fps: Math.round(1000 / avg),
            frames: frameTimes.length,
            frameMs: { p50: pct(frameTimes, 0.5), p95: pct(frameTimes, 0.95), max: pct(frameTimes, 1) },
            slowFor144Hz: frameTimes.filter(x => x > 1000 / 144 + 1).length,
            cpuMsPerFrame: { p50: pct(workTimes, 0.5), p95: pct(workTimes, 0.95), max: pct(workTimes, 1) },
            gpuMsPerFrame: timer ? { p50: pct(gpuTimes, 0.5), p95: pct(gpuTimes, 0.95), max: pct(gpuTimes, 1), samples: gpuTimes.length } : 'not available (no timer query in this browser)',
            drawCalls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            gpuMemory: { ...renderer.info.memory },
            pixelRatio: renderer.getPixelRatio(),
            canvasPx: [gl.drawingBufferWidth, gl.drawingBufferHeight]
        };
        if (reset) { frameTimes.length = 0; workTimes.length = 0; gpuTimes.length = 0; }
        return out;
    }
    function info() {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        return {
            gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
            vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
            webgl2: renderer.capabilities.isWebGL2,
            antialias: gl.getContextAttributes().antialias,
            devicePixelRatio: window.devicePixelRatio,
            viewport: [window.innerWidth, window.innerHeight],
            screen: [screen.width, screen.height],
            cpuThreads: navigator.hardwareConcurrency,
            userAgent: navigator.userAgent,
            frameIntervalMs: pct(frameTimes, 0.5)
        };
    }

    return { renderer, camera, gl, size, resize, render, start, stop, timings, info, setPixelRatio: r => { renderer.setPixelRatio(r); resize(); } };
}
