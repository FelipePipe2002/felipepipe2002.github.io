// The boards' looks, for the 3D book (book3d.js): the front cover's intro and gold, the clasp,
// and the wear on the leather. Each takes what it needs and returns meshes,
// textures or a small controller; book3d.js places them and drives them from the HTML book.

import * as THREE from 'three';

// The front cover's intro and its gold. The cover is captured twice, as its intro begins
// (`set`: blank leather) and as it ends (the material's map); the shader shows the one or the
// other part by part, as the HTML cover's intro does: the tooling and flourishes draw in, the
// crest from the top down, and the name ink in whole letters, one after another (45 ms
// apart); then a glint of foil runs across the letters every 7 s. Which letter a pixel of the
// name belongs to comes from a letter map: each glyph drawn in the cover's font where the
// HTML cover has it, its pixels holding its number, so a letter shows whole, swashes and all.
// Gold leaf (told apart by its colour) catches a sheen that follows the pointer, and glows a
// little so it reads in the dim room.
export function introCover(material) {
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
                bool inCrest = uv.x > uCrest.x && uv.x < uCrest.z && uv.y > uCrest.y && uv.y < uCrest.w;
                if ( inCrest ) {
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
                // (The crest is enamel and steel, not tooled leather: it keeps its colours in the
                // dim room, the lighter parts most.)
                if ( inCrest ) totalEmissiveRadiance += texelColor.rgb * smoothstep( 0.08, 0.3, dot( texelColor.rgb, vec3( 0.3, 0.55, 0.15 ) ) ) * 0.55;
            #endif`);
    };
    material.customProgramCacheKey = () => 'cover-intro';

    let started = null;
    let pointer = 0;
    let sheen = 0;
    window.addEventListener('pointermove', event => { pointer = (event.clientX / window.innerWidth) * 2 - 1; }, { passive: true });
    return {
        textures: () => [uniforms.uBase.value, uniforms.uLetterMap.value].filter(Boolean),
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
        const penX = r.x0 * width - x0;
        const penY = baseline - y0;
        g.strokeText(char, penX, penY);
        g.fillText(char, penX, penY);
        // Include the stroke and antialiasing, but don't scan the large clear margins
        // surrounding each glyph in the scratch canvas.
        const margin = g.lineWidth / 2 + 2;
        const left = Math.max(0, Math.floor(penX - m.actualBoundingBoxLeft - margin));
        const top = Math.max(0, Math.floor(penY - m.actualBoundingBoxAscent - margin));
        const right = Math.min(scratch.width, Math.ceil(penX + m.actualBoundingBoxRight + margin));
        const bottom = Math.min(scratch.height, Math.ceil(penY + m.actualBoundingBoxDescent + margin));
        if (right <= left || bottom <= top) return;
        const stride = right - left;
        const glyph = g.getImageData(left, top, stride, bottom - top).data;
        for (let y = top; y < bottom; y++) {
            for (let x = left; x < right; x++) {
                if (glyph[((y - top) * stride + x - left) * 4 + 3] < 40) continue;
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
export function buildClasp(assets, W, H, OV) {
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
// The crest on the back cover, lit like the front's (see introCover): its enamel and steel
// keep their colours in the dim room. `set(rect)`: where the crest lies (fractions, from the top
// left, as measureFace gives).
export function crestGlow(material) {
    const uCrest = { value: new THREE.Vector4(2, 2, 2, 2) };
    material.onBeforeCompile = shader => {
        shader.uniforms.uCrest = uCrest;
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
                uniform vec4 uCrest;`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
                #ifdef USE_MAP
                if ( vMapUv.x > uCrest.x && vMapUv.x < uCrest.z && vMapUv.y > uCrest.y && vMapUv.y < uCrest.w ) {
                    vec3 c = texture2D( map, vMapUv ).rgb;
                    totalEmissiveRadiance += c * smoothstep( 0.08, 0.3, dot( c, vec3( 0.3, 0.55, 0.15 ) ) ) * 0.55;
                }
                #endif`);
    };
    material.customProgramCacheKey = () => 'crest-glow';
    return {
        set(r) {
            if (r) uCrest.value.set(r.x0 - 0.01, 1 - r.y1 - 0.01, r.x1 + 0.01, 1 - r.y0 + 0.01);
            material.needsUpdate = true;
        }
    };
}

// over a captured cover; `roughness` is lower where the leather is rubbed smooth.
export function wearTextures(assets, w, h) {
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
