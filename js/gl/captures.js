// The HTML book's pages as images, for the 3D book (book3d.js).
//
// One capture at a time (snapshot.js), urgent ones first; background ones only in idle time with
// room for them, and never while leaves move. Each is uploaded to the GPU as soon as it's taken.
// A face can have three images: 'full' (as it looks once inked in, at the screen's pixel
// density), 'low' (smaller, for pages flying past in a riffle) and 'blank' (a page waiting to
// ink in, as it first shows). A MutationObserver takes a page again when its look changes.

import * as THREE from 'three';
import { snapshotFace } from './snapshot.js';

// Pages you read are captured at the screen's own pixel density and drawn without mipmaps, so a
// page lying flat matches the HTML page pixel for pixel (a 2x capture filtered down is softer).
const SNAP_FULL = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
const SNAP_LOW = 0.7;    // ...and for pages flying past in a riffle

export function createCaptures({ html, renderer, assets }) {
    const leafEls = html.leafEls;
    const snaps = new Map();   // `${leaf}:${side}:${quality}` -> { promise, job }
    const ready = new Map();   // same keys -> the texture, once captured (usable in the same frame)
    const captureStats = { count: 0, ms: 0, last: 0 };
    const jobs = [];
    let capturing = false;
    let moving = false;        // leaves are moving (background captures wait)
    let disposed = false;
    const retries = new Map(); // key -> times retaken because its fonts hadn't applied
    const faceEl = (j, side) => leafEls[j].querySelector(side === 'front' ? ':scope > .face--front' : ':scope > .face--back');

    // A background capture waits for idle time with room for it (most take a few ms), so even at
    // 144 Hz it doesn't push a frame back.
    const idleSlot = () => new Promise(resolve => {
        if (!window.requestIdleCallback) { setTimeout(resolve, 50); return; }
        const ask = () => requestIdleCallback(deadline => (deadline.didTimeout || deadline.timeRemaining() >= 6 ? resolve() : ask()), { timeout: 2000 });
        ask();
    });
    function enqueue(job, urgent) {
        if (urgent) jobs.unshift(job);
        else jobs.push(job);
        pump();
    }
    async function pump() {
        if (capturing || !jobs.length || disposed) return;
        const job = jobs[0];
        if (!job.urgent && moving) {
            setTimeout(pump, 150);
            return;
        }
        if (!job.urgent) await idleSlot();
        if (capturing || jobs[0] !== job || disposed) return pump();
        jobs.shift();
        capturing = true;
        try { await job(); } finally {
            capturing = false;
            setTimeout(pump, 0);
        }
    }
    function snap(j, side, quality = 'full', urgent = true) {
        const key = `${j}:${side}:${quality}`;
        if (snaps.has(key)) {
            const entry = snaps.get(key);
            // A queued background capture that's now needed: move it to the front.
            if (urgent && !entry.job.urgent && jobs.includes(entry.job)) {
                jobs.splice(jobs.indexOf(entry.job), 1);
                entry.job.urgent = true;
                jobs.unshift(entry.job);
                pump();
            }
            return entry.promise;
        }
        let job;
        const promise = new Promise((resolve, reject) => {
            job = async () => {
                try {
                    const t0 = performance.now();
                    const face = faceEl(j, side);
                    if (!face || disposed) { resolve(null); return; } // (the HTML book was rebuilt)
                    const canvas = await snapshotFace(face, { scale: quality === 'low' ? SNAP_LOW : SNAP_FULL, blank: quality === 'blank' });
                    const t = new THREE.CanvasTexture(canvas);
                    t.colorSpace = THREE.SRGBColorSpace;
                    t.anisotropy = assets.maxAniso;
                    if (quality !== 'low') {
                        t.generateMipmaps = false;
                        t.minFilter = THREE.LinearFilter;
                    }
                    renderer.initTexture(t); // upload now (idle time), not on the frame it's first needed
                    captureStats.count++;
                    captureStats.last = performance.now() - t0;
                    captureStats.ms += captureStats.last;
                    const old = ready.get(key);
                    ready.set(key, t);
                    if (old) setTimeout(() => old.dispose(), 1000);
                    resolve(t);
                    // Drawn before its fonts applied (it happens under load): used for now, taken
                    // again shortly (a few times at most).
                    if (!canvas.fontsApplied && (retries.get(key) || 0) < 3) {
                        retries.set(key, (retries.get(key) || 0) + 1);
                        setTimeout(() => recapture(j, side), 1500);
                    } else if (canvas.fontsApplied) retries.delete(key);
                } catch (error) { reject(error); }
            };
            job.urgent = urgent;
        });
        snaps.set(key, { promise, job });
        enqueue(job, urgent);
        return promise;
    }
    // Pages are captured as they look once inked in ('full', and 'low' for riffles); a page that
    // hasn't inked in yet near the reader is captured blank too ('blank'), as it first shows.
    // The best image of a face available right now, and ask for what's missing: blank while the
    // page waits to ink in (if that image is ready), else full, else small. Which faces were
    // drawn blank is kept: only those ink in when a turn lands (`html.inkGate`); the others
    // were seen whole, so they just show.
    const drawnBlank = new Set();
    const awaitsInk = (j, side) => !!faceEl(j, side)?.querySelector(':scope > .page.awaits-ink');
    function texture(j, side) {
        const id = `${j}:${side}`;
        if (awaitsInk(j, side)) {
            const blank = ready.get(`${id}:blank`);
            if (blank) { drawnBlank.add(id); return blank; }
            snap(j, side, 'blank', false); // (not now: mid-turn it would swap a whole page for a blank one)
        }
        drawnBlank.delete(id);
        const full = ready.get(`${id}:full`);
        if (full) return full;
        snap(j, side, 'full');
        return ready.get(`${id}:low`) || null;
    }
    html.inkGate = page => {
        const face = page.closest('.face');
        const j = face ? leafEls.indexOf(face.parentElement) : -1;
        return j >= 0 && drawnBlank.has(`${j}:${face.classList.contains('face--front') ? 'front' : 'back'}`);
    };
    // A page of the HTML book changed (a seal breaks, a status line appears, a page inks in or
    // goes blank again when the book is closed): its images are captured again; the old ones stay
    // on screen until then. Pages at the open spread and next to it right away (the reader may turn
    // at any moment), others in idle time. (Class changes the captures don't depend on are
    // ignored: the ink-in states, since each image is of one state.)
    const stale = new Map();
    const UNSEEN = /^(awaits-ink|is-inking|is-turned|is-off|is-bending|gl-hidden|gl-covered)$/;
    const seenClasses = value => (value || '').split(/\s+/).filter(c => c && !UNSEEN.test(c)).sort().join(' ');
    const observer = new MutationObserver(records => {
        records.forEach(record => {
            const node = record.target.nodeType === 1 ? record.target : record.target.parentElement;
            if (!node || node.closest('.flap') || node.classList.contains('shade') || node.classList.contains('leaf')) return;
            if (record.type === 'attributes' && seenClasses(record.oldValue) === seenClasses(node.getAttribute('class'))) return;
            // (The walkers' canvas isn't captured: the scene draws their prints itself.)
            if (record.type === 'childList' && [...record.addedNodes, ...record.removedNodes].every(n => n.classList && n.classList.contains('walkers'))) return;
            const face = node.closest('.face');
            if (!face || face === node && record.attributeName === 'style') return;
            const j = leafEls.indexOf(face.parentElement);
            if (j < 0) return;
            const side = face.classList.contains('face--front') ? 'front' : 'back';
            clearTimeout(stale.get(`${j}:${side}`));
            const near = Math.abs(j + 0.5 - (html.flightTarget ?? html.spread)) <= 2.5;
            stale.set(`${j}:${side}`, setTimeout(() => recapture(j, side, near), near ? 30 : 400));
        });
    });
    observer.observe(html.bookEl, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    function recapture(j, side, urgent = false) {
        ['full', 'blank', 'low'].forEach(quality => {
            const key = `${j}:${side}:${quality}`;
            if (!ready.has(key)) { // never captured, or still queued: it'll be captured fresh
                const queued = snaps.get(key);
                if (queued && jobs.includes(queued.job)) return;
                if (!snaps.has(key)) return;
            }
            snaps.delete(key);
            snap(j, side, quality, urgent && quality !== 'low');
        });
    }

    return {
        snap, texture, faceEl, awaitsInk,
        SCALE: SNAP_FULL,
        setMoving(on) { moving = on; },
        stats: () => ({ count: captureStats.count, avgMs: Math.round(captureStats.ms / Math.max(1, captureStats.count)), lastMs: Math.round(captureStats.last), queued: jobs.length }),
        dispose() {
            disposed = true;
            if (html.inkGate) html.inkGate = null;
            observer.disconnect();
            ready.forEach(t => t.dispose());
        }
    };
}
