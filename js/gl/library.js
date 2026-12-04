// The library behind the reading desk: a stone wall in bays between carved pilasters, with an
// oak wainscot; a tall oak bookcase full of old books; a pointed Gothic window of leaded glass
// with the sky outside; the light through it falling across the room with dust in it; and
// candles floating high in the dark. Now and then something stirs: an owl lands on the window
// ledge (it blinks, turns its head; clicked, it hoots and flies off), and once in a long while a
// faint ghost drifts past the shelves.
//
// The sky and the light from outside follow the visitor's local time: night (the moon, stars),
// dawn, day (the sun, clouds, a bright room) and dusk, blended between. `?hour=14.5` in the URL
// sets the hour, for testing. The library holds still (no parallax).

import * as THREE from 'three';

const WALL_Z = -1700;
const WIN = { x: 1250, y: 380, w: 560, h: 920 };
const DUST = 260;
const FLOATING = 22;

// ---------- the time of day ----------

// Key moments of the day; everything between is blended.
const NIGHT = { top: 0x02040f, bottom: 0x0d1840, glow: 0x1c2a5a, stars: 1, cloud: 0x18203a, clouds: 0.35, ambient: [0x8a96c8, 0.9], light: [0x8fa6ff, 0.35], beam: [0x8aa0ff, 0.075], fog: 0x0a0910 };
const DAWN = { top: 0x2c3c7a, bottom: 0xf0a070, glow: 0xffb070, stars: 0.12, cloud: 0xd88a7a, clouds: 0.5, ambient: [0xc0a8b8, 1.15], light: [0xffb890, 0.6], beam: [0xffc8a0, 0.09], fog: 0x15101a };
const DAY = { top: 0x3a78c8, bottom: 0xaad0f0, glow: 0xfff4d8, stars: 0, cloud: 0xf4f6fa, clouds: 0.45, ambient: [0xd8e2f0, 1.6], light: [0xfff2dc, 1.0], beam: [0xfff0d0, 0.11], fog: 0x1c1a1e };
const DUSK = { top: 0x2a2a68, bottom: 0xe87850, glow: 0xff9050, stars: 0.25, cloud: 0xc06070, clouds: 0.5, ambient: [0xb890a0, 1.15], light: [0xff9a70, 0.55], beam: [0xffa070, 0.09], fog: 0x140e14 };
const KEYS = [[0, NIGHT], [5, NIGHT], [6.5, DAWN], [8.5, DAY], [16.5, DAY], [18.5, DUSK], [20.5, NIGHT], [24, NIGHT]];

function localHour() {
    const forced = parseFloat(new URLSearchParams(window.location.search).get('hour'));
    if (Number.isFinite(forced)) return ((forced % 24) + 24) % 24;
    const now = new Date();
    return now.getHours() + now.getMinutes() / 60;
}

const lerpColor = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
function skyAt(h) {
    let i = 0;
    while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++;
    const [h0, a] = KEYS[i];
    const [h1, b] = KEYS[i + 1];
    const k = Math.min(1, Math.max(0, (h - h0) / (h1 - h0)));
    const mix = (x, y) => x + (y - x) * k;
    const sky = {
        top: lerpColor(a.top, b.top, k), bottom: lerpColor(a.bottom, b.bottom, k), glow: lerpColor(a.glow, b.glow, k),
        cloud: lerpColor(a.cloud, b.cloud, k), stars: mix(a.stars, b.stars), clouds: mix(a.clouds, b.clouds),
        ambient: [lerpColor(a.ambient[0], b.ambient[0], k), mix(a.ambient[1], b.ambient[1])],
        light: [lerpColor(a.light[0], b.light[0], k), mix(a.light[1], b.light[1])],
        beam: [lerpColor(a.beam[0], b.beam[0], k), mix(a.beam[1], b.beam[1])],
        fog: lerpColor(a.fog, b.fog, k)
    };
    // The sun crosses the window from 6 to 19 h, the moon from 18.5 to 6.5 h (higher at midday
    // and midnight); each fades in and out at its ends.
    const arc = (p, low, high) => [0.15 + 0.7 * p, low + (high - low) * Math.sin(Math.PI * p)];
    const sunP = (h - 6) / 13;
    const moonP = (((h - 18.5) % 24) + 24) % 24 / 12;
    const fade = p => Math.max(0, Math.min(1, Math.min(p, 1 - p) * 10));
    sky.sun = [...arc(Math.min(1, Math.max(0, sunP)), 0.22, 0.85), sunP > 0 && sunP < 1 ? fade(sunP) : 0];
    sky.moon = [...arc(Math.min(1, Math.max(0, moonP)), 0.3, 0.86), moonP > 0 && moonP < 1 ? fade(moonP) : 0];
    return sky;
}

export function createLibrary(assets, { ambient, skyLight, scene } = {}) {
    const { textures, canvasTexture } = assets;
    const group = new THREE.Group();

    // ---------- the wall: stone, in bays between pilasters, with an oak wainscot ----------

    const stone = assets.pbr('rustic_stone_wall', [10, 6.5], { color: 0x7a6e62, normalScale: 1.6, roughness: 0.95 });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8000, 5200), stone);
    wall.position.z = WALL_Z;
    group.add(wall);
    // Dressed stone: for the pilaster shafts (tall boxes), small blocks (caps, bases, the sill) and
    // the window's moulded surround (its extruded shape's uv are in units).
    const dressedShaft = assets.pbr('rustic_stone_wall', [0.35, 8], { color: 0x8a7d70, normalScale: 1.2, roughness: 0.9 });
    const dressed = assets.pbr('rustic_stone_wall', [1.2, 0.6], { color: 0x8a7d70, normalScale: 1.2, roughness: 0.9 });
    const dressedArch = assets.pbr('rustic_stone_wall', [1 / 420, 1 / 420], { color: 0x8a7d70, normalScale: 1.2, roughness: 0.9 });
    // Pilasters: a shaft, a moulded base and capital, and a pointed arch springing between them.
    [-2250, 300, 2200].forEach(x => {
        const pilaster = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(150, 3600, 60), dressedShaft);
        shaft.position.y = 300;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(200, 60, 90), dressed);
        cap.position.y = 2110;
        const capTop = new THREE.Mesh(new THREE.BoxGeometry(230, 30, 110), dressed);
        capTop.position.y = 2155;
        const base = new THREE.Mesh(new THREE.BoxGeometry(200, 90, 90), dressed);
        base.position.y = -1450;
        pilaster.add(shaft, cap, capTop, base);
        pilaster.position.set(x, 0, WALL_Z + 30);
        group.add(pilaster);
    });
    const woodPanel = assets.pbr('dark_wood', [6, 0.6], { color: 0x5a4030, normalScale: 1, roughness: 0.6 });
    const wainscot = new THREE.Mesh(new THREE.BoxGeometry(8000, 700, 20), woodPanel);
    wainscot.position.set(0, -1500, WALL_Z + 40);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(8000, 26, 40), woodPanel);
    rail.position.set(0, -1140, WALL_Z + 50);
    group.add(wainscot, rail);

    group.add(bookcase(-3300, -1150, WALL_Z + 150, assets));

    // ---------- the window: a pointed arch of leaded glass, the sky behind it ----------

    const sky = skyMaterial();
    group.add(windowGroup(sky, dressedArch, dressed));

    // The light through the window, falling across the room, with dust floating in it.
    const beamFrom = new THREE.Vector3(WIN.x, WIN.y + 60, WALL_Z + 40);
    const beamTo = new THREE.Vector3(WIN.x - 1500, -700, -300);
    const beam = new THREE.Mesh(beamGeometry(beamFrom, beamTo, WIN.w * 0.9, WIN.w * 2.2), beamMaterial());
    group.add(beam);
    const dustPositions = new Float32Array(DUST * 3);
    const dustSeeds = Array.from({ length: DUST }, () => ({ t: Math.random(), spread: Math.random() - 0.5, phase: Math.random() * 10, speed: 0.2 + Math.random() * 0.4 }));
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ map: textures.glow, size: 9, color: 0xc9d6ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    group.add(dust);
    const along = new THREE.Vector3();

    // ---------- candles floating high in the dark ----------

    const floating = floatingCandles(canvasTexture, textures);
    group.add(floating.wax, floating.flames, floating.halos);
    // (Their light on the wall: two faint warm pools, dimmer by day.)
    const candleLights = [[-900, 700, -1100], [700, 950, -1000]].map(([x, y, z]) => {
        const light = new THREE.PointLight(0xffa050, 420, 0, 1);
        light.position.set(x, y, z);
        group.add(light);
        return light;
    });

    // ---------- rare, subtle life: the owl and the ghost ----------

    const owl = createOwl();
    group.add(owl.group);
    const ghost = createGhost(canvasTexture);
    group.add(ghost.sprite);

    // ---------- the time of day ----------

    let lastHourCheck = -1e9;
    function applyDaylight() {
        const s = skyAt(localHour());
        const u = sky.uniforms;
        u.uTop.value.copy(s.top);
        u.uBottom.value.copy(s.bottom);
        u.uGlow.value.copy(s.glow);
        u.uCloud.value.copy(s.cloud);
        u.uStars.value = s.stars;
        u.uClouds.value = s.clouds;
        u.uSun.value.set(...s.sun);
        u.uMoon.value.set(...s.moon);
        beam.material.uniforms.uColor.value.copy(s.beam[0]);
        beam.material.uniforms.uOpacity.value = s.beam[1];
        dust.material.color.copy(s.beam[0]);
        if (ambient) { ambient.color.copy(s.ambient[0]); ambient.intensity = s.ambient[1]; }
        if (skyLight) { skyLight.color.copy(s.light[0]); skyLight.intensity = s.light[1]; }
        if (scene) { scene.background = s.fog.clone(); if (scene.fog) scene.fog.color.copy(s.fog); }
        // (By day the floating candles are less needed: dimmer glows.)
        floating.daylight = Math.min(1, s.ambient[1] - 0.9) * 0.6;
        candleLights.forEach(l => { l.intensity = 420 * (1 - floating.daylight); });
    }

    function update(t) {
        // (The hour is read again every half minute: the sky moves on with the clock.)
        if (t - lastHourCheck > 30) { lastHourCheck = t; applyDaylight(); }
        floating.update(t);
        owl.update(t);
        ghost.update(t);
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

    // How many screen px one unit at depth 0 is (the floating candles' glows are sized by it).
    function setView(distance, pixelRatio) {
        floating.setScale(distance * pixelRatio);
    }

    // (Where the window is, in the group's coordinates: the raven flies out through it.)
    const windowCenter = new THREE.Vector3(WIN.x, WIN.y, WALL_Z + 10);

    // ndc: the pointer in normalised device coordinates. The owl, when it's on the ledge:
    // { object (its head, where its hoot is spoken), act }.
    const raycaster = new THREE.Raycaster();
    function pick(ndc, camera) {
        if (!owl.perched()) return null;
        raycaster.setFromCamera(ndc, camera);
        if (!raycaster.intersectObject(owl.group, true).length) return null;
        return { object: owl.head, act: () => { if (owl.leave()) api.onHoot?.(owl.head); } };
    }

    const api = { group, dust, update, setView, pick, windowCenter, hour: localHour, onHoot: null, owl, ghost };
    return api;
}

// ---------- the owl on the window ledge ----------

// A small tawny owl: a broad round head sunk into a plump body (no neck to speak of), a pale
// heart-shaped face of two discs ringed by a dark ruff, a dark V of brow between big amber eyes,
// a small hooked beak, short feathered ear tufts; barred wings folded along its sides, their
// long tips crossing over a short tail; three-toed feet gripping the ledge. It flies in to the
// inner window ledge now and then, stays a while (blinking, turning its head, now and then all
// the way round) and flies off again. `leave()`: it hoots (the caller speaks it) and goes, if
// it's sitting there.
const LEDGE = { x: WIN.x - 95, y: WIN.y - WIN.h / 2 - 32, z: WALL_Z + 92 };
function createOwl() {
    const group = new THREE.Group();
    const plumage = new THREE.MeshStandardMaterial({ map: owlTexture(true), roughness: 0.95 });
    const crown = new THREE.MeshStandardMaterial({ map: owlTexture(false), roughness: 0.95 });
    const wingFeathers = new THREE.MeshStandardMaterial({ map: wingTexture(), roughness: 0.95 });
    const face = new THREE.MeshStandardMaterial({ map: faceTexture(), roughness: 1 });
    const ruff = new THREE.MeshStandardMaterial({ color: 0x5a3c26, roughness: 1 });
    const buff = new THREE.MeshStandardMaterial({ color: 0xe2d0a8, roughness: 1 });
    const horn = new THREE.MeshStandardMaterial({ color: 0x8a7a62, roughness: 0.5 });
    const lidColour = new THREE.MeshStandardMaterial({ color: 0x7a5a3c, roughness: 1 });
    const v = (x, y) => new THREE.Vector2(x, y);
    // The body: plump, widest at the belly, a little flatter front to back.
    const body = new THREE.Mesh(new THREE.LatheGeometry([v(0, 0), v(15, 2), v(27, 10), v(35, 26), v(38, 44), v(37, 62), v(33, 80), v(27, 94), v(18, 104), v(0, 108)], 32), plumage);
    body.scale.z = 0.86;
    group.add(body);
    // A short tail, under the crossed wing tips.
    const tail = new THREE.Mesh(new THREE.ConeGeometry(11, 26, 10), wingFeathers);
    tail.scale.z = 0.35;
    tail.position.set(0, 4, -24);
    tail.rotation.x = Math.PI - 0.5;
    group.add(tail);
    // The head, on a pivot so it can turn: broad, sunk into the shoulders.
    const head = new THREE.Group();
    head.position.y = 92;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(34, 28, 20), crown);
    skull.scale.set(1.12, 0.9, 0.95);
    skull.position.y = 20;
    head.add(skull);
    const eyes = [];
    // (An eye: a dome facing forward, its iris mapped straight on.)
    const eyeDome = new THREE.SphereGeometry(8.6, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const ep = eyeDome.attributes.position;
    for (let i = 0; i < ep.count; i++) eyeDome.attributes.uv.setXY(i, 0.5 + ep.getX(i) / 17.2, 0.5 - ep.getZ(i) / 17.2);
    eyeDome.rotateX(Math.PI / 2);
    const eyeMaterial = new THREE.MeshBasicMaterial({ map: eyeTexture(), fog: false });
    [-1, 1].forEach(side => {
        // The facial disc (pale, finely streaked toward its rim) and its dark ruff.
        const disc = new THREE.Mesh(new THREE.CircleGeometry(17, 28), face);
        disc.position.set(side * 14, 19, 28.6);
        disc.rotation.y = side * 0.36;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(17, 1.1, 6, 28, Math.PI * 1.45), ruff);
        rim.position.copy(disc.position);
        rim.rotation.set(0, side * 0.36, side > 0 ? -0.35 : Math.PI + 0.35);
        // The eye: domed, amber, with a catchlight; it glints a little in the dark.
        const eye = new THREE.Mesh(eyeDome, eyeMaterial);
        eye.scale.z = 0.45;
        eye.position.set(side * 13.4, 20.5, 30.2);
        eye.rotation.y = side * 0.36;
        // The lid comes down from above: a feathered ellipse, as tall as it's shut.
        const lid = new THREE.Mesh(new THREE.CircleGeometry(9.2, 20), lidColour);
        lid.rotation.y = side * 0.36;
        lid.userData.base = new THREE.Vector3(side * 13.4, 20.5, 34.4);
        lid.userData.r = 9.2;
        // A pale brow above the eye, toward the beak (the two make a soft V).
        const brow = new THREE.Mesh(new THREE.CapsuleGeometry(1.3, 12, 3, 6), buff);
        brow.geometry.rotateZ(Math.PI / 2);
        brow.position.set(side * 7.5, 30.5, 31.5);
        brow.rotation.set(0, side * 0.3, side * 0.45);
        // An ear tuft: a flat, feathered point.
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(7.5, 22, 6), crown);
        tuft.scale.z = 0.45;
        tuft.position.set(side * 24, 44, 6);
        tuft.rotation.z = -side * 0.38;
        head.add(disc, rim, eye, lid, brow, tuft);
        eyes.push(lid);
    });
    // A pale throat under the face, where the head meets the breast.
    const throat = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), buff);
    throat.scale.set(22, 10, 9);
    throat.position.set(0, 3, 24);
    head.add(throat);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(3.4, 11, 8), horn);
    beak.position.set(0, 13, 33.5);
    beak.rotation.x = Math.PI + 0.55;
    head.add(beak);
    group.add(head);
    // Wings folded along its sides (spread and beating in flight), barred, their long primary
    // feathers ending in points that cross over the tail.
    const wings = [-1, 1].map(side => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 30, 86, -4);
        const wing = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), wingFeathers);
        wing.scale.set(10, 50, 30);
        wing.position.set(side * 4, -36, -2);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(9, 34, 8), wingFeathers);
        tip.scale.z = 0.4;
        tip.position.set(-side * 8, -78, -18);
        tip.rotation.set(-0.35, 0, -side * 0.42);
        pivot.add(wing, tip);
        group.add(pivot);
        return { pivot, side };
    });
    // Feet: three toes each, gripping the edge.
    [-1, 1].forEach(side => {
        [-0.45, 0, 0.45].forEach(a => {
            const toe = new THREE.Mesh(new THREE.CapsuleGeometry(2.2, 7, 3, 6), horn);
            toe.rotation.set(Math.PI / 2, 0, a);
            toe.position.set(side * 12 + Math.sin(a) * 5, 2.5, 22 + Math.cos(a) * 4);
            group.add(toe);
        });
    });
    group.scale.setScalar(0.9);
    group.visible = false;

    // away → arriving → perched → leaving → away
    let state = 'away';
    let since = 0;
    let next = 25 + Math.random() * 50;  // s until it comes (the first time, soon-ish)
    let stay = 0;
    let blinkAt = 0;
    let lookAt = 0;
    const look = { yaw: 0, roll: 0, toYaw: 0, toRoll: 0 };
    let clock = 0;
    const from = new THREE.Vector3();
    const to = new THREE.Vector3(LEDGE.x, LEDGE.y, LEDGE.z);
    const out = () => new THREE.Vector3(LEDGE.x - 1200 - Math.random() * 600, LEDGE.y + 1300, LEDGE.z + 400);

    function fly(u, a, b, flap, t) {
        // A curve that swoops down to the ledge (or up from it), wings beating.
        const e = u * u * (3 - 2 * u);
        group.position.lerpVectors(a, b, e);
        group.position.y += Math.sin(Math.PI * u) * 90;
        group.rotation.x = 0.35 * Math.sin(Math.PI * u);
        wings.forEach(({ pivot, side }) => { pivot.rotation.z = side * (0.3 + flap * (0.9 + 0.7 * Math.sin(t * 19))); });
    }

    return {
        group,
        head,
        perched: () => state === 'perched',
        come() { if (state === 'away') next = clock; }, // (for testing: now)
        leave() {
            if (state !== 'perched') return false;
            state = 'leaving';
            since = clock;
            from.copy(group.position);
            to.copy(out());
            return true;
        },
        update(t) {
            clock = t;
            if (state === 'away') {
                if (t < next) return;
                state = 'arriving';
                since = t;
                from.copy(out());
                to.set(LEDGE.x, LEDGE.y, LEDGE.z);
                group.visible = true;
                group.rotation.y = -0.25;
            }
            if (state === 'arriving') {
                const u = Math.min(1, (t - since) / 2.4);
                fly(u, from, to, 1 - Math.max(0, (u - 0.8) / 0.2), t);
                if (u >= 1) {
                    state = 'perched';
                    stay = t + 40 + Math.random() * 50;
                    blinkAt = t + 1 + Math.random() * 2;
                    lookAt = t + 2;
                    wings.forEach(({ pivot, side }) => { pivot.rotation.z = side * 0.06; });
                    group.rotation.x = 0;
                }
            } else if (state === 'perched') {
                // Blinks (both eyes, now and then twice), slow looks around, a little settling.
                const b = t - blinkAt;
                const shut = b > 0 && b < 0.22 ? Math.sin((b / 0.22) * Math.PI) : 0;
                eyes.forEach(lid => {
                    lid.scale.set(1, Math.max(0.001, shut), 1);
                    lid.position.copy(lid.userData.base);
                    lid.position.y += lid.userData.r * (1 - shut);
                });
                if (b > 0.22) blinkAt = t + (Math.random() < 0.2 ? 0.25 : 2.5 + Math.random() * 5);
                if (t > lookAt) {
                    const r = Math.random();
                    look.toYaw = r < 0.08 ? (Math.random() < 0.5 ? -1 : 1) * 2.7 : r < 0.35 ? 0 : (Math.random() - 0.5) * 2.2;
                    look.toRoll = Math.random() < 0.3 ? (Math.random() - 0.5) * 0.6 : 0;
                    lookAt = t + 3 + Math.random() * 6;
                }
                look.yaw += (look.toYaw - look.yaw) * 0.06;
                look.roll += (look.toRoll - look.roll) * 0.05;
                head.rotation.set(0, look.yaw, look.roll);
                group.position.y = LEDGE.y + Math.sin(t * 1.3) * 0.8;
                if (t > stay) this.leave();
            } else if (state === 'leaving') {
                const u = Math.min(1, (t - since) / 2.2);
                head.rotation.y *= 0.9;
                fly(u, from, to, Math.min(1, u * 5), t);
                if (u >= 1) {
                    state = 'away';
                    group.visible = false;
                    next = t + 70 + Math.random() * 140;
                }
            }
        }
    };
}

function owlTexture(chest) {
    // (Lathe and sphere uv: u goes round, v up.) Tawny-brown with dark streaks and pale flecks;
    // with `chest`, a pale streaked breast toward the room (the lathe's front is at u 0 and 1).
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#7a5636';
    g.fillRect(0, 0, 256, 128);
    const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(chest ? 9 : 17);
    if (chest) {
        [[-40, 40], [216, 296]].forEach(([a, b]) => {
            const grad = g.createLinearGradient(a, 0, b, 0);
            grad.addColorStop(0, 'rgba(214,190,146,0)');
            grad.addColorStop(0.5, 'rgba(236,218,180,1)');
            grad.addColorStop(1, 'rgba(214,190,146,0)');
            g.fillStyle = grad;
            g.fillRect(a, 4, b - a, 104);
        });
    }
    for (let i = 0; i < 520; i++) {
        const x = rnd() * 256;
        const y = rnd() * 124;
        const front = chest && (x < 36 || x > 220);
        if (front) {
            // Breast: dark vertical streaks with little cross-bars.
            g.strokeStyle = 'rgba(80,52,30,0.7)';
            g.lineWidth = 1.3;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + (rnd() - 0.5), y + 4 + rnd() * 3);
            g.moveTo(x - 1.5, y + 2);
            g.lineTo(x + 1.5, y + 2);
            g.stroke();
        } else {
            g.fillStyle = rnd() < 0.55 ? 'rgba(46,30,18,0.55)' : 'rgba(205,170,120,0.55)';
            g.fillRect(x, y, 1.6 + rnd() * 2.2, 1.2 + rnd() * 1.6);
        }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    return t;
}

function wingTexture() {
    // Folded wing feathers: brown with pale bars across them and dark shafts.
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#5e4028';
    g.fillRect(0, 0, 128, 128);
    for (let y = 4; y < 128; y += 11) {
        g.fillStyle = 'rgba(190,152,104,0.32)';
        for (let x = 0; x < 128; x += 16) g.fillRect(x + (y % 22 ? 0 : 8), y, 7, 2.5);
    }
    g.strokeStyle = 'rgba(30,20,12,0.5)';
    g.lineWidth = 1;
    for (let x = 6; x < 128; x += 12) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 3, 128);
        g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

function faceTexture() {
    // A facial disc: pale buff, darker toward the eye, fine streaks raying out to the rim.
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    grad.addColorStop(0, '#8a6a48');
    grad.addColorStop(0.3, '#cdb48c');
    grad.addColorStop(0.85, '#dcc6a0');
    grad.addColorStop(1, '#b8946a');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(110,80,50,0.35)';
    g.lineWidth = 1;
    for (let a = 0; a < Math.PI * 2; a += 0.12) {
        g.beginPath();
        g.moveTo(64 + Math.cos(a) * 22, 64 + Math.sin(a) * 22);
        g.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62);
        g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

function eyeTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const iris = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    iris.addColorStop(0, '#ffcf3a');
    iris.addColorStop(0.75, '#e08a12');
    iris.addColorStop(1, '#3a2008');
    g.fillStyle = iris;
    g.beginPath();
    g.arc(32, 32, 31, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#080604';
    g.beginPath();
    g.arc(32, 33, 14, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.arc(25, 25, 4.5, 0, Math.PI * 2);
    g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

// ---------- the ghost ----------

// Once in a long while a faint, hooded figure drifts past the shelves, its hem trailing away
// in wisps, and fades out again.
function createGhost(canvasTexture) {
    const map = canvasTexture(128, 256, (g, w, h) => {
        g.filter = 'blur(5px)';
        const body = g.createLinearGradient(0, 0, 0, h);
        body.addColorStop(0, 'rgba(235,242,255,0.95)');
        body.addColorStop(0.55, 'rgba(210,225,255,0.6)');
        body.addColorStop(1, 'rgba(200,215,255,0)');
        g.fillStyle = body;
        g.beginPath();
        g.moveTo(w * 0.5, h * 0.05);
        g.bezierCurveTo(w * 0.78, h * 0.05, w * 0.8, h * 0.22, w * 0.76, h * 0.3);
        g.bezierCurveTo(w * 0.95, h * 0.45, w * 0.9, h * 0.7, w * 0.78, h * 0.96);
        g.quadraticCurveTo(w * 0.68, h * 0.84, w * 0.6, h * 0.97);
        g.quadraticCurveTo(w * 0.5, h * 0.85, w * 0.4, h * 0.95);
        g.quadraticCurveTo(w * 0.3, h * 0.84, w * 0.22, h * 0.98);
        g.bezierCurveTo(w * 0.1, h * 0.7, w * 0.05, h * 0.45, w * 0.24, h * 0.3);
        g.bezierCurveTo(w * 0.2, h * 0.22, w * 0.22, h * 0.05, w * 0.5, h * 0.05);
        g.fill();
        // (The hood's opening: darker.)
        g.fillStyle = 'rgba(40,50,80,0.55)';
        g.beginPath();
        g.ellipse(w * 0.5, h * 0.17, w * 0.13, h * 0.07, 0, 0, Math.PI * 2);
        g.fill();
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xcfdcff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sprite.scale.set(300, 560, 1);
    sprite.visible = false;
    let start = null;
    let next = 90 + Math.random() * 120;
    let dir = 1;
    const DURATION = 20;
    let clock = 0;
    return {
        sprite,
        pass() { if (start === null) next = clock; }, // (for testing: now)
        update(t) {
            clock = t;
            if (start === null) {
                if (t < next) return;
                start = t;
                dir = Math.random() < 0.5 ? 1 : -1;
                sprite.visible = true;
            }
            const u = (t - start) / DURATION;
            if (u >= 1) {
                start = null;
                sprite.visible = false;
                next = t + 150 + Math.random() * 200;
                return;
            }
            const x = dir > 0 ? -2700 + 2500 * u : -200 - 2500 * u;
            sprite.position.set(x, 220 + Math.sin(t * 0.9) * 40, WALL_Z + 420);
            sprite.material.rotation = Math.sin(t * 0.7) * 0.05;
            sprite.material.opacity = 0.2 * Math.min(1, u / 0.2, (1 - u) / 0.2) * (0.85 + 0.15 * Math.sin(t * 2.3));
        }
    };
}

// ---------- the bookcase ----------

// A tall oak bookcase: a dark back, thick sides on plinths, a moulded cornice, shelves with a
// front lip; on them books of many sizes and colours, most upright, some leaning, now and then
// a small stack lying flat; gilt bands on their spines (instanced: a few draw calls in all).
function bookcase(x0, x1, z, assets) {
    const { materials, leatherNormal } = assets;
    const group = new THREE.Group();
    const oak = assets.pbr('dark_wood', [2, 1], { color: 0x6a4a34, normalScale: 1.2, roughness: 0.65 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 2900, 10), assets.pbr('dark_wood', [3, 3], { color: 0x2a1c14, normalScale: 0.8, roughness: 0.8 }));
    back.position.set((x0 + x1) / 2, 100, z - 60);
    group.add(back);
    [x0 - 22, x1 + 22].forEach(x => {
        const side = new THREE.Mesh(new THREE.BoxGeometry(44, 2900, 140), oak);
        side.position.set(x, 100, z);
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(64, 120, 160), oak);
        plinth.position.set(x, -1300, z + 4);
        group.add(side, plinth);
    });
    [[x1 - x0 + 140, 50, 180, 1580], [x1 - x0 + 110, 26, 160, 1545], [x1 - x0 + 170, 20, 200, 1612]].forEach(([w, h, d, y]) => {
        const cornice = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), oak);
        cornice.position.set((x0 + x1) / 2, y, z + 10);
        group.add(cornice);
    });

    const palette = [0x6a1f1c, 0x24402a, 0x2a3358, 0x5a3c22, 0x7a5420, 0x40223f, 0x1f4242, 0x6e6046, 0x2e2a26, 0x8a2e22, 0x3a4a2a];
    const books = [];
    const bands = [];
    const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(5);
    for (let y = -1150; y <= 1350; y += 250) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 18, 130), oak);
        shelf.position.set((x0 + x1) / 2, y - 9, z);
        const lip = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 30, 8), oak);
        lip.position.set((x0 + x1) / 2, y - 12, z + 66);
        group.add(shelf, lip);
        let x = x0 + 6;
        while (x < x1 - 40) {
            const r = rnd();
            if (r < 0.05) { x += 25 + rnd() * 40; continue; }
            if (r < 0.11) {
                // A small stack lying flat.
                const w = 150 + rnd() * 60;
                let sy = y;
                for (let k = 0, n = 2 + Math.floor(rnd() * 3); k < n; k++) {
                    const hh = 22 + rnd() * 14;
                    books.push({ x: x + w / 2 + (rnd() - 0.5) * 10, y: sy + hh / 2, z: z + 4, w, h: hh, d: 95 + rnd() * 20, rz: 0, ry: (rnd() - 0.5) * 0.12, color: palette[Math.floor(rnd() * palette.length)], flat: true });
                    sy += hh;
                }
                x += w + 6;
                continue;
            }
            const w = 16 + rnd() * 26;
            const h = 140 + rnd() * 85;
            const d = 80 + rnd() * 30;
            const lean = r > 0.95 ? -(0.18 + rnd() * 0.2) : 0;
            const color = palette[Math.floor(rnd() * palette.length)];
            const bx = x + w / 2 + (lean ? h * 0.18 : 0);
            books.push({ x: bx, y: y + h / 2 * Math.cos(lean), z: z + 30 - (110 - d) / 2, w, h, d, rz: lean, ry: 0, color });
            // Gilt bands near the top and bottom of most spines.
            if (rnd() < 0.75) [0.12, 0.85].forEach(k => bands.push({ x: bx, y: y + h * k, z: z + 30 - (110 - d) / 2 + d / 2 + 0.6, w: w * 0.96, rz: lean, pivotY: y, h }));
            x += w + (lean ? h * 0.4 : 1.2);
        }
    }
    const leather = new THREE.MeshStandardMaterial({ roughness: 0.75, normalMap: leatherNormal, normalScale: new THREE.Vector2(0.8, 0.8) });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), leather, books.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const color = new THREE.Color();
    books.forEach((b, i) => {
        q.setFromEuler(e.set(0, b.ry, b.rz));
        m.compose(new THREE.Vector3(b.x, b.y, b.z), q, b.flat ? new THREE.Vector3(b.w, b.h, b.d) : new THREE.Vector3(b.w, b.h, b.d));
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, color.setHex(b.color).multiplyScalar(0.65 + rnd() * 0.55));
    });
    group.add(mesh);
    const gilt = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 5, 1), materials.brass, bands.length);
    bands.forEach((b, i) => {
        q.setFromEuler(e.set(0, 0, b.rz));
        m.compose(new THREE.Vector3(b.x + Math.sin(-b.rz) * (b.y - b.pivotY), b.pivotY + (b.y - b.pivotY) * Math.cos(b.rz), b.z), q, new THREE.Vector3(b.w, 1, 1.2));
        gilt.setMatrixAt(i, m);
    });
    group.add(gilt);
    return group;
}

// ---------- the window ----------

// A pointed (lancet) arch, w wide and h tall, centred on the origin.
function archShape(w, h, path = new THREE.Shape()) {
    const r = w * 0.85; // (the two arcs' radius: > w/2 makes the point)
    const spring = h / 2 - Math.sqrt(r * r - (r - w / 2) ** 2);
    const a = Math.acos((r - w / 2) / r);
    path.moveTo(-w / 2, -h / 2);
    path.lineTo(w / 2, -h / 2);
    path.lineTo(w / 2, spring);
    path.absarc(w / 2 - r, spring, r, 0, a, false);
    path.absarc(-w / 2 + r, spring, r, Math.PI - a, Math.PI, false);
    path.lineTo(-w / 2, -h / 2);
    return path;
}

function skyMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uTop: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
            uCloud: { value: new THREE.Color() }, uStars: { value: 1 }, uClouds: { value: 0.4 },
            uSun: { value: new THREE.Vector3(0.5, 0.5, 0) }, uMoon: { value: new THREE.Vector3(0.66, 0.8, 1) },
            uAspect: { value: WIN.h / WIN.w }
        },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
            varying vec2 vUv;
            uniform float uTime, uStars, uClouds, uAspect;
            uniform vec3 uTop, uBottom, uGlow, uCloud, uSun, uMoon;
            float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise(vec2 p) {
                vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
                return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
            }
            float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
            void main() {
                vec2 uv = vUv;
                vec2 sq = vec2(uv.x, uv.y * uAspect);
                // The sky: a gradient, glowing toward the horizon and around the sun.
                vec3 col = mix(uBottom, uTop, smoothstep(0.0, 0.85, uv.y));
                float sunD = length(sq - vec2(uSun.x, uSun.y * uAspect));
                col += uGlow * 0.35 * smoothstep(0.9, 0.0, uv.y) * (0.6 + 0.4 * uSun.z);
                col += uGlow * uSun.z * 0.6 * exp(-sunD * 4.0);
                // Stars, twinkling (night, fading at dawn and dusk).
                vec2 g = uv * vec2(34.0, 56.0);
                vec2 id = floor(g); vec2 f = fract(g) - 0.5;
                float h = hash(id);
                if (h > 0.9 && uStars > 0.0) {
                    float tw = 0.55 + 0.45 * sin(uTime * (0.8 + h * 2.5) + h * 60.0);
                    col += vec3(0.9, 0.93, 1.0) * smoothstep(0.14, 0.0, length(f)) * tw * (h - 0.9) * 9.0 * uStars * smoothstep(0.1, 0.4, uv.y);
                }
                // The moon (with its maria) and the sun.
                vec2 mc = vec2(uMoon.x, uMoon.y * uAspect);
                float md = length(sq - mc);
                float maria = fbm((sq - mc) * 40.0 + 3.0);
                col = mix(col, vec3(1.0, 0.97, 0.88) * (0.82 + 0.25 * maria), smoothstep(0.052, 0.046, md) * uMoon.z);
                col += vec3(0.5, 0.6, 0.95) * 0.25 * smoothstep(0.35, 0.0, md) * uMoon.z;
                col = mix(col, vec3(1.0, 0.98, 0.9), smoothstep(0.045, 0.038, sunD) * uSun.z);
                // Clouds drifting slowly across.
                float c = fbm(vec2(uv.x * 1.6 + uTime * 0.01, uv.y * 7.5) + fbm(vec2(uv.x * 4.0, uv.y * 4.0)) * 0.6);
                float cloud = smoothstep(0.55 - uClouds * 0.25, 0.85, c) * smoothstep(0.05, 0.4, uv.y);
                col = mix(col, uCloud * (0.75 + 0.35 * c), cloud * 0.8);
                // The leaded glass: diamond panes of slightly different glass, lead between them.
                vec2 lattice = vec2(uv.x * 7.0, uv.y * 7.0 * uAspect / 1.6);
                vec2 dia = vec2(lattice.x + lattice.y, lattice.x - lattice.y);
                vec2 cell = floor(dia);
                vec2 lf = abs(fract(dia) - 0.5);
                float lead = smoothstep(0.47, 0.5, max(lf.x, lf.y));
                float pane = hash(cell);
                col *= 0.93 + 0.1 * pane;
                col = mix(col, vec3(0.02, 0.02, 0.025), lead);
                gl_FragColor = vec4(col, 1.0);
            }`
    });
}

function windowGroup(sky, stone, block) {
    const group = new THREE.Group();
    const skyGeometry = new THREE.ShapeGeometry(archShape(WIN.w, WIN.h), 32);
    // ShapeGeometry's uv are positions; make them 0..1 over the window.
    const p = skyGeometry.attributes.position;
    const uv = skyGeometry.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + WIN.w / 2) / WIN.w, (p.getY(i) + WIN.h / 2) / WIN.h);
    group.add(new THREE.Mesh(skyGeometry, sky));
    // The surround: a deep reveal and two moulded orders of dressed stone.
    [[WIN.w + 70, WIN.h + 70, 60, 10], [WIN.w + 170, WIN.h + 150, 40, 30]].forEach(([w, h, depth, z]) => {
        const shape = archShape(w, h);
        shape.holes.push(archShape(w - (w === WIN.w + 70 ? 70 : 100), h - (w === WIN.w + 70 ? 70 : 80), new THREE.Path()));
        const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 6, bevelSize: 6, bevelSegments: 2, curveSegments: 32 }), stone);
        frame.material = stone;
        frame.position.z = z;
        group.add(frame);
    });
    // Iron: a central mullion up into the point of the arch and two transoms (the leading is in
    // the glass).
    const iron = new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 0.6, metalness: 0.6 });
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(14, WIN.h, 14), iron);
    mullion.position.set(0, 0, 10);
    group.add(mullion);
    [-WIN.h / 4, WIN.h / 10].forEach(y => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(WIN.w, 12, 14), iron);
        bar.position.set(0, y, 10);
        group.add(bar);
    });
    const sill = new THREE.Mesh(new THREE.BoxGeometry(WIN.w + 240, 36, 160), block);
    sill.position.set(0, -WIN.h / 2 - 50, 60);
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
        uniforms: { uColor: { value: new THREE.Color(0x8aa0ff) }, uOpacity: { value: 0.075 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uOpacity;
            void main() {
                float along = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
                float across = sin(vUv.x * 3.14159);
                gl_FragColor = vec4(uColor, uOpacity * along * across * across);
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

// ---------- the floating candles ----------

// Wax pillars of different heights, softened and dripping at the top, each with a flame and a
// glow, bobbing slowly. Three draw calls for all of them: the wax (instanced), the flames and the
// glows (points whose size flickers, drawn by a small shader).
function floatingCandles(canvasTexture, textures) {
    // One candle's wax: an uneven pillar 1 unit tall (scaled per candle), with a few drips.
    const parts = [];
    const lathe = new THREE.LatheGeometry([
        new THREE.Vector2(9.5, 0), new THREE.Vector2(9.1, 0.6), new THREE.Vector2(8.8, 0.93),
        new THREE.Vector2(8.1, 0.985), new THREE.Vector2(4, 0.96), new THREE.Vector2(0, 0.955)
    ], 20);
    parts.push(lathe);
    [[0.7, 0.35], [2.4, 0.55], [4.1, 0.22]].forEach(([a, len]) => {
        const drip = new THREE.CapsuleGeometry(1.8, 1, 3, 6);
        drip.scale(1, len / 3.8, 1); // (the capsule is 3.8 tall: now `len` of the candle's height)
        drip.translate(Math.cos(a) * 9, 0.98 - len / 2, Math.sin(a) * 9);
        parts.push(drip);
    });
    const geometry = mergeGeometries(parts);
    const waxMap = canvasTexture(16, 64, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#ffd9a0');
        grad.addColorStop(0.18, '#f2e6cc');
        grad.addColorStop(1, '#d8cbaa');
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
    });
    const wax = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ map: waxMap, emissiveMap: waxMap, emissive: 0x8a5a26, emissiveIntensity: 0.55, roughness: 0.5 }), FLOATING);
    const candles = [];
    const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(23);
    for (let i = 0; i < FLOATING; i++) {
        candles.push({ x: (rnd() * 2 - 1) * 2100, y: 330 + rnd() * 700, z: -350 - rnd() * 1000, h: 70 + rnd() * 70, phase: rnd() * 10, speed: 0.35 + rnd() * 0.4, tilt: (rnd() - 0.5) * 0.12 });
    }
    // Flames and glows: points, sized in world units, flickering.
    const flamePositions = new Float32Array(FLOATING * 3);
    const flameSizes = new Float32Array(FLOATING);
    const flameGeometry = new THREE.BufferGeometry();
    flameGeometry.setAttribute('position', new THREE.BufferAttribute(flamePositions, 3));
    flameGeometry.setAttribute('aSize', new THREE.BufferAttribute(flameSizes, 1));
    const haloSizes = new Float32Array(FLOATING);
    const haloGeometry = new THREE.BufferGeometry();
    haloGeometry.setAttribute('position', flameGeometry.attributes.position);
    haloGeometry.setAttribute('aSize', new THREE.BufferAttribute(haloSizes, 1));
    const flameMap = canvasTexture(128, 128, (g, w) => {
        const c = w / 2;
        const r = g.createRadialGradient(c, c * 1.22, 2, c, c * 1.05, w * 0.42);
        r.addColorStop(0, 'rgba(255,255,245,1)');
        r.addColorStop(0.3, 'rgba(255,220,130,0.95)');
        r.addColorStop(0.7, 'rgba(255,130,40,0.5)');
        r.addColorStop(1, 'rgba(255,90,10,0)');
        g.fillStyle = r;
        g.beginPath();
        g.moveTo(c, 8);
        g.bezierCurveTo(c + w * 0.2, w * 0.45, c + w * 0.18, w * 0.92, c, w - 6);
        g.bezierCurveTo(c - w * 0.18, w * 0.92, c - w * 0.2, w * 0.45, c, 8);
        g.fill();
    });
    const pointsMaterial = (map, color, opacity) => new THREE.ShaderMaterial({
        uniforms: { map: { value: map }, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uScale: { value: 1100 } },
        vertexShader: `attribute float aSize; uniform float uScale;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = aSize * uScale / -mv.z;
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: `uniform sampler2D map; uniform vec3 uColor; uniform float uOpacity;
            void main() { vec4 t = texture2D(map, vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y)); gl_FragColor = vec4(uColor * t.rgb, t.a * uOpacity); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    const flames = new THREE.Points(flameGeometry, pointsMaterial(flameMap, 0xffe0b0, 1));
    const halos = new THREE.Points(haloGeometry, pointsMaterial(textures.glow, 0xffa040, 0.4));
    flames.frustumCulled = halos.frustumCulled = false;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const api = {
        wax, flames, halos, daylight: 0,
        setScale(s) { flames.material.uniforms.uScale.value = s; halos.material.uniforms.uScale.value = s; },
        update(t) {
            const glow = 1 - api.daylight;
            candles.forEach((c, i) => {
                const y = c.y + Math.sin(t * c.speed + c.phase) * 16;
                q.setFromEuler(e.set(c.tilt, 0, c.tilt * 0.6 + Math.sin(t * c.speed * 0.7 + c.phase) * 0.03));
                m.compose(new THREE.Vector3(c.x, y, c.z), q, new THREE.Vector3(1, c.h, 1));
                wax.setMatrixAt(i, m);
                const flicker = 0.85 + 0.1 * Math.sin(t * 8 + c.phase * 3) + 0.05 * Math.sin(t * 17 + c.phase);
                flamePositions[i * 3] = c.x + Math.sin(c.tilt * 0.6) * -c.h;
                flamePositions[i * 3 + 1] = y + c.h + 15;
                flamePositions[i * 3 + 2] = c.z;
                flameSizes[i] = 40 * flicker;
                haloSizes[i] = 190 * (0.9 + 0.1 * flicker) * (0.5 + 0.5 * glow);
            });
            wax.instanceMatrix.needsUpdate = true;
            flameGeometry.attributes.position.needsUpdate = true;
            flameGeometry.attributes.aSize.needsUpdate = true;
            haloGeometry.attributes.aSize.needsUpdate = true;
        }
    };
    return api;
}

// Several geometries as one (non-indexed: position, normal, uv).
function mergeGeometries(list) {
    const parts = list.map(g => (g.index ? g.toNonIndexed() : g));
    const count = parts.reduce((n, g) => n + g.attributes.position.count, 0);
    const merged = new THREE.BufferGeometry();
    ['position', 'normal', 'uv'].forEach(name => {
        const size = parts[0].attributes[name].itemSize;
        const array = new Float32Array(count * size);
        let offset = 0;
        parts.forEach(g => { array.set(g.attributes[name].array, offset); offset += g.attributes[name].array.length; });
        merged.setAttribute(name, new THREE.BufferAttribute(array, size));
    });
    return merged;
}
