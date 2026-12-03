// The grimoire in 3D, mirroring the HTML book (js/book/book.js) frame by frame.
//
// The HTML book is the reading layer and the controller: it lays out the pages, handles every
// input (keys, wheel, drag, page corners, clasp, thumb index, links, the wand) and animates
// each leaf's angle and bend. This module reads those angles and draws the book: the pages
// (captured from the HTML ones), curled turning sheets with the shadow they cast, leather
// boards with brass corner caps and a clasp, the page-edge blocks with the deeper thumb tabs in
// their sockets, and a ribbon bookmark. While nothing moves, the HTML pages lie exactly on top
// of these (crisp and clickable); while leaves move, the HTML book is hidden and this draws them.
// World units are CSS pixels; the group's origin is the spine at the pages' vertical centre.

import * as THREE from 'three';
import { pageMaterial, setPageMap } from './assets.js';
import { snapshotFace, measureFace } from './snapshot.js';

const STACK_MAX = 20;    // px of page edges beside the open book (the whole book on one side)
const BOARD_T = 7;       // board thickness
const BLOCK_Z = -12;     // the boards lie this far behind the page surface
const SEG = 40;          // columns of a turning sheet (its curl)
// Pages you read are captured at the screen's own pixel density and drawn without mipmaps, so a
// page lying flat matches the HTML page pixel for pixel (a 2x capture filtered down is softer).
const SNAP_FULL = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
const SNAP_LOW = 0.7;    // ...and for pages flying past in a riffle
const TAB_SLOTS = 6;
const DEG = Math.PI / 180;

export function createBook({ assets, renderer, html }) {
    const { materials } = assets;
    const stageEl = html.stage;
    const leafEls = html.leafEls;
    const W = parseFloat(stageEl.style.getPropertyValue('--page-w'));
    const H = parseFloat(stageEl.style.getPropertyValue('--page-h'));
    const OV = parseFloat(stageEl.style.getPropertyValue('--board')) || 14;
    const NOTCH = parseFloat(stageEl.style.getPropertyValue('--notch')) || 36;
    const LEAVES = leafEls.length; // boards included (0 and LEAVES - 1)
    const isPaper = j => j >= 1 && j <= LEAVES - 2;
    const group = new THREE.Group();
    let disposed = false;

    // ---------- page captures: one at a time, urgent first, background only when idle ----------

    const snaps = new Map();   // `${leaf}:${side}:${quality}` -> { promise, job }
    const ready = new Map();   // same keys -> the texture, once captured (usable in the same frame)
    const captureStats = { count: 0, ms: 0, last: 0 };
    const jobs = [];
    let capturing = false;
    let moving = false;        // leaves are moving (background captures wait)
    const faceEl = (j, side) => leafEls[j].querySelector(side === 'front' ? ':scope > .face--front' : ':scope > .face--back');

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
        if (!job.urgent) await new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 500 }) : setTimeout(r, 50)));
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

    // ---------- static pages (the ones lying flat), page edges, turn shadows ----------

    function pagePlane(side) {
        const geometry = new THREE.PlaneGeometry(W, H);
        geometry.translate(side === 'right' ? W / 2 : -W / 2, 0, 0);
        const mesh = new THREE.Mesh(geometry, pageMaterial());
        mesh.position.z = -0.4;
        mesh.userData = { leaf: null };
        return mesh;
    }
    const leftPage = pagePlane('left');
    const rightPage = pagePlane('right');
    group.add(leftPage, rightPage);

    // The block of page edges beside each page: one line per pixel, brighter near the open page
    // and darker deeper down, gilding worn in patches; its ends cut at an angle (deeper sheets
    // stick out further). Around each deeper tab (uTabs) the sheets above it are cut away in a
    // round hole whose walls are in shadow, so the tab sits in a socket.
    function edgeBlock(side) {
        const geometry = new THREE.PlaneGeometry(1, H);
        geometry.translate(side === 'right' ? 0.5 : -0.5, 0, 0);
        const material = new THREE.ShaderMaterial({
            uniforms: {
                uHalfH: { value: H / 2 },
                uWidth: { value: W },
                uPage: { value: W },
                uThick: { value: 1 },
                uR: { value: NOTCH / 2 },
                uTabs: { value: Array.from({ length: TAB_SLOTS }, () => new THREE.Vector4()) }
            },
            vertexShader: `
                uniform float uWidth;
                varying float vX;
                varying float vY;
                void main() {
                    vX = abs(position.x) * uWidth;
                    vY = position.y;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: `
                uniform float uPage, uThick, uR, uHalfH;
                uniform vec4 uTabs[${TAB_SLOTS}];
                varying float vX;
                varying float vY;
                float hash(float n) { return fract(sin(n) * 43758.5453); }
                float noise(float x) { float i = floor(x); float f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
                void main() {
                    float x = vX;
                    float depth = clamp((x - uPage) / max(uThick, 0.001), 0.0, 1.0);
                    float s = x;
                    float wall = 0.0;
                    float hole = 0.0;
                    bool inHole = false;
                    for (int i = 0; i < ${TAB_SLOTS}; i++) {
                        vec4 t = uTabs[i];
                        if (t.w < 0.5) continue;
                        float d = length(vec2(x - uPage, vY - t.y));
                        float above = step(x, t.x + 0.5);
                        if (d < uR && x < uPage) inHole = true;
                        // Every sheet but the tab's is cut: the board shows in a U open to the outside
                        // (an empty notch), or past the tab, under it.
                        if (abs(vY - t.y) < uR - 1.0 && (t.z > 0.5 ? (x < uPage ? d < uR - 1.0 : true) : x > t.x + 0.5)) discard;
                        wall = max(wall, smoothstep(uR + 5.0, uR - 4.0, d) * above);
                        hole = max(hole, smoothstep(uR + 2.0, uR - 2.0, d) * above);
                    }
                    if (x < uPage - 0.5 && !inHole) discard; // (behind the open page)
                    float outward = max(x - uPage, 0.0);
                    if (abs(vY) > uHalfH - outward) discard;
                    // (Plain inside the sockets: stripes bent round the cut read as rings.)
                    float line = step(0.5, fract(s * 0.5)) * (1.0 - max(wall, hole));
                    // Worn gilding: brighter patches along the edge, rubbed off in others.
                    float gild = smoothstep(0.35, 0.8, noise(vY * 0.045 + floor(s * 0.5) * 0.13)) * (1.0 - hole);
                    vec3 paper = mix(vec3(0.95, 0.9, 0.76), vec3(0.72, 0.58, 0.33), 0.25 + mix(0.5, 0.15, hole) * line);
                    vec3 col = mix(paper, vec3(0.93, 0.74, 0.34), 0.45 * gild);
                    col *= mix(1.02, 0.42, depth);
                    col *= 1.0 - 0.55 * wall;
                    col *= 1.0 - 0.35 * smoothstep(2.5, 0.0, uHalfH - outward - abs(vY));
                    gl_FragColor = vec4(col * 0.92, 1.0);
                }`
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.z = -1;
        return mesh;
    }
    const leftEdge = edgeBlock('left');
    const rightEdge = edgeBlock('right');
    group.add(leftEdge, rightEdge);

    // The shadow a turning sheet casts on the page beneath it: darkest at the spine, strongest
    // while the sheet is low over that page.
    function turnShadow(side) {
        const geometry = new THREE.PlaneGeometry(W, H);
        geometry.translate(side === 'right' ? W / 2 : -W / 2, 0, 0);
        const material = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            uniforms: { uOpacity: { value: 0 }, uRight: { value: side === 'right' ? 1 : 0 } },
            vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `uniform float uOpacity, uRight; varying vec2 vUv;
                void main() {
                    float fromSpine = uRight > 0.5 ? vUv.x : 1.0 - vUv.x;
                    gl_FragColor = vec4(0.08, 0.05, 0.02, uOpacity * pow(1.0 - fromSpine, 1.6));
                }`
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.z = -0.3;
        mesh.visible = false;
        return mesh;
    }
    const shadowLeft = turnShadow('left');
    const shadowRight = turnShadow('right');
    group.add(shadowLeft, shadowRight);

    // ---------- boards: worn leather, brass corner caps and clasp ----------

    const boardGeometry = new THREE.BoxGeometry(W + OV, H + 2 * OV, BOARD_T);
    boardGeometry.translate((W + OV) / 2, 0, 0);
    const sides = materials.leatherDark;
    const wear = wearTextures(assets, W + OV, H + 2 * OV);
    const outerCover = () => new THREE.MeshStandardMaterial({ normalMap: materials.leather.normalMap, normalScale: new THREE.Vector2(2.6, 2.6), roughnessMap: wear.roughness, roughness: 1 });
    const inside = () => new THREE.MeshStandardMaterial({ normalMap: materials.leather.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.9 });
    const coverFront = outerCover();
    const coverIntro = introCover(coverFront);
    const coverInside = inside();
    const backInside = inside();
    const backOutside = outerCover();
    // Box faces: +x, -x, +y, -y, +z (front), -z (back)
    const coverPivot = new THREE.Group();
    const cover = new THREE.Mesh(boardGeometry, [sides, sides, sides, sides, coverFront, coverInside]);
    coverPivot.add(cover);
    const backPivot = new THREE.Group();
    const backBoard = new THREE.Mesh(boardGeometry, [sides, sides, sides, sides, backInside, backOutside]);
    backPivot.add(backBoard);
    group.add(coverPivot, backPivot);

    function cornerCaps(parent, z) {
        const s = 44;
        const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-s, 0), new THREE.Vector2(0, -s)]);
        const geometry = new THREE.ExtrudeGeometry(shape, { depth: 2.5, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.5, bevelSegments: 2 });
        [1, -1].forEach(sy => {
            const cap = new THREE.Mesh(geometry, materials.brass);
            cap.position.set(W + OV, sy * (H / 2 + OV), z);
            cap.scale.set(1, sy, 1);
            parent.add(cap);
        });
    }
    cornerCaps(backBoard, BOARD_T / 2);
    cornerCaps(backBoard, -BOARD_T / 2 - 3.6);
    cornerCaps(cover, BOARD_T / 2);
    cornerCaps(cover, -BOARD_T / 2 - 3.6);

    // The clasp: a stitched leather strap from the back board, wrapped over the fore-edge onto the
    // cover, ending in a brass lock plate with a keyhole. Fastened only while the book is closed;
    // when it's unlocked (the HTML clasp's .is-unbuckling) the strap swings off the cover. The
    // HTML clasp (invisible, left out of the cover capture) lies over it and takes the click.
    const claspEl = html.bookEl.querySelector('.clasp');
    const clasp = buildClasp(assets, W, H, OV);
    clasp.group.position.set(W + OV, 0, BOARD_T / 2);
    cover.add(clasp.group);
    let unlockState = 0; // 0 fastened … 1 off the cover
    let lastSync = 0;

    // A frayed ribbon bookmark hanging from the spine below the pages.
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(14, 120), new THREE.MeshStandardMaterial({ map: ribbonTexture(assets), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.55 }));
    ribbon.position.set(9, -(H / 2) - 52, 46); // (in front of the stand's lip)
    ribbon.rotation.z = 0.08;
    group.add(ribbon);

    // The reading stand: a wooden lip the book rests on.
    const lip = new THREE.Mesh(new THREE.BoxGeometry(2 * (W + OV) + 60, 30, 70), materials.woodStand);
    lip.position.set(0, -(H / 2 + OV) - 13, 8);
    group.add(lip);

    // ---------- thumb tabs deep in the book ----------

    // Each chapter's tab is printed on one sheet (captured with it); the tabs of sheets further
    // down are drawn here, behind the static pages, seen through the holes: on the right while
    // the chapter is ahead, on the left once it's behind, each at its sheet's depth.
    const chapters = [...stageEl.querySelectorAll('.book > .leaf > .face--front .thumb-tab.is-here')].map(el => ({
        i: Number([...el.classList].find(c => /^thumb-tab--\d+$/.test(c)).split('--')[1]),
        leaf: leafEls.indexOf(el.closest('.leaf')),
        numeral: el.querySelector('.thumb-numeral').textContent.trim(),
        color: getComputedStyle(el).getPropertyValue('--tab-color').trim() || '#6e1717'
    }));
    const tabs = [];
    chapters.forEach(chapter => {
        ['right', 'left'].forEach(side => {
            const r = NOTCH / 2;
            const map = assets.canvasTexture(128, 128, (g, w) => {
                const shade = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
                shade.addColorStop(0, chapter.color);
                shade.addColorStop(0.52, chapter.color);
                shade.addColorStop(1, 'rgba(0,0,0,0.85)');
                g.fillStyle = chapter.color;
                g.fillRect(0, 0, w, w);
                g.globalAlpha = 0.55;
                g.fillStyle = shade;
                g.fillRect(0, 0, w, w);
                g.globalAlpha = 1;
                g.fillStyle = '#ecd08a';
                g.font = '700 34px Cinzel, serif';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.shadowColor = 'rgba(0,0,0,0.6)';
                g.shadowBlur = 3;
                g.fillText(chapter.numeral, side === 'right' ? w * 0.3 : w * 0.7, w / 2 + 2);
            });
            const material = new THREE.MeshStandardMaterial({ map, emissiveMap: map, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.6 });
            const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 32, side === 'right' ? Math.PI / 2 : -Math.PI / 2, Math.PI), material);
            mesh.position.set(side === 'right' ? W : -W, H / 2 - (H * 0.08 + chapter.i * (NOTCH + 10) + r), -0.7);
            mesh.userData = { chapter, side };
            mesh.visible = false;
            group.add(mesh);
            tabs.push(mesh);
        });
    });
    function updateTabs(rightLeaf, leftLeaf, rightThickness, leftThickness) {
        const slots = { right: rightEdge.material.uniforms.uTabs.value, left: leftEdge.material.uniforms.uTabs.value };
        slots.right.forEach(v => { v.w = 0; });
        slots.left.forEach(v => { v.w = 0; });
        tabs.forEach(tab => {
            const at = tab.userData.chapter.leaf;
            if (tab.userData.side === 'right') {
                tab.visible = rightLeaf !== null && at > rightLeaf;
                if (tab.visible) tab.position.x = W + rightThickness * (at - rightLeaf) / Math.max(1, LEAVES - 1 - rightLeaf);
            } else {
                tab.visible = leftLeaf !== null && at < leftLeaf;
                if (tab.visible) tab.position.x = -W - leftThickness * (leftLeaf - at) / Math.max(1, leftLeaf);
            }
            // Every sheet is cut at every other chapter's height: down to a deeper tab the cut is a
            // socket; on the side where the chapter's tab isn't, it goes through every sheet to
            // the board (an empty notch).
            const slot = slots[tab.userData.side][tab.userData.chapter.i % TAB_SLOTS];
            const leaf = tab.userData.side === 'right' ? rightLeaf : leftLeaf;
            const thickness = tab.userData.side === 'right' ? rightThickness : leftThickness;
            if (tab.visible) slot.set(Math.abs(tab.position.x), tab.position.y, 0, 1);
            else if (leaf !== null && at === leaf) slot.set(W, tab.position.y, 0, 1); // (printed on the page on show)
            else if (leaf !== null) slot.set(W + thickness + 2, tab.position.y, 1, 1);
        });
    }

    // ---------- a turning leaf: a curled sheet, shaded by its curl ----------

    class TurningLeaf {
        constructor(j) {
            this.leaf = j;
            this.geometry = new THREE.PlaneGeometry(W, H, SEG, 1);
            this.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.geometry.attributes.position.count * 3).fill(1), 3));
            this.xs = new Float32Array(SEG + 1);
            this.zs = new Float32Array(SEG + 1);
            this.light = new Float32Array(SEG + 1);
            this.phis = new Float32Array(SEG + 1);
            this.front = new THREE.Mesh(this.geometry, pageMaterial(null, { shaded: true }));
            this.back = new THREE.Mesh(this.geometry, pageMaterial(null, { mirrored: true, shaded: true }));
            this.group = new THREE.Group();
            this.group.add(this.front, this.back);
            group.add(this.group);
        }

        setImages(front, back) {
            setPageMap(this.front.material, front);
            setPageMap(this.back.material, back);
        }

        // theta: 0 = lying on the right, PI = lying on the left. bend: how far the free edge lags.
        // `above`: the curl of the sheet turning just ahead of this one (several turn at once in
        // a quick run of pages); this one stays under it all along its width (`dir`: the way the
        // pages turn), or its free half, curling less, would pass up through the other sheet.
        update(theta, bend, above = null, dir = 1) {
            const ds = W / SEG;
            let x = 0;
            let z = 0;
            this.light[0] = 0.62 + 0.38 * Math.abs(Math.cos(theta));
            for (let c = 1; c <= SEG; c++) {
                let phi = theta + bend * Math.pow((c - 0.5) / SEG, 1.7);
                if (above) phi = dir > 0 ? Math.min(phi, above[c] - 0.004) : Math.max(phi, above[c] + 0.004);
                phi = Math.min(Math.PI, Math.max(0, phi));
                this.phis[c] = phi;
                x += ds * Math.cos(phi);
                z += ds * Math.sin(phi);
                this.xs[c] = x;
                this.zs[c] = z;
                // A surface turned away from the reader is darker (flat: exactly as captured).
                this.light[c] = 0.62 + 0.38 * Math.abs(Math.cos(phi));
            }
            const position = this.geometry.attributes.position;
            const color = this.geometry.attributes.color;
            for (let v = 0; v < position.count; v++) {
                const c = v % (SEG + 1);
                position.setX(v, this.xs[c]);
                position.setZ(v, this.zs[c]);
                color.setXYZ(v, this.light[c], this.light[c], this.light[c]);
            }
            position.needsUpdate = true;
            color.needsUpdate = true;
        }

        dispose() {
            group.remove(this.group);
            this.geometry.dispose();
            this.front.material.dispose();
            this.back.material.dispose();
        }
    }
    const sheets = new Map(); // leaf -> TurningLeaf, while it moves
    // Sheets are reused (a new one costs a frame its buffers and materials when a turn starts).
    const pool = [];
    const takeSheet = j => {
        const sheet = pool.pop() || new TurningLeaf(j);
        sheet.leaf = j;
        sheet.group.visible = true;
        return sheet;
    };
    const releaseSheet = sheet => {
        sheet.group.visible = false;
        if (pool.length < 12) pool.push(sheet);
        else sheet.dispose();
    };

    // ---------- per frame: mirror the HTML book ----------

    let placement = { x: 0, y: 0 };
    let shift = 0;
    // Returns true when this frame shows the whole book as the HTML book has it (so the HTML
    // book can be hidden while leaves move); false if an image isn't captured yet.
    function sync() {
        const angles = html.angles;
        const flights = html.flights;
        let complete = true;
        moving = flights.size > 0;

        // Boards: the cover swings open toward the reader; the back cover closes over the end.
        const open = Math.min(1, Math.max(0, -angles[0] / 180));
        const closing = Math.min(1, Math.max(0, -angles[LEAVES - 1] / 180));
        coverPivot.rotation.y = angles[0] * DEG;
        coverPivot.position.z = 3 + (BLOCK_Z - BOARD_T / 2 - 3) * open;
        backPivot.rotation.y = angles[LEAVES - 1] * DEG;
        backPivot.position.z = (BLOCK_Z - BOARD_T / 2) + (3 - (BLOCK_Z - BOARD_T / 2)) * closing;
        // A closed book is centred on its cover (as the HTML book does).
        shift = (closing - (1 - open)) * W / 2;
        group.position.set(placement.x + shift, placement.y, 0);
        // The clasp: glints run round its rim now and then (more often under the pointer).
        // Unlocked (the HTML clasp's .is-unbuckling, set however the book is opened) it swings
        // off the cover and tucks away behind the fore-edge; it's always gone before the cover has
        // opened a few degrees, and fastens again if the cover falls back shut.
        const now = performance.now();
        if (open < 0.999) coverIntro.update(now);
        const dt = Math.min(0.1, (now - (lastSync || now)) / 1000);
        lastSync = now;
        const unbuckling = !!claspEl && claspEl.classList.contains('is-unbuckling');
        const unlockTarget = unbuckling || open > 0.001 ? 1 : 0;
        unlockState += Math.sign(unlockTarget - unlockState) * Math.min(Math.abs(unlockTarget - unlockState), dt / 0.45);
        unlockState = Math.max(unlockState, Math.min(1, open / 0.05));
        const swing = Math.min(1, unlockState / 0.65);
        const tuck = Math.max(0, (unlockState - 0.5) / 0.5);
        clasp.flap.rotation.y = (1 - Math.pow(1 - swing, 3)) * 1.9;
        clasp.group.scale.x = 1 - 0.99 * tuck * tuck;
        clasp.group.visible = tuck < 1;
        if (clasp.group.visible) clasp.shine(now, !!claspEl && claspEl.matches(':hover'));

        // Sheets in motion follow their HTML leaf; leaves lying flat show as the static pages.
        let rightLeaf = null;
        let leftLeaf = null;
        let onLeft = 0;
        let shadeR = 0;
        let shadeL = 0;
        const turning = [];
        for (let j = 1; j <= LEAVES - 2; j++) {
            const angle = angles[j];
            onLeft += Math.min(1, Math.max(0, -angle / 180));
            const shown = leafEls[j].style.visibility !== 'hidden';
            const flight = flights.get(j);
            const flat = !flight && (angle > -0.01 || angle < -179.99);
            if (!shown) continue;
            if (flat) {
                if (angle > -90) { if (rightLeaf === null) rightLeaf = j; } else leftLeaf = j;
                continue;
            }
            let sheet = sheets.get(j);
            if (!sheet) { sheet = takeSheet(j); sheets.set(j, sheet); }
            const front = texture(j, 'front');
            const back = texture(j, 'back');
            if (!front || !back) complete = false;
            sheet.setImages(front, back);
            const theta = -angle * DEG;
            turning.push({ sheet, theta, bend: -(flight?.bendAngle || 0) * DEG });
            sheet.group.position.z = 0.3 + (theta > Math.PI / 2 ? j : LEAVES - j) * 0.02;
            sheet.used = true;
            if (theta < Math.PI / 2) shadeR = Math.max(shadeR, Math.sin(2 * theta));
            else shadeL = Math.max(shadeL, Math.sin(2 * (Math.PI - theta)));
        }
        // Curl them in the order they go (the one ahead first), each kept under the one ahead.
        const dir = html.flightDirection < 0 ? -1 : 1;
        if (dir < 0) turning.reverse();
        turning.forEach(({ sheet, theta, bend }, k) => sheet.update(theta, bend, k ? turning[k - 1].sheet.phis : null, dir));
        sheets.forEach((sheet, j) => {
            if (!sheet.used) { releaseSheet(sheet); sheets.delete(j); }
            sheet.used = false;
        });

        if (rightLeaf !== null && closing < 0.5) {
            const image = texture(rightLeaf, 'front');
            if (image) setPageMap(rightPage.material, image); else complete = false;
        }
        if (leftLeaf !== null && open > 0.5) {
            const image = texture(leftLeaf, 'back');
            if (image) setPageMap(leftPage.material, image); else complete = false;
        }
        rightPage.visible = rightLeaf !== null && closing < 0.5;
        leftPage.visible = leftLeaf !== null && open > 0.5;
        rightPage.userData.leaf = rightLeaf;
        leftPage.userData.leaf = leftLeaf;

        shadowRight.material.uniforms.uOpacity.value = 0.42 * shadeR;
        shadowLeft.material.uniforms.uOpacity.value = 0.42 * shadeL;
        shadowRight.visible = shadeR > 0.01 && rightPage.visible;
        shadowLeft.visible = shadeL > 0.01 && leftPage.visible;

        // Page edges: the block on each side follows the leaves (read pages pile up on the left),
        // only with paper under that side and at least a pixel thick.
        const read = Math.max(0, Math.min(1, onLeft / Math.max(1, LEAVES - 2)));
        // (A closed board covers its block: thinner than the board's overhang until it opens.)
        const leftThick = Math.min(STACK_MAX * read, OV - 2 + STACK_MAX * (1 - closing));
        const rightThick = Math.min(STACK_MAX * (1 - read), OV - 2 + STACK_MAX * open);
        leftEdge.scale.x = W + leftThick;
        rightEdge.scale.x = W + rightThick;
        leftEdge.material.uniforms.uWidth.value = W + leftThick;
        rightEdge.material.uniforms.uWidth.value = W + rightThick;
        leftEdge.material.uniforms.uThick.value = leftThick;
        rightEdge.material.uniforms.uThick.value = rightThick;
        leftEdge.visible = leftThick >= 1 && leftPage.visible;
        rightEdge.visible = rightThick >= 1 && rightPage.visible;
        updateTabs(rightPage.visible ? rightLeaf : null, leftPage.visible ? leftLeaf : null, rightThick, leftThick);
        return complete;
    }

    // Where the HTML book lies on screen (its spine centre, in the scene's coordinates).
    function place({ x, y }) {
        placement = { x, y };
    }

    // Covers and endpapers first, then the open spread and its neighbours, then every page
    // small (for riffles) in idle time.
    async function start() {
        const [front, coverIn, backIn, back] = await Promise.all([snap(0, 'front'), snap(0, 'back'), snap(LEAVES - 1, 'front'), snap(LEAVES - 1, 'back')]);
        // (The HTML book re-paginated meanwhile: the scene builds a new 3D book for it.)
        if (disposed || !front || !coverIn || !backIn || !back) return;
        // The cover as its intro begins (nothing written or tooled yet), and where its letters are.
        const coverFace = faceEl(0, 'front');
        const firstCanvas = await snapshotFace(coverFace, { scale: SNAP_FULL, first: true });
        if (disposed) return;
        const firstTexture = new THREE.CanvasTexture(firstCanvas);
        firstTexture.colorSpace = THREE.SRGBColorSpace;
        const nameEl = coverFace.querySelector('.cover-name');
        coverIntro.set(wear.apply(firstTexture), {
            rects: measureFace(coverFace, '.ink-letter'),
            chars: [...coverFace.querySelectorAll('.ink-letter')].map(el => el.textContent),
            style: nameEl ? getComputedStyle(nameEl) : null,
            size: [coverFace.offsetWidth, coverFace.offsetHeight]
        }, measureFace(coverFace, '.cover-crest')[0]);
        firstTexture.dispose();
        coverFront.map = wear.apply(front);
        coverInside.map = coverIn;
        backInside.map = backIn;
        backOutside.map = wear.apply(back);
        [coverFront, coverInside, backInside, backOutside].forEach(m => { m.needsUpdate = true; });
        preload(true);
        setTimeout(() => {
            for (let j = 1; j <= LEAVES - 2; j++) ['front', 'back'].forEach(side => snap(j, side, 'low', false));
        }, 1500);
    }
    // The open spread and two leaves either way, in full.
    function preload(urgent = false) {
        const s = Math.max(1, html.spread);
        for (let j = s - 2; j <= s + 2; j++) {
            if (!isPaper(j)) continue;
            ['front', 'back'].forEach(side => {
                const soon = urgent && Math.abs(j - s + 0.5) < 1;
                snap(j, side, 'full', soon);
                if (awaitsInk(j, side)) snap(j, side, 'blank', soon || Math.abs(j - s + 0.5) < 2);
            });
        }
    }

    // A tiny turning sheet, so the renderer compiles its shaders while loading. Returns its removal.
    function warmUp() {
        // (Its spare sheets go to the pool afterwards, so the first turns don't build any.)
        const warm = Array.from({ length: 4 }, () => takeSheet(-1));
        warm.forEach(sheet => {
            sheet.setImages(coverFront.map, coverInside.map);
            sheet.update(Math.PI / 2, 0.5);
            sheet.group.scale.setScalar(0.001);
        });
        return () => warm.forEach(sheet => { sheet.group.scale.setScalar(1); releaseSheet(sheet); });
    }

    function dispose() {
        disposed = true;
        if (html.inkGate) html.inkGate = null;
        observer.disconnect();
        sheets.forEach(sheet => sheet.dispose());
        pool.forEach(sheet => sheet.dispose());
        ready.forEach(t => t.dispose());
        group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }

    return {
        group, W, H, OV, LEAVES, leafEls, leftPage, rightPage, tabs, STACK: STACK_MAX,
        start, sync, place, preload, warmUp, dispose,
        playIntro: coverIntro.play,
        get shift() { return shift; },
        captures: () => ({ count: captureStats.count, avgMs: Math.round(captureStats.ms / Math.max(1, captureStats.count)), lastMs: Math.round(captureStats.last), queued: jobs.length })
    };
}

// The front cover's intro and its gold. The cover is captured twice, as its intro begins
// (`set`: blank leather) and as it ends (the material's map); the shader shows the one or the
// other part by part, as the HTML cover's intro does: the tooling and flourishes draw in, the
// crest from the top down, and the name ink in whole letters, one after another (45 ms
// apart); then a glint of foil runs across the letters every 7 s. Which letter a pixel of the
// name belongs to comes from a letter map: each glyph drawn in the cover's font where the
// HTML cover has it, its pixels holding its number, so a letter shows whole, swashes and all.
// Gold leaf (told apart by its colour) catches a sheen that follows the pointer, and glows a
// little so it reads in the dim room.
function introCover(material) {
    const uniforms = {
        uBase: { value: null },
        uLetterMap: { value: null },
        uTime: { value: 1000 },
        uLetterCount: { value: 0 },
        uCrest: { value: new THREE.Vector4(2, 2, 2, 2) },
        uName: { value: new THREE.Vector4(2, 2, 2, 2) },
        uSheen: { value: 0 }
    };
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
                uniform sampler2D uBase, uLetterMap;
                uniform float uTime, uLetterCount, uSheen;
                uniform vec4 uCrest, uName;`)
            .replace('#include <map_fragment>', `#ifdef USE_MAP
                vec2 uv = vMapUv;
                vec4 finalColor = texture2D( map, uv );
                vec4 firstColor = texture2D( uBase, uv );
                float shown = smoothstep( 0.3, 2.1, uTime );
                if ( uv.x > uCrest.x && uv.x < uCrest.z && uv.y > uCrest.y && uv.y < uCrest.w ) {
                    float down = ( uCrest.w - uv.y ) / ( uCrest.w - uCrest.y );
                    shown = smoothstep( down - 0.12, down, ( uTime - 0.3 ) / 1.6 * 1.12 );
                }
                float foil = 0.0;
                if ( uv.x > uName.x && uv.x < uName.z && uv.y > uName.y && uv.y < uName.w ) {
                    vec4 mark = texture2D( uLetterMap, uv );
                    // (A pixel of no letter, the glow around them, comes with the last one.)
                    float i = mark.a > 0.5 ? floor( mark.r * 255.0 + 0.5 ) - 1.0 : uLetterCount - 1.0;
                    float start = 0.6 + i * 0.045;
                    shown = smoothstep( start, start + 0.5, uTime );
                    float phase = mod( uTime - 3.5 - i * 0.055, 7.0 );
                    foil = mark.a > 0.5 ? max( 0.0, 1.0 - abs( phase - 0.245 ) / 0.245 ) : 0.0;
                }
                vec4 texelColor = mix( firstColor, finalColor, shown );
                float gold = smoothstep( 0.12, 0.35, texelColor.r - texelColor.b ) * smoothstep( 0.15, 0.4, texelColor.r );
                float lane = uv.x * 0.75 + uv.y * 0.35;
                float sheen = exp( -pow( ( lane - ( 0.55 + uSheen * 0.55 ) ) / 0.09, 2.0 ) );
                diffuseColor *= texelColor;
                diffuseColor.rgb *= 1.0 + gold * ( 0.75 * foil + 0.55 * sheen );
                totalEmissiveRadiance += texelColor.rgb * gold * 0.22;
            #endif`);
    };
    material.customProgramCacheKey = () => 'cover-intro';

    let started = null;
    let pointer = 0;
    let sheen = 0;
    window.addEventListener('pointermove', event => { pointer = (event.clientX / window.innerWidth) * 2 - 1; }, { passive: true });
    return {
        set(base, name, crest) {
            uniforms.uBase.value = base;
            const toUv = r => new THREE.Vector4(r.x0 - 0.01, 1 - r.y1 - 0.01, r.x1 + 0.01, 1 - r.y0 + 0.01);
            const { rects, chars, style, size } = name;
            if (rects.length && style) {
                uniforms.uLetterMap.value?.dispose();
                uniforms.uLetterMap.value = letterMap(rects, chars, style, size);
                uniforms.uLetterCount.value = rects.length;
                const v = rects.map(toUv);
                uniforms.uName.value.set(Math.min(...v.map(r => r.x)) - 0.06, Math.min(...v.map(r => r.y)) - 0.06, Math.max(...v.map(r => r.z)) + 0.06, Math.max(...v.map(r => r.w)) + 0.06);
            }
            if (crest) uniforms.uCrest.value.copy(toUv(crest));
            uniforms.uTime.value = 0;
            material.needsUpdate = true;
        },
        // From the start (or already played: `done`).
        play(done = false) { started = done ? -1e9 : performance.now(); },
        update(now) {
            uniforms.uTime.value = started === null ? 0 : (now - started) / 1000;
            sheen += (pointer - sheen) * 0.05;
            uniforms.uSheen.value = sheen;
        }
    };
}

// The cover name's letter map: each glyph drawn (a little bolder, to take in its edges) where
// the HTML cover lays it out, its pixels holding its number + 1 in red (each letter is its own
// inline block there, so drawing them one by one matches). Glyphs are drawn one at a time on a
// scratch canvas and copied in as whole numbers (no blending at their edges).
function letterMap(rects, chars, style, [w, h]) {
    const k = 2;
    const width = Math.round(w * k);
    const height = Math.round(h * k);
    const out = new ImageData(width, height);
    const size = parseFloat(style.fontSize) * k;
    const pad = Math.ceil(size * 1.2);
    const scratch = document.createElement('canvas');
    const g = scratch.getContext('2d', { willReadFrequently: true });
    rects.forEach((r, i) => {
        const x0 = Math.max(0, Math.floor(r.x0 * width) - pad);
        const y0 = Math.max(0, Math.floor(r.y0 * height) - pad);
        const x1 = Math.min(width, Math.ceil(r.x1 * width) + pad);
        const y1 = Math.min(height, Math.ceil(r.y1 * height) + pad);
        scratch.width = x1 - x0;
        scratch.height = y1 - y0;
        g.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
        g.textBaseline = 'alphabetic';
        g.lineJoin = 'round';
        g.lineWidth = 6 * k;
        g.fillStyle = g.strokeStyle = '#fff';
        const char = chars[i] || '';
        const m = g.measureText(char);
        const boxH = (r.y1 - r.y0) * height;
        const baseline = r.y0 * height + (boxH - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
        g.strokeText(char, r.x0 * width - x0, baseline - y0);
        g.fillText(char, r.x0 * width - x0, baseline - y0);
        const glyph = g.getImageData(0, 0, scratch.width, scratch.height).data;
        for (let y = 0; y < scratch.height; y++) {
            for (let x = 0; x < scratch.width; x++) {
                if (glyph[(y * scratch.width + x) * 4 + 3] < 40) continue;
                const p = ((height - 1 - (y0 + y)) * width + x0 + x) * 4; // (rows bottom-up, as the texture's v)
                out.data[p] = i + 1;
                out.data[p + 3] = 255;
            }
        }
    });
    const t = new THREE.DataTexture(out.data, width, height, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
}

// The clasp, in the cover's coordinates with its origin at the cover's fore-edge (front face).
// Sized like the HTML clasp (21% of the board wide, 8.5% tall): a stitched leather strap held at
// the fore-edge by a brass keeper, ending in a brass lock plate (a pointed oval with a polished
// raised rim, a ring round the keyhole, two pins). `flap` is the part that swings open (hinged
// at the fore-edge); `shine(now, hover)` moves the glints that run round the rim.
function buildClasp(assets, W, H, OV) {
    const { materials } = assets;
    const boardH = H + 2 * OV;
    const length = (W + OV) * 0.21 - W * 0.035; // on the cover, up to the fore-edge
    const strapH = boardH * 0.085 * 0.72;
    const T = 2.2; // leather thickness

    // Leather: brown, darker along its edges, a stitched line inset, a little grain.
    const leatherMap = assets.canvasTexture(256, 64, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#6a4524');
        grad.addColorStop(0.5, '#523319');
        grad.addColorStop(1, '#341f0d');
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 500; i++) {
            g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,220,170'},${Math.random() * 0.08})`;
            g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1);
        }
        g.strokeStyle = 'rgba(0,0,0,0.5)';
        g.lineWidth = 3;
        g.strokeRect(1.5, 1.5, w - 3, h - 3);
        g.setLineDash([7, 5]);
        g.lineWidth = 2;
        g.strokeStyle = 'rgba(214,184,120,0.55)';
        g.strokeRect(10, 9, w - 4, h - 18);
    });
    const leather = new THREE.MeshStandardMaterial({ map: leatherMap, bumpMap: leatherMap, bumpScale: 0.6, roughness: 0.72 });
    const brass = materials.brass; // (with patina, like the corner caps)
    const polished = materials.brass.clone(); // (the plate, rubbed bright by hands)
    polished.color = new THREE.Color(0xf0c26a);
    polished.roughness = 0.42;
    polished.envMapIntensity = 2.6;
    polished.emissive = new THREE.Color(0x5c3c12); // (a steady warm base: the room is too dim to light it)
    const rimBrass = polished.clone();
    rimBrass.roughness = 0.28;
    rimBrass.envMapIntensity = 3.4;
    rimBrass.emissive = new THREE.Color(0x7a5218);
    const dark = new THREE.MeshBasicMaterial({ color: 0x0b0704 });

    // UVs spanning the shape's box (ExtrudeGeometry's are in units).
    const fitUv = geometry => {
        geometry.computeBoundingBox();
        const { min, max } = geometry.boundingBox;
        const pos = geometry.attributes.position;
        const uv = geometry.attributes.uv;
        for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - min.x) / (max.x - min.x), (pos.getY(i) - min.y) / (max.y - min.y));
        uv.needsUpdate = true;
        return geometry;
    };
    const extrude = (shape, depth, bevel) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 28 });

    const group = new THREE.Group();
    const flap = new THREE.Group(); // hinged at the fore-edge (x = 0)
    group.add(flap);

    // The strap on the cover: square at the fore-edge, rounded under the plate.
    const r = strapH / 2;
    const strapShape = new THREE.Shape();
    strapShape.moveTo(2, -r);
    strapShape.lineTo(-length + r, -r);
    strapShape.absarc(-length + r, 0, r, -Math.PI / 2, -Math.PI * 1.5, true);
    strapShape.lineTo(2, r);
    strapShape.lineTo(2, -r);
    const strap = new THREE.Mesh(fitUv(extrude(strapShape, T, 0.6)), leather);
    strap.position.z = 0.2;
    flap.add(strap);
    // Where it bends round the fore-edge (and on, to the back board, out of sight).
    const bend = new THREE.Mesh(new THREE.CylinderGeometry(T + 1.2, T + 1.2, strapH + 1.2, 16, 1, false, 0, Math.PI), leather);
    bend.position.set(2, 0, -0.5);
    group.add(bend);

    // The keeper: a brass band round the strap near the edge, with a rivet.
    const kh = strapH + 5;
    const keeperShape = new THREE.Shape();
    keeperShape.moveTo(-3.5, -kh / 2);
    keeperShape.lineTo(3.5, -kh / 2);
    keeperShape.lineTo(3.5, kh / 2);
    keeperShape.lineTo(-3.5, kh / 2);
    keeperShape.lineTo(-3.5, -kh / 2);
    const keeper = new THREE.Mesh(extrude(keeperShape, 1, 0.8), brass);
    keeper.position.set(-11, 0, T + 0.4);
    flap.add(keeper);
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8), polished);
    rivet.scale.z = 0.6;
    rivet.position.set(-11, 0, T + 2.6);
    flap.add(rivet);

    // The lock plate: a pointed oval.
    const pw = Math.min(strapH * 1.0, 48);
    const ph = strapH * 1.6;
    const oval = (k, path = new THREE.Shape()) => {
        path.moveTo(0, (ph / 2) * k);
        path.bezierCurveTo(pw * 0.62 * k, ph * 0.34 * k, pw * 0.62 * k, -ph * 0.34 * k, 0, -(ph / 2) * k);
        path.bezierCurveTo(-pw * 0.62 * k, -ph * 0.34 * k, -pw * 0.62 * k, ph * 0.34 * k, 0, (ph / 2) * k);
        return path;
    };
    const plateX = -length + r * 1.1;
    const plateZ = T + 0.6;
    const plate = new THREE.Mesh(extrude(oval(1), 1.2, 1.1), polished);
    plate.position.set(plateX, 0, plateZ);
    flap.add(plate);
    // Its raised rim (an oval band).
    const rimShape = oval(1);
    rimShape.holes.push(oval(0.8, new THREE.Path()));
    const rim = new THREE.Mesh(extrude(rimShape, 0.8, 0.7), rimBrass);
    rim.position.set(plateX, 0, plateZ + 2.3);
    flap.add(rim);
    // The keyhole in a ring.
    const ring = new THREE.Mesh(new THREE.TorusGeometry(pw * 0.17, 1.2, 10, 32), rimBrass);
    ring.position.set(plateX, 0, plateZ + 2.4);
    flap.add(ring);
    const k = pw * 0.07;
    const keyRound = new THREE.Mesh(new THREE.CircleGeometry(k, 20), dark);
    keyRound.position.set(plateX, k * 0.9, plateZ + 2.45);
    const keySlot = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-k * 0.45, k * 0.9), new THREE.Vector2(-k * 0.8, -k * 2.1), new THREE.Vector2(k * 0.8, -k * 2.1), new THREE.Vector2(k * 0.45, k * 0.9)])), dark);
    keySlot.position.set(plateX, 0, plateZ + 2.45);
    flap.add(keyRound, keySlot);
    [1, -1].forEach(sy => {
        const pin = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), rimBrass);
        pin.scale.z = 0.7;
        pin.position.set(plateX, sy * ph * 0.3, plateZ + 2.6);
        flap.add(pin);
    });

    // Glints: a small four-pointed star of light that runs down the rim's right side now and
    // then (the candle is on the left), and a twinkle on the ring.
    const star = assets.canvasTexture(64, 64, (g, w) => {
        const c = w / 2;
        const core = g.createRadialGradient(c, c, 0, c, c, c * 0.45);
        core.addColorStop(0, 'rgba(255,255,240,1)');
        core.addColorStop(0.3, 'rgba(255,236,190,0.7)');
        core.addColorStop(1, 'rgba(255,210,140,0)');
        g.fillStyle = core;
        g.fillRect(0, 0, w, w);
        g.fillStyle = 'rgba(255,245,215,0.9)';
        [[1, 0.06], [0.06, 1]].forEach(([sx, sy]) => {
            g.beginPath();
            g.ellipse(c, c, c * sx, c * sy, 0, 0, Math.PI * 2);
            g.fill();
        });
    });
    const glintMaterial = () => new THREE.SpriteMaterial({ map: star, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false, opacity: 0 });
    const runner = new THREE.Sprite(glintMaterial());
    const twinkle = new THREE.Sprite(glintMaterial());
    flap.add(runner, twinkle);
    const rimPath = oval(0.9);
    const point = new THREE.Vector2();
    let cycleStart = 0;
    function shine(now, hover) {
        const period = hover ? 1700 : 4600;
        if (now - cycleStart > period) cycleStart = now;
        const t = now - cycleStart;
        // Down the right side of the rim, from the top point to the bottom one (0.9 s).
        const u = Math.min(1, t / 900);
        rimPath.getPoint(0.02 + u * 0.46, point);
        const a = Math.sin(Math.PI * u);
        runner.position.set(plateX + point.x, point.y, plateZ + 4);
        runner.material.opacity = a * 0.95;
        runner.scale.setScalar(8 + 14 * a);
        runner.material.rotation = u * 1.2;
        // The ring twinkles as the runner passes its middle.
        const v = Math.max(0, Math.min(1, (t - 350) / 450));
        const b = Math.sin(Math.PI * v);
        twinkle.position.set(plateX - pw * 0.12, pw * 0.12, plateZ + 4.2);
        twinkle.material.opacity = b * 0.8;
        twinkle.scale.setScalar(5 + 11 * b);
    }
    return { group, flap, shine };
}

// Wear for the leather covers: scuffed, rubbed lighter (and shinier) at the edges and corners
// where hands hold the book, a few scratches, and cracks along the spine. `apply` paints it
// over a captured cover; `roughness` is lower where the leather is rubbed smooth.
function wearTextures(assets, w, h) {
    const seeded = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const marks = [];
    for (let i = 0; i < 70; i++) {
        const edge = seeded() < 0.7;
        const x = edge ? (seeded() < 0.5 ? seeded() * 0.12 : 0.88 + seeded() * 0.12) : seeded();
        const y = edge ? seeded() : seeded();
        marks.push({ x, y, r: 0.01 + seeded() * 0.05, a: 0.05 + seeded() * 0.12 });
    }
    const scratches = Array.from({ length: 14 }, () => ({ x: seeded(), y: seeded(), len: 0.04 + seeded() * 0.12, angle: seeded() * Math.PI, a: 0.08 + seeded() * 0.12 }));
    const paintWear = (g, cw, ch, light) => {
        // Rubbed edges and corners.
        const edgeGlow = (x0, y0, x1, y1) => {
            const grad = g.createLinearGradient(x0, y0, x1, y1);
            grad.addColorStop(0, light(0.22));
            grad.addColorStop(1, light(0));
            return grad;
        };
        [[0, 0, cw * 0.06, 0], [cw, 0, cw * 0.94, 0], [0, 0, 0, ch * 0.04], [0, ch, 0, ch * 0.96]].forEach(([x0, y0, x1, y1]) => {
            g.fillStyle = edgeGlow(x0, y0, x1, y1);
            g.fillRect(0, 0, cw, ch);
        });
        [[0, 0], [cw, 0], [0, ch], [cw, ch]].forEach(([x, y]) => {
            const r = g.createRadialGradient(x, y, 0, x, y, cw * 0.18);
            r.addColorStop(0, light(0.3));
            r.addColorStop(1, light(0));
            g.fillStyle = r;
            g.fillRect(0, 0, cw, ch);
        });
        marks.forEach(m => {
            const r = g.createRadialGradient(m.x * cw, m.y * ch, 0, m.x * cw, m.y * ch, m.r * cw);
            r.addColorStop(0, light(m.a));
            r.addColorStop(1, light(0));
            g.fillStyle = r;
            g.fillRect(m.x * cw - m.r * cw, m.y * ch - m.r * cw, m.r * cw * 2, m.r * cw * 2);
        });
        g.lineCap = 'round';
        scratches.forEach(s => {
            g.strokeStyle = light(s.a);
            g.lineWidth = Math.max(1, cw * 0.002);
            g.beginPath();
            g.moveTo(s.x * cw, s.y * ch);
            g.lineTo(s.x * cw + Math.cos(s.angle) * s.len * cw, s.y * ch + Math.sin(s.angle) * s.len * cw);
            g.stroke();
        });
        // Cracks along the spine (the cover's left edge).
        g.strokeStyle = 'rgba(0,0,0,0.35)';
        g.lineWidth = Math.max(1, cw * 0.0025);
        for (let i = 0; i < 12; i++) {
            const y = seeded() * ch;
            g.beginPath();
            g.moveTo(cw * 0.005, y);
            g.lineTo(cw * (0.02 + seeded() * 0.03), y + (seeded() - 0.5) * ch * 0.02);
            g.stroke();
        }
    };
    const roughness = assets.canvasTexture(256, Math.round(256 * h / w), (g, cw, ch) => {
        g.fillStyle = 'rgb(225,225,225)';
        g.fillRect(0, 0, cw, ch);
        paintWear(g, cw, ch, a => `rgba(0,0,0,${a * 2.2})`); // rubbed = smoother = darker here
    }, { srgb: false });
    return {
        roughness,
        apply(texture) {
            const image = texture.image;
            const c = document.createElement('canvas');
            c.width = image.width;
            c.height = image.height;
            const g = c.getContext('2d');
            g.drawImage(image, 0, 0);
            g.globalCompositeOperation = 'source-atop'; // only on the leather, not outside its corners
            paintWear(g, c.width, c.height, a => `rgba(190,200,225,${a})`);
            const t = new THREE.CanvasTexture(c);
            t.colorSpace = THREE.SRGBColorSpace;
            t.anisotropy = assets.maxAniso;
            return t;
        }
    };
}

// A dark red silk ribbon, frayed at its end.
function ribbonTexture(assets) {
    return assets.canvasTexture(32, 256, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, '#4a0d12');
        grad.addColorStop(0.5, '#8a1c24');
        grad.addColorStop(1, '#4a0d12');
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h - 26);
        for (let x = 0; x < w; x += 2) {
            g.fillStyle = x % 4 ? '#7a1820' : '#5a1218';
            g.fillRect(x, h - 26, 1.5, 6 + Math.random() * 20);
        }
        g.fillStyle = 'rgba(255,255,255,0.06)';
        for (let y = 0; y < h - 26; y += 3) g.fillRect(0, y, w, 1);
    });
}
