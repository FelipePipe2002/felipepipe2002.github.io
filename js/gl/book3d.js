// The grimoire in 3D, mirroring the HTML book (js/book/book.js) frame by frame.
//
// The HTML book is the reading layer and the controller: it lays out the pages, handles every
// input (keys, wheel, drag, page corners, clasp, thumb index, links, the wand) and animates
// each leaf's angle and bend. This module reads those angles and draws the book: the pages
// (images of the HTML ones, from captures.js), curled turning sheets with the shadow they cast,
// the leather boards (their cover intro, clasp and wear come from boards.js), the
// page-edge blocks with the deeper thumb tabs in their sockets, and the walkers' footprints.
// While nothing moves, the HTML pages lie exactly on top of these (crisp and clickable); while
// leaves move, the HTML book is hidden and this draws them.
// World units are CSS pixels; the group's origin is the spine at the pages' vertical centre.

import * as THREE from 'three';
import { pageMaterial, setPageMap, litByPage, pageLightUniforms, PAGE_LIGHT_GLSL } from './assets.js';
import { snapshotFace, measureFace } from './snapshot.js';
import { createCaptures } from './captures.js';
import { introCover, crestGlow, buildClasp, wearTextures } from './boards.js';

const STACK_MAX = 20;    // px of page edges beside the open book (the whole book on one side)
const BOARD_T = 7;       // board thickness
const BLOCK_Z = -12;     // the boards lie this far behind the page surface
const SEG = 40;          // columns of a turning sheet (its curl)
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

    // The HTML pages as images, captured as they're needed (captures.js).
    const captures = createCaptures({ html, renderer, assets });
    const { snap, texture, faceEl, awaitsInk } = captures;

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
                uReach: { value: 0 },
                uR: { value: NOTCH / 2 },
                uTabs: { value: Array.from({ length: TAB_SLOTS }, () => new THREE.Vector4()) },
                ...pageLightUniforms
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
                uniform float uPage, uThick, uR, uHalfH, uReach;
                uniform vec4 uTabs[${TAB_SLOTS}];
                varying float vX;
                varying float vY;
                ${PAGE_LIGHT_GLSL}
                float hash(float n) { return fract(sin(n) * 43758.5453); }
                float noise(float x) { float i = floor(x); float f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
                void main() {
                    float x = vX;
                    // Every sheet is cut at each chapter's height (but its own tab's): each sheet's
                    // edge dips inward in the same round notch, one line beside the next, so the
                    // edges bend around the cut (a tab, drawn over, sits in the bent stack).
                    float cut = 0.0;
                    for (int i = 0; i < ${TAB_SLOTS}; i++) {
                        vec4 t = uTabs[i];
                        if (t.w < 0.5) continue;
                        float dy = vY - t.y;
                        if (abs(dy) < uR) cut = max(cut, sqrt(uR * uR - dy * dy));
                    }
                    if (x < uPage - 0.5 && x + cut < uPage) discard; // (under the open page)
                    // (Past the deepest sheet's edge, dented like the others, is the cover board: what
                    // a hole shows there, at rest or through a lifted page.)
                    if (x + cut > uPage + uThick + 0.5) discard;
                    float outward = max(x - uPage, 0.0);
                    if (abs(vY) > uHalfH - outward) discard;
                    float s = x + cut;    // whose edge passes here
                    float k = s - uPage;  // (its depth, one sheet a pixel)
                    vec3 col;
                    {
                        // (Edges keep curving into the notch however thin the block: the deeper,
                        // the darker, so every notch reads the same.)
                        float depth = clamp(k / max(uThick + cut * 0.6, 0.001), 0.0, 1.0);
                        float line = step(0.5, fract(s * 0.5));
                        // Worn gilding: brighter patches along the edge, rubbed off in others.
                        float gild = smoothstep(0.35, 0.8, noise(vY * 0.045 + floor(s * 0.5) * 0.13));
                        vec3 paper = mix(vec3(0.95, 0.9, 0.76), vec3(0.72, 0.58, 0.33), 0.25 + 0.5 * line);
                        col = mix(paper, vec3(0.93, 0.74, 0.34), 0.45 * gild);
                        col *= mix(1.02, 0.42, depth);
                        // Inside the notch the edges are in shadow, more toward its middle.
                        col *= 1.0 - 0.3 * (cut / uR) * smoothstep(0.0, 2.0, cut);
                    }
                    col *= 1.0 - 0.35 * smoothstep(2.5, 0.0, uHalfH - outward - abs(vY));
                    gl_FragColor = vec4(col * 0.92 * pageLight(), 1.0);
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
    const sides = litByPage(materials.leatherDark.clone());
    const wear = wearTextures(assets, W + OV, H + 2 * OV);
    const outerCover = () => new THREE.MeshStandardMaterial({ normalMap: materials.leather.normalMap, normalScale: new THREE.Vector2(2.6, 2.6), roughnessMap: wear.roughness, roughness: 1 });
    const inside = () => new THREE.MeshStandardMaterial({ normalMap: materials.leather.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.9 });
    const coverFront = outerCover();
    const coverIntro = introCover(coverFront);
    const coverInside = litByPage(inside());
    const backInside = litByPage(inside());
    const backOutside = outerCover();
    const backCrest = crestGlow(backOutside);
    litByPage(coverFront);
    litByPage(backOutside);
    const capBrass = litByPage(materials.brass.clone());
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
            const cap = new THREE.Mesh(geometry, capBrass);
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

    // The reading stand: a carved oak ledge the book rests on (a moulded profile, a rounded nose
    // and a cove beneath it), a polished brass rail along its front with turned end knobs, and two
    // brass brackets. It's as wide as the book lying on it: both boards open, one closed
    // (`fitStand`, following the boards as they swing).
    const stand = new THREE.Group();
    const ledgeLength = 2 * (W + OV) - 16; // (its ends just inside the boards')
    const profile = new THREE.Shape();
    // (In the ledge's cross-section: x is depth toward the reader, y is height.)
    profile.moveTo(-36, -34);
    profile.lineTo(30, -34);
    profile.quadraticCurveTo(38, -34, 38, -26);
    profile.quadraticCurveTo(30, -20, 34, -12);
    profile.lineTo(44, -6);
    profile.quadraticCurveTo(52, -2, 48, 6);
    profile.quadraticCurveTo(44, 12, 34, 12);
    profile.lineTo(-36, 12);
    profile.lineTo(-36, -34);
    const ledgeGeometry = new THREE.ExtrudeGeometry(profile, { depth: ledgeLength, bevelEnabled: true, bevelThickness: 3, bevelSize: 2, bevelSegments: 2, curveSegments: 10 });
    ledgeGeometry.translate(0, 0, -ledgeLength / 2);
    ledgeGeometry.rotateY(-Math.PI / 2);
    const oak = assets.pbr('dark_wood', [1 / 260, 1 / 260], { color: 0x9a6a46, normalScale: 1.4, roughness: 0.55 });
    // (Grain along the ledge: the extrusion runs its length along v, so the maps turn a quarter.)
    [oak.map, oak.normalMap, oak.roughnessMap].forEach(t => { t.rotation = Math.PI / 2; });
    const ledge = new THREE.Mesh(ledgeGeometry, oak);
    stand.add(ledge);
    const railBrass = materials.brass.clone();
    railBrass.roughness = 0.35;
    railBrass.color = new THREE.Color(0xe8bf6a);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, ledgeLength - 30, 16), railBrass);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, 20, 44);
    stand.add(rail);
    const ends = [-1, 1].map(side => {
        const knob = new THREE.Mesh(new THREE.SphereGeometry(6.5, 16, 12), railBrass);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3, 16, 10), railBrass);
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(22, 40, 6), railBrass);
        stand.add(knob, post, bracket);
        return { side, knob, post, bracket };
    });
    let standSpan = null;
    function fitStand(left, right) {
        const key = `${left.toFixed(1)},${right.toFixed(1)}`;
        if (key === standSpan) return;
        standSpan = key;
        const length = Math.max(60, right - left - 16);
        const mid = (left + right) / 2;
        ledge.scale.x = length / ledgeLength;
        ledge.position.x = mid;
        rail.scale.y = Math.max(0.01, (length - 30) / (ledgeLength - 30));
        rail.position.x = mid;
        ends.forEach(({ side, knob, post, bracket }) => {
            knob.position.set(mid + side * (length / 2 - 14), 20, 44);
            post.position.set(mid + side * (length / 2 - 40), 10, 44);
            bracket.position.set(mid + side * length * 0.27, -14, 50);
        });
    }
    fitStand(-(W + OV), W + OV);
    stand.position.set(0, -(H / 2 + OV) - 13, 8);
    group.add(stand);

    // ---------- the walkers' footprints (walkers.js) ----------

    // The prints the HTML pages show on their canvas, drawn here on the 3D pages too (static or
    // curling), so they carry on through a turn: one small quad each, lying on the paper.
    const walkers = window.Portfolio.walkers;
    const PRINT_MAX = 300;
    const printGeometry = new THREE.PlaneGeometry(1, 1);
    const printAlpha = new THREE.InstancedBufferAttribute(new Float32Array(PRINT_MAX), 1);
    printGeometry.setAttribute('aAlpha', printAlpha);
    const printTexture = walkers ? new THREE.CanvasTexture(walkers.sprite) : null;
    const prints = new THREE.InstancedMesh(printGeometry, new THREE.ShaderMaterial({
        uniforms: { map: { value: printTexture }, uInk: { value: new THREE.Color().setRGB(...(walkers ? walkers.INK : [0, 0, 0]).map(v => v / 255), THREE.SRGBColorSpace) } },
        vertexShader: `
            attribute float aAlpha;
            varying float vAlpha;
            varying vec2 vUv;
            void main() {
                vUv = uv;
                vAlpha = aAlpha;
                gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
            }`,
        fragmentShader: `
            uniform sampler2D map;
            uniform vec3 uInk;
            varying float vAlpha;
            varying vec2 vUv;
            void main() {
                float a = texture2D(map, vUv).a * vAlpha;
                if (a < 0.004) discard;
                gl_FragColor = vec4(uInk, a);
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
    }), PRINT_MAX);
    prints.frustumCulled = false;
    prints.count = 0;
    group.add(prints);
    const printMatrix = new THREE.Matrix4();
    const pP = new THREE.Vector3();
    const pT = new THREE.Vector3();
    const pN = new THREE.Vector3();
    const pX = new THREE.Vector3();
    const pY = new THREE.Vector3();
    const UP = new THREE.Vector3(0, 1, 0);
    const pageOf = (j, side) => faceEl(j, side)?.querySelector(':scope > .page');
    // A surface: where a point `x` px from a page's left edge lies, and which way the paper runs
    // there (a flat page; or a curled sheet, whose back page starts at its fore-edge).
    const flatSurface = x0 => x => { pP.set(x0 + x, 0, 0); pT.set(1, 0, 0); };
    const curlSurface = (sheet, back) => x => {
        const s = back ? W - x : x;
        const c = Math.max(0, Math.min(SEG - 1e-4, (s / W) * SEG));
        const i = Math.floor(c);
        const f = c - i;
        pP.set(sheet.xs[i] + (sheet.xs[i + 1] - sheet.xs[i]) * f, 0, sheet.zs[i] + (sheet.zs[i + 1] - sheet.zs[i]) * f + sheet.group.position.z);
        pT.set(sheet.xs[i + 1] - sheet.xs[i], 0, sheet.zs[i + 1] - sheet.zs[i]).normalize();
        if (back) pT.negate();
    };
    function placePrints(page, surface, count) {
        const list = page && walkers.prints(page);
        if (!list) return count;
        for (const print of list) {
            if (count >= PRINT_MAX) break;
            surface(print.x);
            pP.y = H / 2 - print.y;
            pN.crossVectors(pT, UP);
            pP.addScaledVector(pN, 0.15);
            // Toes along the heading (page y runs down), the sole across it, mirrored for a left foot.
            const ch = Math.cos(print.heading);
            const sh = Math.sin(print.heading);
            pY.copy(pT).multiplyScalar(ch).addScaledVector(UP, -sh).multiplyScalar(walkers.PRINT.h);
            pX.copy(pT).multiplyScalar(-sh).addScaledVector(UP, -ch).multiplyScalar(walkers.PRINT.w * (print.foot < 0 ? -1 : 1));
            printMatrix.makeBasis(pX, pY, pN).setPosition(pP);
            prints.setMatrixAt(count, printMatrix);
            printAlpha.setX(count, print.alpha);
            count++;
        }
        return count;
    }
    function updatePrints(show) {
        if (!show || !walkers) {
            prints.count = 0;
            return;
        }
        let count = 0;
        if (rightPage.visible && rightPage.userData.leaf !== null) count = placePrints(pageOf(rightPage.userData.leaf, 'front'), flatSurface(0), count);
        if (leftPage.visible && leftPage.userData.leaf !== null) count = placePrints(pageOf(leftPage.userData.leaf, 'back'), flatSurface(-W), count);
        sheets.forEach((sheet, j) => {
            if (!sheet.group.visible) return;
            count = placePrints(pageOf(j, 'front'), curlSurface(sheet, false), count);
            count = placePrints(pageOf(j, 'back'), curlSurface(sheet, true), count);
        });
        prints.count = count;
        if (count) {
            prints.instanceMatrix.needsUpdate = true;
            printAlpha.needsUpdate = true;
        }
    }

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
            // Drawn exactly like the HTML tab (css/book.css .thumb-tab), so a tab looks the same
            // whether it's printed on a page on show or deeper in the block: a gradient from the
            // edge, the inset shadow on its curved side, the numeral in Cinzel; unlit like the
            // pages (the .page-light layer lights both the same).
            const map = assets.canvasTexture(256, 256, (g, w) => {
                const c = w / 2;
                const R = c; // the circle's radius, in texture px
                const scale = R / r;
                // radial-gradient(circle at edge 50%, color 0 52%, darker 100%), sized to the
                // farthest corner of the button (√2 r from the edge).
                const far = Math.SQRT2 * R;
                const grad = g.createRadialGradient(c, c, 0, c, c, far);
                const darker = new THREE.Color(chapter.color).lerp(new THREE.Color(0x000000), 0.28);
                grad.addColorStop(0, chapter.color);
                grad.addColorStop(0.52, chapter.color);
                grad.addColorStop(1, `#${darker.getHexString()}`);
                g.fillStyle = grad;
                g.fillRect(0, 0, w, w);
                // inset 2px 0 4px rgba(0,0,0,.45): darker along the curved side, offset 2px outward.
                g.save();
                g.beginPath();
                g.arc(c, c, R, 0, Math.PI * 2);
                g.clip();
                const dir = side === 'right' ? 1 : -1;
                g.shadowColor = 'rgba(0,0,0,0.45)';
                g.shadowBlur = 4 * scale;
                g.shadowOffsetX = 2 * scale * dir;
                g.lineWidth = 8 * scale;
                g.strokeStyle = '#000';
                g.beginPath();
                g.arc(c - dir * 4 * scale, c, R + 4 * scale, 0, Math.PI * 2);
                g.stroke();
                g.restore();
                // The numeral, centred in the half-moon (nudged 2px toward the edge, as in CSS).
                const size = Math.max(9, Math.min(12, NOTCH * 0.3)) * scale;
                g.font = `700 ${size}px Cinzel, serif`;
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.shadowColor = 'rgba(0,0,0,0.6)';
                g.shadowBlur = 1 * scale;
                g.shadowOffsetY = 1 * scale;
                g.fillStyle = '#ecd08a';
                const nx = c - dir * (R / 2 - 2 * scale);
                g.fillText(chapter.numeral, nx, c + size * 0.05);
            });
            const material = litByPage(new THREE.MeshBasicMaterial({ map, fog: false }));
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
            if (leaf !== null) slot.set(Math.abs(tab.position.x), tab.position.y, 0, 1);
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
            this.cut = { uSpine: { value: 0 }, uHalf: { value: W }, uFill: { value: 0 }, uDist: { value: 1000 } };
            this.front = new THREE.Mesh(this.geometry, pageMaterial(null, { shaded: true, cut: this.cut }));
            this.back = new THREE.Mesh(this.geometry, pageMaterial(null, { mirrored: true, shaded: true, cut: this.cut }));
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
        // `between`: [lo, hi], the angles of the back board and the cover: a sheet never passes
        // through a board (rigid, so it's the paper that gives way).
        update(theta, bend, above = null, dir = 1, between = [0, Math.PI]) {
            const ds = W / SEG;
            let x = 0;
            let z = 0;
            this.light[0] = 0.62 + 0.38 * Math.abs(Math.cos(theta));
            for (let c = 1; c <= SEG; c++) {
                let phi = theta + bend * Math.pow((c - 0.5) / SEG, 1.7);
                if (above) phi = dir > 0 ? Math.min(phi, above[c] - 0.004) : Math.max(phi, above[c] + 0.004);
                phi = Math.min(between[1], Math.max(between[0], phi));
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
    const span = { left: -(W + OV), right: W + OV }; // where the book lies across (group x): both boards, or one closed
    let readShown = null; // how far through the book the page-edge blocks show (eased during jumps)
    let lastRead = 0;
    let wasMoving = false;
    let liveWait = null;
    // Returns true when this frame shows the whole book as the HTML book has it (so the HTML
    // book can be hidden while leaves move); false if an image isn't captured yet.
    function sync() {
        const angles = html.angles;
        const flights = html.flights;
        let complete = true;
        const moving = flights.size > 0;
        captures.setMoving(moving);
        // A single turn starting from rest: the faces on show and the ones it reveals that are
        // mid-animation are taken as they look now (captures.live), and the scene takes over
        // only once they're ready (or 300 ms have passed): their animations don't skip to the end.
        if (moving && !wasMoving && flights.size === 1) {
            const s = html.spread;
            const faces = [];
            for (let j = s - 2; j <= s + 1; j++) if (isPaper(j)) faces.push([j, 'front'], [j, 'back']);
            liveWait = { done: false, until: performance.now() + 300 };
            const wait = liveWait;
            captures.live(faces).then(() => { wait.done = true; });
        }
        wasMoving = moving;
        if (liveWait && !liveWait.done && performance.now() < liveWait.until) complete = false;

        // Boards: the cover swings open toward the reader; the back cover closes over the end.
        const open = Math.min(1, Math.max(0, -angles[0] / 180));
        const closing = Math.min(1, Math.max(0, -angles[LEAVES - 1] / 180));
        coverPivot.rotation.y = angles[0] * DEG;
        coverPivot.position.z = 3 + (BLOCK_Z - BOARD_T / 2 - 3) * open;
        backPivot.rotation.y = angles[LEAVES - 1] * DEG;
        backPivot.position.z = (BLOCK_Z - BOARD_T / 2) + (3 - (BLOCK_Z - BOARD_T / 2)) * closing;
        // A closed book is centred on its cover (as the HTML book does).
        shift = (closing - (1 - open)) * W / 2;
        const coverEdge = (W + OV) * Math.cos(angles[0] * DEG);
        const backEdge = (W + OV) * Math.cos(angles[LEAVES - 1] * DEG);
        span.left = Math.min(0, coverEdge, backEdge);
        span.right = Math.max(0, coverEdge, backEdge);
        fitStand(span.left, span.right);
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
        let edgeRight = null;
        const jumpDir = html.flightDirection || 0;
        let edgeLeft = null;
        let shadeR = 0;
        let shadeL = 0;
        const turning = [];
        for (let j = 1; j <= LEAVES - 2; j++) {
            const angle = angles[j];
            onLeft += Math.min(1, Math.max(0, -angle / 180));
            const shown = leafEls[j].style.visibility !== 'hidden';
            const flight = flights.get(j);
            const flat = !flight && (angle > -0.01 || angle < -179.99);
            // (The page-edge blocks count every leaf lying on a side, drawn or not: in a jump the
            // leaves waiting their turn are hidden, but they're still there.)
            // Hidden leaves count only on the side a jump leaves from: on the side it goes to, the
            // skipped middle leaves were moved there at once, hidden, and the block should grow as
            // pages actually land (a landed leaf still in flight counts).
            const departing = angle > -90 ? jumpDir >= 0 : jumpDir < 0;
            const landed = flight && !flight.hold && (angle > -1 || angle < -179);
            const counts = (flat && (shown || departing)) || flight?.hold && departing || landed;
            if (counts) { if (angle > -90) { if (edgeRight === null) edgeRight = j; } else edgeLeft = j; }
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
        // (And all of them between the boards: a quick run of pages reaching either end turns them
        // while the last pages still curl.)
        const coverTheta = open * Math.PI;
        const backTheta = closing * Math.PI;
        const between = [backTheta > 0.001 ? backTheta + 0.02 : 0, coverTheta < Math.PI - 0.001 ? coverTheta - 0.02 : Math.PI];
        turning.forEach(({ sheet, theta, bend }, k) => sheet.update(theta, bend, k ? turning[k - 1].sheet.phis : null, dir, between));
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
        // (A long jump moves the leaves in between at once, while hidden: the blocks follow at
        // the pace of the riffle instead of jumping to their new thickness.)
        const readTarget = Math.max(0, Math.min(1, onLeft / Math.max(1, LEAVES - 2)));
        const nowRead = performance.now();
        const dtRead = Math.min(0.1, (nowRead - (lastRead || nowRead)) / 1000);
        lastRead = nowRead;
        if (readShown === null || !moving) readShown = readTarget;
        else readShown += (readTarget - readShown) * Math.min(1, dtRead * 3.2);
        const read = readShown;
        // (A closed board covers its block: thinner than the board's overhang until it opens.)
        const leftThick = Math.min(STACK_MAX * read, OV - 2 + STACK_MAX * (1 - closing));
        const rightThick = Math.min(STACK_MAX * (1 - read), OV - 2 + STACK_MAX * open);
        // A sheet close to lying flat: what its holes show past the page edge is cut paper (see
        // pageMaterial), not the dark board beside the book.
        // (Within ~50° of lying flat, as a page lifted by the wheel is; from past the page-edge
        // block on its side, so the tabs in the block still show through its holes.)
        turning.forEach(({ sheet, theta }) => {
            sheet.cut.uFill.value = 0;
            sheet.cut.uSpine.value = group.position.x;
            sheet.cut.uHalf.value = W + (theta > Math.PI / 2 ? leftThick : rightThick) + 1;
            sheet.cut.uDist.value = placement.distance || 1000;
        });
        const reachL = 0;
        const reachR = 0;
        leftEdge.scale.x = W + leftThick + reachL;
        rightEdge.scale.x = W + rightThick + reachR;
        leftEdge.material.uniforms.uWidth.value = W + leftThick + reachL;
        rightEdge.material.uniforms.uWidth.value = W + rightThick + reachR;
        leftEdge.material.uniforms.uReach.value = reachL;
        rightEdge.material.uniforms.uReach.value = reachR;
        leftEdge.material.uniforms.uThick.value = leftThick;
        rightEdge.material.uniforms.uThick.value = rightThick;
        const edgeR = rightPage.visible ? rightLeaf : (closing < 0.5 ? edgeRight : null);
        const edgeL = leftPage.visible ? leftLeaf : (open > 0.5 ? edgeLeft : null);
        leftEdge.visible = leftThick >= 1 && edgeL !== null;
        rightEdge.visible = rightThick >= 1 && edgeR !== null;
        updateTabs(edgeR, edgeL, rightThick, leftThick);
        return complete;
    }

    // Where the HTML book lies on screen (its spine centre, in the scene's coordinates).
    function place({ x, y, distance }) {
        placement = { x, y, distance };
    }

    // Covers and endpapers first, then the open spread and its neighbours, then every page
    // small (for riffles) in idle time.
    async function start() {
        const [front, coverIn, backIn, back] = await Promise.all([snap(0, 'front'), snap(0, 'back'), snap(LEAVES - 1, 'front'), snap(LEAVES - 1, 'back')]);
        // (The HTML book re-paginated meanwhile: the scene builds a new 3D book for it.)
        if (disposed || !front || !coverIn || !backIn || !back) return;
        // The cover as its intro begins (nothing written or tooled yet), and where its letters are.
        // (Only an extra: if the HTML book is rebuilt meanwhile, or anything else goes wrong, the
        // cover simply shows as it ends.)
        const coverFace = faceEl(0, 'front');
        try {
            const firstCanvas = coverFace?.isConnected ? await snapshotFace(coverFace, { scale: captures.SCALE, first: true }) : null;
            if (disposed) return;
            if (firstCanvas && coverFace.isConnected) {
                const firstTexture = new THREE.CanvasTexture(firstCanvas);
                firstTexture.colorSpace = THREE.SRGBColorSpace;
                const nameEl = coverFace.querySelector('.cover-name');
                const [rects, [crest]] = measureFace(coverFace, '.ink-letter', '.cover-crest');
                coverIntro.set(wear.apply(firstTexture), {
                    rects,
                    chars: [...coverFace.querySelectorAll('.ink-letter')].map(el => el.textContent),
                    style: nameEl ? getComputedStyle(nameEl) : null,
                    size: [coverFace.offsetWidth, coverFace.offsetHeight]
                }, crest);
                firstTexture.dispose();
            }
        } catch (error) {
            console.warn('[book3d] cover intro skipped:', error);
        }
        coverFront.map = wear.apply(front);
        coverInside.map = coverIn;
        backInside.map = backIn;
        backOutside.map = wear.apply(back);
        try { backCrest.set(measureFace(faceEl(LEAVES - 1, 'back'), '.back-crest')[0][0]); } catch { /* (rebuilt meanwhile) */ }
        [coverFront, coverInside, backInside, backOutside].forEach(m => { m.needsUpdate = true; });
    }

    // Prioritize the whole book's riffle images ahead of the larger speculative captures.
    let primed = false;
    function preload() {
        if (!primed) {
            primed = true;
            for (let j = 1; j <= LEAVES - 2; j++) {
                for (const side of ['front', 'back']) snap(j, side, 'low', false);
            }
        }
        // (Three sheets back and four ahead, in idle time: a quick run of turns finds its pages
        // ready instead of capturing them mid-turn, each a long task.)
        const s = Math.max(1, html.spread);
        for (let j = s - 3; j <= s + 4; j++) {
            if (!isPaper(j)) continue;
            ['front', 'back'].forEach(side => {
                const soon = Math.abs(j - s + 0.5) < 1;
                snap(j, side, 'full', soon);
                if (awaitsInk(j, side)) snap(j, side, 'blank', soon || Math.abs(j - s + 0.5) < 2);
            });
        }
    }

    function prepareRiffle(leaves, from, target) {
        const current = captures.current();
        const jobs = current ? [current] : [];
        // Include both spreads' flat neighbours: the flying leaves can reveal them.
        for (const j of new Set([target - 1, target, from - 1, from, ...leaves])) {
            if (!isPaper(j)) continue;
            for (const side of ['front', 'back']) {
                const landing = j === target - (side === 'back' ? 1 : 0);
                if (landing) {
                    const quality = awaitsInk(j, side) ? 'blank' : 'full';
                    if (!captures.has(j, side, quality)) jobs.push(snap(j, side, quality, 'turn'));
                } else if (!captures.has(j, side, 'full') && !captures.has(j, side, 'low')) {
                    jobs.push(snap(j, side, 'low', 'turn'));
                }
            }
        }
        return jobs.length ? Promise.allSettled(jobs) : null;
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
        captures.dispose();
        sheets.forEach(sheet => sheet.dispose());
        pool.forEach(sheet => sheet.dispose());
        group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }

    return {
        group, W, H, OV, LEAVES, leafEls, leftPage, rightPage, tabs, STACK: STACK_MAX,
        start, sync, place, preload, prepareRiffle, warmUp, dispose, updatePrints,
        // The HTML book shows again: animations carry on from where the live images stopped.
        resume: () => { if (captures.hasLive()) captures.resume(); liveWait = null; },
        playIntro: coverIntro.play,
        introTextures: coverIntro.textures,
        get shift() { return shift; },
        span,
        captures: captures.stats
    };
}
