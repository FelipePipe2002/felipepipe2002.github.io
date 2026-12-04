// Textures and materials for the WebGL scene.
// Photo textures are CC0 from Poly Haven (assets/textures/CREDITS.md); a few small ones (glow,
// flame, page edges, feather) are drawn on canvases here.

import * as THREE from 'three';

const TEXTURES = 'assets/textures/';

export function createAssets(renderer) {
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    THREE.Cache.enabled = true;
    const loader = new THREE.TextureLoader();
    const pending = [];

    function tex(file, { srgb = false, repeat = [1, 1] } = {}) {
        let done;
        pending.push(new Promise(resolve => { done = resolve; }));
        const t = loader.load(TEXTURES + file, done, undefined, done);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(repeat[0], repeat[1]);
        t.anisotropy = maxAniso;
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        return t;
    }

    // A CC0 set: colour, surface relief (normal map) and roughness.
    function pbr(name, repeat, { color = 0xffffff, normalScale = 1, roughness = 1, metalness = 0, map = true } = {}) {
        return new THREE.MeshStandardMaterial({
            color,
            map: map ? tex(`${name}_diff.jpg`, { srgb: true, repeat }) : null,
            normalMap: tex(`${name}_nor_gl.jpg`, { repeat }),
            normalScale: new THREE.Vector2(normalScale, normalScale),
            roughnessMap: tex(`${name}_rough.jpg`, { repeat }),
            roughness,
            metalness
        });
    }

    function canvasTexture(w, h, draw, { srgb = true } = {}) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        draw(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c);
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAniso;
        return t;
    }

    const glow = canvasTexture(128, 128, (g, w) => {
        const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        r.addColorStop(0, 'rgba(255,255,255,1)');
        r.addColorStop(0.25, 'rgba(255,220,160,0.6)');
        r.addColorStop(1, 'rgba(255,180,90,0)');
        g.fillStyle = r;
        g.fillRect(0, 0, w, w);
    });

    const flame = canvasTexture(64, 128, (g, w, h) => {
        const r = g.createRadialGradient(w / 2, h * 0.68, 2, w / 2, h * 0.6, h * 0.45);
        r.addColorStop(0, 'rgba(255,255,240,1)');
        r.addColorStop(0.3, 'rgba(255,214,120,0.95)');
        r.addColorStop(0.7, 'rgba(255,120,30,0.5)');
        r.addColorStop(1, 'rgba(255,90,10,0)');
        g.fillStyle = r;
        g.beginPath();
        g.moveTo(w / 2, 2);
        g.bezierCurveTo(w * 0.95, h * 0.45, w * 0.9, h * 0.95, w / 2, h - 2);
        g.bezierCurveTo(w * 0.1, h * 0.95, w * 0.05, h * 0.45, w / 2, 2);
        g.fill();
    });

    // Page edges seen beside the open book: cream leaves with worn gilding (about a pixel each).
    const edge = canvasTexture(256, 512, (g, w, h) => {
        for (let x = 0; x < w; x += 2) {
            g.fillStyle = x % 4 ? '#efe2bd' : '#c6aa6a';
            g.fillRect(x, 0, 2, h);
        }
        for (let i = 0; i < 900; i++) {
            g.fillStyle = `rgba(${150 + Math.random() * 60},${110 + Math.random() * 40},40,${Math.random() * 0.25})`;
            g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 4 + Math.random() * 40);
        }
    });
    edge.wrapS = THREE.RepeatWrapping;

    const feather = canvasTexture(64, 512, (g, w, h) => {
        g.strokeStyle = 'rgba(70,52,38,1)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(w / 2, h);
        g.lineTo(w / 2, 10);
        g.stroke();
        for (let y = 30; y < h * 0.8; y += 3) {
            const len = Math.sin((y / (h * 0.8)) * Math.PI) * (w * 0.46);
            g.strokeStyle = `rgba(${225 - y * 0.1},${215 - y * 0.12},${200 - y * 0.15},0.9)`;
            g.lineWidth = 1.5;
            g.beginPath();
            g.moveTo(w / 2, y);
            g.lineTo(w / 2 - len, y - 14);
            g.moveTo(w / 2, y);
            g.lineTo(w / 2 + len * 0.8, y - 12);
            g.stroke();
        }
    });

    const materials = {
        leather: pbr('leather_white', [2, 3], { color: 0x2f4688, normalScale: 1.6 }),
        leatherDark: pbr('leather_white', [2, 3], { color: 0x1d2a52, normalScale: 1.6 }),
        brass: pbr('green_metal_rust', [0.5, 0.5], { color: 0xe0b862, metalness: 0.85, roughness: 0.9, normalScale: 1.2 }),
        wood: pbr('dark_wood', [4, 2], { color: 0xb59a82 }),
        woodStand: pbr('dark_wood', [2, 1], { color: 0x8a6e58 }),
        stone: pbr('rustic_stone_wall', [7, 5], { color: 0x6f665c, normalScale: 1.2 }),
        blotter: pbr('leather_white', [2, 1], { color: 0x2a3a2c, normalScale: 1.2 }),
        edge: new THREE.MeshStandardMaterial({ map: edge, metalness: 0.35, roughness: 0.55 })
    };
    materials.brass.side = THREE.DoubleSide; // corner caps are mirrored copies

    // Metal needs something to reflect, or it looks black: a dim room with warm candle glows,
    // given to the brass only (the leather, wood and stone keep the scene's own lights).
    const room = canvasTexture(256, 128, (g, w, h) => {
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#1a1c2a');
        sky.addColorStop(0.5, '#3a2a1c');
        sky.addColorStop(1, '#120c08');
        g.fillStyle = sky;
        g.fillRect(0, 0, w, h);
        [[0.18, 0.42, 26], [0.47, 0.36, 34], [0.8, 0.45, 22], [0.62, 0.55, 14]].forEach(([x, y, r]) => {
            const glowAt = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r);
            glowAt.addColorStop(0, 'rgba(255,226,170,1)');
            glowAt.addColorStop(0.35, 'rgba(255,170,80,0.55)');
            glowAt.addColorStop(1, 'rgba(255,140,60,0)');
            g.fillStyle = glowAt;
            g.fillRect(0, 0, w, h);
        });
    });
    room.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    materials.brass.envMap = pmrem.fromEquirectangular(room).texture;
    materials.brass.envMapIntensity = 1.4;
    pmrem.dispose();
    room.dispose();

    return {
        tex, pbr, canvasTexture, materials,
        env: materials.brass.envMap, // (the warm room the glossy things reflect)
        textures: { glow, flame, edge, feather },
        maxAniso,
        loaded: () => Promise.all(pending)
    };
}

// Pages are drawn exactly as captured (unlit), so the scene's pages and the HTML pages on top
// of them look the same; the candle's light on them is one layer over both (.page-light). A
// turning sheet is shaded by its curl (vertex colours). `mirrored`: the back of a leaf, seen
// from behind; flipped in the shader, so front and back share one texture (one GPU upload).
// `cut` (turning sheets): uniforms { uSpine, uHalf, uFill, uDist (the camera's distance) } — while uFill is 1 (the sheet is
// close to lying flat), the parts of its holes that fall outside the page area as seen from the
// camera (projected onto the page plane: its raised edge looks a little bigger than the page) show cut paper in shadow, like the empty notches beneath,
// instead of the dark board.
export function pageMaterial(map = null, { mirrored = false, shaded = false, cut = null } = {}) {
    const m = new THREE.MeshBasicMaterial({ alphaTest: 0.5, vertexColors: shaded, fog: false });
    if (mirrored) m.side = THREE.BackSide;
    if (mirrored || cut) {
        m.onBeforeCompile = shader => {
            if (mirrored) {
                shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
                    diffuseColor *= texture2D( map, vec2( 1.0 - vMapUv.x, vMapUv.y ) );
                #endif`);
            }
            if (cut) {
                Object.assign(shader.uniforms, cut);
                shader.vertexShader = shader.vertexShader
                    .replace('#include <common>', `#include <common>
                        varying vec3 vWorldPos;`)
                    .replace('#include <project_vertex>', `#include <project_vertex>
                        vWorldPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;`);
                shader.fragmentShader = shader.fragmentShader
                    .replace('#include <common>', `#include <common>
                        varying vec3 vWorldPos;
                        uniform float uSpine, uHalf, uFill, uDist;`)
                    .replace('#include <alphatest_fragment>', `if ( diffuseColor.a < 0.5 ) {
                        float px = vWorldPos.x * uDist / ( uDist - vWorldPos.z );
                        // (The same tone as the notches' cut paper, which is drawn in display colours:
                        // converted to linear here, where three.js converts back.)
                        if ( uFill > 0.5 && abs( px - uSpine ) > uHalf ) diffuseColor = vec4( pow( vec3( 0.86, 0.78, 0.6 ) * 0.92 * 0.68 * ( 0.92 - 0.1 * step( 0.5, fract( px * 0.5 ) ) ), vec3( 2.2 ) ), 1.0 );
                        else discard;
                    }`);
            }
        };
        m.customProgramCacheKey = () => `page${mirrored ? '-mirrored' : ''}${cut ? '-cut' : ''}`;
    }
    setPageMap(m, map);
    return m;
}

export function setPageMap(material, map) {
    if (material.map === map) return;
    material.map = map;
    material.needsUpdate = true;
}
