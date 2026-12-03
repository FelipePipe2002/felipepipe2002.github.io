// The library behind the reading desk: a stone wall, shelves of books, a tall arched window with
// the night sky (stars, moon), moonlight with dust in it, and candles floating high in the dark.
// It's the far layer: it drifts against the mouse (parallax) and barely changes otherwise.

import * as THREE from 'three';

const WALL_Z = -1700;
const WIN = { x: 1250, y: 380, w: 560, h: 900 };
const DUST = 260;
const FLOATING = 18;

export function createLibrary(assets) {
    const { materials, textures } = assets;
    const group = new THREE.Group();

    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8000, 5200), materials.stone);
    wall.position.z = WALL_Z;
    group.add(wall);

    group.add(shelves(-3300, -1150, WALL_Z + 120, materials));
    group.add(shelves(1950, 3500, WALL_Z + 120, materials));

    const sky = skyMaterial();
    group.add(windowGroup(sky, materials));

    // Moonlight falling through the window, with dust floating in it.
    const beamFrom = new THREE.Vector3(WIN.x, WIN.y + 60, WALL_Z + 40);
    const beamTo = new THREE.Vector3(WIN.x - 1500, -700, -300);
    group.add(new THREE.Mesh(beamGeometry(beamFrom, beamTo, WIN.w * 0.9, WIN.w * 2.2), beamMaterial()));
    const dustPositions = new Float32Array(DUST * 3);
    const dustSeeds = Array.from({ length: DUST }, () => ({ t: Math.random(), spread: Math.random() - 0.5, phase: Math.random() * 10, speed: 0.2 + Math.random() * 0.4 }));
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ map: textures.glow, size: 9, color: 0xc9d6ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    group.add(dust);
    const along = new THREE.Vector3();

    // Floating candles high in the dark.
    const floating = [];
    const wax = new THREE.MeshStandardMaterial({ color: 0xe9dfc6, roughness: 0.6, emissive: 0x4a3010, emissiveIntensity: 0.5 });
    for (let i = 0; i < FLOATING; i++) {
        const candle = new THREE.Group();
        const h = 50 + Math.random() * 40;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.5, h, 12), wax);
        const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.flame, color: 0xffd090, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        flame.scale.set(14, 28, 1);
        flame.position.y = h / 2 + 14;
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.glow, color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35, fog: false }));
        halo.scale.set(120, 120, 1);
        halo.position.y = h / 2 + 12;
        candle.add(body, flame, halo);
        candle.userData = { y: 380 + Math.random() * 900, phase: Math.random() * 10, speed: 0.4 + Math.random() * 0.4, flame };
        candle.position.set((Math.random() * 2 - 1) * 2200, candle.userData.y, -500 - Math.random() * 900);
        group.add(candle);
        floating.push(candle);
    }

    function update(t) {
        floating.forEach(candle => {
            const u = candle.userData;
            candle.position.y = u.y + Math.sin(t * u.speed + u.phase) * 14;
            u.flame.scale.y = 28 * (0.85 + 0.15 * Math.sin(t * 8 + u.phase * 3));
        });
        if (dust.visible) {
            for (let i = 0; i < DUST; i++) {
                const s = dustSeeds[i];
                const a = (s.t + t * 0.004 * s.speed) % 1;
                along.copy(beamFrom).lerp(beamTo, a);
                const width = THREE.MathUtils.lerp(WIN.w * 0.9, WIN.w * 2.2, a);
                dustPositions[i * 3] = along.x + s.spread * width * 0.8 + Math.sin(t * s.speed + s.phase) * 20;
                dustPositions[i * 3 + 1] = along.y + Math.sin(t * s.speed * 0.7 + s.phase) * 30;
                dustPositions[i * 3 + 2] = along.z;
            }
            dustGeometry.attributes.position.needsUpdate = true;
        }
        sky.uniforms.uTime.value = t;
    }

    // (Where the window is, in the group's coordinates: the raven flies out through it.)
    const windowCenter = new THREE.Vector3(WIN.x, WIN.y, WALL_Z + 10);
    return { group, dust, update, windowCenter };
}

// Shelves of book spines (instanced: one draw call for all the books of a block).
function shelves(x0, x1, z, materials) {
    const group = new THREE.Group();
    const palette = [0x5a1a1a, 0x23361f, 0x2a2f4f, 0x4a3420, 0x6b4a1e, 0x3a1f3a, 0x1f3b3b, 0x6a5a40, 0x2b2b2b];
    const spines = [];
    for (let y = -1100; y <= 1300; y += 240) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 16, 110), materials.woodStand);
        plank.position.set((x0 + x1) / 2, y - 8, z);
        group.add(plank);
        let x = x0 + 8;
        while (x < x1 - 30) {
            const w = 14 + Math.random() * 22;
            const h = 130 + Math.random() * 70;
            if (Math.random() < 0.06) { x += 20 + Math.random() * 30; continue; }
            spines.push({ x: x + w / 2, y: y + h / 2, z: z + (Math.random() - 0.5) * 10, w, h, tilt: Math.random() < 0.05 ? (Math.random() - 0.5) * 0.35 : 0, color: palette[Math.floor(Math.random() * palette.length)] });
            x += w + 1.5;
        }
    }
    [x0 - 14, x1 + 14].forEach(x => {
        const side = new THREE.Mesh(new THREE.BoxGeometry(28, 2600, 120), materials.woodStand);
        side.position.set(x, 100, z);
        group.add(side);
    });
    const material = new THREE.MeshStandardMaterial({ roughness: 0.8, normalMap: materials.leather.normalMap, normalScale: new THREE.Vector2(0.5, 0.5) });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 90), material, spines.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const color = new THREE.Color();
    spines.forEach((s, i) => {
        q.setFromEuler(new THREE.Euler(0, 0, s.tilt));
        m.compose(new THREE.Vector3(s.x, s.y, s.z), q, new THREE.Vector3(s.w, s.h, 1));
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, color.setHex(s.color).multiplyScalar(0.7 + Math.random() * 0.5));
    });
    group.add(mesh);
    return group;
}

function archShape(w, h) {
    const r = w / 2;
    const s = new THREE.Shape();
    s.moveTo(-r, -h / 2);
    s.lineTo(r, -h / 2);
    s.lineTo(r, h / 2 - w / 2);
    s.absarc(0, h / 2 - w / 2, r, 0, Math.PI, false);
    s.lineTo(-r, -h / 2);
    return s;
}

function skyMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
            varying vec2 vUv; uniform float uTime;
            float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            void main() {
                vec2 uv = vUv;
                vec3 col = mix(vec3(0.07, 0.09, 0.2), vec3(0.015, 0.02, 0.07), uv.y);
                vec2 g = uv * vec2(34.0, 56.0);
                vec2 id = floor(g); vec2 f = fract(g) - 0.5;
                float h = hash(id);
                if (h > 0.9) {
                    float tw = 0.55 + 0.45 * sin(uTime * (0.8 + h * 2.5) + h * 60.0);
                    col += vec3(0.9, 0.93, 1.0) * smoothstep(0.14, 0.0, length(f)) * tw * (h - 0.9) * 9.0;
                }
                vec2 m = vec2(0.66, 0.8);
                float d = length((uv - m) * vec2(1.0, 1.6));
                col += vec3(1.0, 0.97, 0.88) * smoothstep(0.085, 0.078, d);
                col += vec3(0.45, 0.55, 0.9) * 0.3 * smoothstep(0.4, 0.0, d);
                gl_FragColor = vec4(col, 1.0);
            }`
    });
}

function windowGroup(sky, materials) {
    const group = new THREE.Group();
    const skyGeometry = new THREE.ShapeGeometry(archShape(WIN.w, WIN.h), 24);
    // ShapeGeometry's uv are positions; make them 0..1 over the window.
    const p = skyGeometry.attributes.position;
    const uv = skyGeometry.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + WIN.w / 2) / WIN.w, (p.getY(i) + WIN.h / 2) / WIN.h);
    group.add(new THREE.Mesh(skyGeometry, sky));
    const frameShape = archShape(WIN.w + 120, WIN.h + 120);
    frameShape.holes.push(archShape(WIN.w, WIN.h));
    group.add(new THREE.Mesh(new THREE.ExtrudeGeometry(frameShape, { depth: 70, bevelEnabled: true, bevelThickness: 8, bevelSize: 8, bevelSegments: 2, curveSegments: 24 }), materials.stone));
    const iron = new THREE.MeshStandardMaterial({ color: 0x1a1714, roughness: 0.7, metalness: 0.6 });
    [-WIN.w / 6, WIN.w / 6].forEach(x => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(8, WIN.h, 10), iron);
        bar.position.set(x, -10, 8);
        group.add(bar);
    });
    [-WIN.h / 4, 0, WIN.h / 4].forEach(y => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(WIN.w, 8, 10), iron);
        bar.position.set(0, y, 8);
        group.add(bar);
    });
    const sill = new THREE.Mesh(new THREE.BoxGeometry(WIN.w + 180, 30, 140), materials.stone);
    sill.position.set(0, -WIN.h / 2 - 60, 50);
    group.add(sill);
    group.position.set(WIN.x, WIN.y, WALL_Z + 2);
    return group;
}

function beamMaterial() {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 vUv;
            void main() {
                float along = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
                float across = sin(vUv.x * 3.14159);
                gl_FragColor = vec4(vec3(0.55, 0.65, 1.0), 0.075 * along * across * across);
            }`
    });
}

function beamGeometry(a, b, widthFrom, widthTo) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([
        a.x - widthFrom / 2, a.y, a.z, a.x + widthFrom / 2, a.y, a.z,
        b.x - widthTo / 2, b.y, b.z, b.x + widthTo / 2, b.y, b.z
    ], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
    g.setIndex([0, 2, 1, 1, 2, 3]);
    return g;
}
