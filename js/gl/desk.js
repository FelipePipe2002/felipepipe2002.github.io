// The reading desk in front of the book, lit by its candle: an old oak top marked by ink and wax,
// a leather blotter, and on it a chamberstick candle (the scene's main light, flickering),
// a glass inkwell with a quill, a stack of old books, a sealed scroll, a numbered d20 and an
// hourglass whose sand shows how far through the book the reader is. Everything sits on a soft
// contact shadow, cast away from the candle. Positions follow the book's size (layout).
//
// Easter eggs (listed in the project notes): click the d20 and a spell ("Depulso") throws it at the book: a
// rigid body, it bounces off the book, the desk and the edges of the desk on screen, tumbles to
// rest on a face by itself, and the number on top is spoken over it; click the
// quill and "Wingardium Leviosa" lifts it out of the inkwell for a while; click the candle to snuff
// it out and light it again, the hourglass to turn it over (its sand then runs back down).

import * as THREE from 'three';

const CANDLE = 850; // the candle light's strength (decay 1: it fades with distance)
const D20 = 30;      // the d20's radius (lying on a face, its centre is 0.7558 r above the desk)
const D20_REST = D20 * 0.7558;
const TAU = Math.PI * 2;

export function createDesk(assets) {
    const { materials, textures, canvasTexture, env } = assets;
    const group = new THREE.Group();
    const seeded = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(11);
    const glossy = (params) => new THREE.MeshPhysicalMaterial({ envMap: env, envMapIntensity: 1, ...params });

    // ---------- the desk: an oak top, ink and wax spilled on it over the years ----------

    // An old worn tabletop (Poly Haven's Wood Table Worn, a 55 cm photo tile): stained, scuffed,
    // rubbed smoother where hands rest. Its relief and roughness show in the candle's highlights.
    const woodTop = assets.pbr('wood_table_worn', [7000 / 620, 2600 / 620], { color: 0xd8c4ac, normalScale: 2.2, roughness: 0.75 });
    woodTop.roughnessMap.colorSpace = THREE.NoColorSpace;
    const topGeometry = new THREE.PlaneGeometry(7000, 2600);
    const top = new THREE.Mesh(topGeometry, woodTop);
    top.rotation.x = -Math.PI / 2;
    group.add(top);
    const spills = new THREE.Mesh(new THREE.PlaneGeometry(1600, 700), new THREE.MeshStandardMaterial({ map: spillTexture(canvasTexture), transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1 }));
    spills.rotation.x = -Math.PI / 2;
    spills.position.y = 0.3;
    group.add(spills);

    // A soft shadow under each thing, longest away from the candle.
    const shadowMap = canvasTexture(128, 128, (g, w) => {
        const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        r.addColorStop(0, 'rgba(0,0,0,0.75)');
        r.addColorStop(0.45, 'rgba(0,0,0,0.42)');
        r.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = r;
        g.fillRect(0, 0, w, w);
    }, { srgb: false });
    const shadows = [];
    function contactShadow(parent, w, d, strength = 1) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0.8 * strength, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
        mesh.rotation.x = -Math.PI / 2;
        mesh.scale.set(w, d, 1);
        mesh.position.y = 0.5;
        mesh.userData = { w, d, owner: parent };
        group.add(mesh);
        shadows.push(mesh);
        return mesh;
    }

    // ---------- the blotter: green leather, stitched, with brown leather corners ----------

    const blotter = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({
        map: blotterTexture(canvasTexture),
        normalMap: assets.leatherNormal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.82,
        // (The desk's flat layers are told apart by depth offsets: the wood, its
        // spills, the blotter, then the shadows on top.)
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4
    }));
    blotter.rotation.x = -Math.PI / 2;
    blotter.position.y = 0.8;
    group.add(blotter);
    const cornerMaterial = assets.pbr('leather_white', [0.3, 0.3], { color: 0x5a3820, normalScale: 1.2, roughness: 0.6 });
    const cornerShape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(70, 0), new THREE.Vector2(0, 70)]);
    const cornerGeometry = new THREE.ExtrudeGeometry(cornerShape, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 1.2, bevelSegments: 2 });
    const corners = [0, 1, 2, 3].map(() => {
        const mesh = new THREE.Mesh(cornerGeometry, cornerMaterial);
        mesh.rotation.x = -Math.PI / 2;
        group.add(mesh);
        return mesh;
    });

    // ---------- the candle in a brass chamberstick ----------

    const candle = new THREE.Group();
    const brass = materials.brass;
    // The chamberstick: a wide drip pan with a rolled rim, a turned socket with a collar, and a
    // loop handle with a thumb rest.
    const dish = new THREE.Mesh(new THREE.LatheGeometry(smooth([[0, 0], [48, 0.5], [56, 2.5], [59, 6.5], [57, 9], [52, 6], [30, 4.5], [17, 5.5], [13, 9]], 40), 56), brass);
    const socket = new THREE.Mesh(new THREE.LatheGeometry(smooth([[12, 8], [15, 11], [13.5, 18], [13, 26], [15, 29], [19.5, 33], [20, 37], [17.5, 39], [16, 37]], 40), 40), brass);
    const handlePath = new THREE.CatmullRomCurve3([
        new THREE.Vector3(54, 5, -9), new THREE.Vector3(70, 7, -11), new THREE.Vector3(80, 12, 0),
        new THREE.Vector3(70, 7, 11), new THREE.Vector3(54, 5, 9)
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(handlePath, 32, 2.8, 10, false), brass);
    const thumb = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 2.4, 24), brass);
    thumb.position.set(76, 15, 0);
    thumb.rotation.z = -0.35;

    // The wax: an ivory pillar, a little uneven, burned down into a hollow at the top whose
    // rim has softened and sagged on one side, with runs of wax down its side that end in
    // drops, and a puddle that has spilled over the socket's collar.
    const waxMap = canvasTexture(128, 256, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#f6e8c8');
        grad.addColorStop(0.15, '#eadbb6');
        grad.addColorStop(1, '#d6c39a');
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 260; i++) {
            g.fillStyle = `rgba(${seeded() < 0.5 ? '140,110,70' : '255,248,230'},${seeded() * 0.07})`;
            g.fillRect(seeded() * w, seeded() * h, 1 + seeded() * 2, 3 + seeded() * 20);
        }
    });
    // (Light from the flame glows through the wax near the top: a warm emissive band.)
    const glowMap = canvasTexture(16, 128, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#ffc070');
        grad.addColorStop(0.12, '#c06818');
        grad.addColorStop(0.32, '#2a1204');
        grad.addColorStop(0.6, '#000000');
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
    });
    const waxMaterial = new THREE.MeshStandardMaterial({ color: 0xe6d6b4, map: waxMap, emissiveMap: glowMap, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.38, bumpMap: waxMap, bumpScale: 0.8 });
    const waxH = 150;
    const waxGeometry = new THREE.LatheGeometry(smooth([[16, 0], [15.6, 40], [15.3, waxH - 10], [15, waxH - 1.5], [13.6, waxH + 1], [10.5, waxH - 3], [6, waxH - 6], [0, waxH - 7]], 48), 48); // (bottom to top: the glow map's warm end is at the top)
    // (Uneven: the radius wanders a little round and down the pillar; the rim sags on one side.)
    {
        const pos = waxGeometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            const y = pos.getY(i);
            const r = Math.hypot(x, z);
            if (r < 0.01) continue;
            const a = Math.atan2(z, x);
            const k = 1 + 0.02 * Math.sin(a * 3 + y * 0.05) + 0.015 * Math.sin(a * 7 - y * 0.11);
            pos.setX(i, x * k);
            pos.setZ(i, z * k);
            if (y > waxH - 12) pos.setY(i, y - 4 * Math.max(0, Math.cos(a - 0.6)) * (r / 15));
        }
        waxGeometry.computeVertexNormals();
    }
    const wax = new THREE.Mesh(waxGeometry, waxMaterial);
    wax.position.y = 38;
    // The molten pool in the hollow, glowing.
    const melt = new THREE.Mesh(new THREE.CircleGeometry(11, 28), new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffa040, emissiveIntensity: 0.9, roughness: 0.15 }));
    melt.rotation.x = -Math.PI / 2;
    melt.position.y = 38 + waxH - 6.5;
    // Runs of wax: tubes down the side, thick where they start at the rim, thin, ending in a drop.
    function dripGeometry(a, len) {
        const r0 = 15.6;
        const pts = [];
        for (let i = 0; i <= 8; i++) {
            const t = i / 8;
            const y = waxH - 1 - t * len;
            const wander = Math.sin(t * 5 + a * 3) * 0.08;
            const rr = t === 0 ? r0 - 1.5 : r0 + 0.3;
            pts.push(new THREE.Vector3(Math.cos(a + wander) * rr, y, Math.sin(a + wander) * rr));
        }
        const path = new THREE.CatmullRomCurve3(pts);
        const geometry = new THREE.TubeGeometry(path, 24, 1, 8, false);
        const pos = geometry.attributes.position;
        const centre = new THREE.Vector3();
        const v = new THREE.Vector3();
        for (let i = 0; i <= 24; i++) {
            const t = i / 24;
            path.getPointAt(t, centre);
            // Thick at the rim, thinning, then a round drop at the end.
            const f = 3.2 * (1 - t) ** 0.6 * 0.7 + 1.2 + (t > 0.85 ? Math.sin(((t - 0.85) / 0.15) * Math.PI) * 1.6 : 0);
            for (let k = 0; k <= 8; k++) {
                const idx = i * 9 + k;
                v.fromBufferAttribute(pos, idx).sub(centre).multiplyScalar(f);
                // (Flattened against the pillar.)
                const out = new THREE.Vector3(centre.x, 0, centre.z).normalize();
                const d = v.dot(out);
                v.addScaledVector(out, -d * 0.55);
                pos.setXYZ(idx, centre.x + v.x, centre.y + v.y, centre.z + v.z);
            }
        }
        geometry.computeVertexNormals();
        return geometry;
    }
    const drips = new THREE.Group();
    [[0.4, 46], [1.3, 92], [2.2, 30], [3.1, 120], [4.0, 58], [4.9, 140], [5.6, 24]].forEach(([a, len]) => drips.add(new THREE.Mesh(dripGeometry(a, len), waxMaterial)));
    drips.position.y = 38;
    // The puddle that ran down over the collar into the pan.
    const puddle = new THREE.Mesh(new THREE.LatheGeometry(smooth([[0, 0], [22, 0], [25, 1.2], [24, 2.6], [18, 3.2], [0, 3.2]], 16), 32), waxMaterial);
    puddle.position.set(6, 5.6, 4);
    puddle.scale.set(1, 1, 0.75);
    const collarDrip = new THREE.Mesh(new THREE.SphereGeometry(4.5, 12, 8), waxMaterial);
    collarDrip.scale.set(1, 1.8, 0.8);
    collarDrip.position.set(Math.cos(3.1) * 19, 30, Math.sin(3.1) * 19);

    // The wick: curled and charred, glowing at its tip.
    const wickPath = new THREE.CatmullRomCurve3([new THREE.Vector3(0, waxH - 7, 0), new THREE.Vector3(0.5, waxH - 1, 0.2), new THREE.Vector3(1.8, waxH + 5, 0.4), new THREE.Vector3(3.6, waxH + 8.5, 0.6)]);
    const wick = new THREE.Mesh(new THREE.TubeGeometry(wickPath, 12, 0.9, 6, false), new THREE.MeshBasicMaterial({ color: 0x140c06 }));
    wick.position.y = 38;
    const ember = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff7a20 }));
    ember.position.set(3.6, 38 + waxH + 8.5, 0.6);

    // The flame, in layers: a wide orange outer flame, a bright yellow-white core, a small blue
    // base where it meets the wick; and the glow around it.
    const flameY = 38 + waxH + 22;
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.flame, color: 0xffc890, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    flame.scale.set(19, 42, 1);
    flame.position.y = flameY;
    const coreMap = canvasTexture(32, 64, (g, w, h) => {
        const r = g.createRadialGradient(w / 2, h * 0.62, 1, w / 2, h * 0.55, h * 0.42);
        r.addColorStop(0, 'rgba(255,255,250,1)');
        r.addColorStop(0.45, 'rgba(255,245,200,0.85)');
        r.addColorStop(1, 'rgba(255,220,140,0)');
        g.fillStyle = r;
        g.beginPath();
        g.moveTo(w / 2, 4);
        g.bezierCurveTo(w * 0.85, h * 0.45, w * 0.8, h * 0.95, w / 2, h - 3);
        g.bezierCurveTo(w * 0.2, h * 0.95, w * 0.15, h * 0.45, w / 2, 4);
        g.fill();
    });
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: coreMap, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    core.scale.set(8, 20, 1);
    core.position.y = flameY - 5;
    const blue = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.glow, color: 0x3a6cff, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55, fog: false }));
    blue.scale.set(9, 7, 1);
    blue.position.y = flameY - 16;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.glow, color: 0xffa64d, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45, fog: false }));
    halo.scale.set(260, 260, 1);
    halo.position.y = flameY - 4;
    [flame, core, blue, halo, melt].forEach(o => { o.raycast = () => {}; }); // (glows don't take clicks)
    const flames = [flame, core, blue, ember];
    candle.add(dish, socket, handle, thumb, wax, melt, drips, puddle, collarDrip, wick, ember, flame, core, blue, halo);
    group.add(candle);
    contactShadow(candle, 150, 120);
    const light = new THREE.PointLight(0xffa04a, CANDLE, 0, 1);
    // (A faint warm fill so nothing on the desk falls to black on the side away from the candle.)
    const fill = new THREE.HemisphereLight(0xffd8a8, 0x1a0e06, 0.25);
    group.add(fill);

    // Smoke from a snuffed candle: a few soft puffs rising and spreading.
    const smoke = Array.from({ length: 8 }, () => {
        const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.glow, color: 0x9a9088, transparent: true, opacity: 0, depthWrite: false, fog: false }));
        puff.position.copy(flame.position);
        puff.raycast = () => {};
        candle.add(puff);
        return puff;
    });

    // ---------- the inkwell (faceted glass, a brass collar) and its quill ----------

    const ink = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), ...smooth([[30, 0], [37, 4], [39, 18], [36, 38], [26, 49], [17, 54], [16, 58]])], 40), glossy({ color: 0x0b1428, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.45 }));
    const collar = new THREE.Mesh(new THREE.LatheGeometry(profile([[15, 56], [19, 58], [19, 66], [16, 68], [15, 66]]), 24), brass);
    const inkSurface = new THREE.Mesh(new THREE.CircleGeometry(14.5, 20), new THREE.MeshPhysicalMaterial({ color: 0x05060c, roughness: 0.02, clearcoat: 1, envMap: env }));
    inkSurface.rotation.x = -Math.PI / 2;
    inkSurface.position.y = 64;
    const quill = new THREE.Mesh(bentPlane(46, 330, 16, 22), new THREE.MeshStandardMaterial({ map: quillTexture(canvasTexture), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.75 }));
    quill.position.set(10, 210, -4);
    quill.rotation.set(-0.12, 0.5, -0.3);
    const quillRest = { position: quill.position.clone(), rotation: quill.rotation.clone() };
    ink.add(glass, collar, inkSurface, quill);
    group.add(ink);
    contactShadow(ink, 110, 95);

    // ---------- the d20: dark red resin, its numbers inked in gold ----------

    const d20 = new THREE.Mesh(numberedIcosahedron(D20), glossy({ map: d20Texture(canvasTexture), roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15, envMapIntensity: 0.7 }));
    const d20Holder = new THREE.Group();
    d20Holder.add(d20);
    group.add(d20Holder);
    d20.quaternion.copy(faceUp(d20.geometry, 20));
    const d20Shadow = contactShadow(d20Holder, 80, 70);

    // ---------- a stack of old books ----------

    const stack = new THREE.Group();
    let y = 0;
    const tomes = [
        [230, 58, 330, 0x7a2a22, -0.08, ['Advanced Pointer', 'Arithmetic']],
        [210, 52, 300, 0x2e5238, 0.12, ['Hogwash and', 'Heap Corruption']],
        [244, 64, 345, 0x6a4529, 0.04, ['A Field Guide', 'to Recursion']]
    ].map(([w, h, d, color, tilt, titleLines], i) => {
        const book = oldBook(assets, w, h, d, color, i, titleLines);
        book.position.y = y;
        book.rotation.y = Math.PI / 2 + tilt;
        y += h;
        stack.add(book);
        return book;
    });
    // A loose note left on top of the stack; now and then a draft lifts its free end and lets it
    // settle again (stepNote).
    const noteGeometry = new THREE.PlaneGeometry(170, 118, 12, 6);
    noteGeometry.rotateX(-Math.PI / 2);
    const noteBase = noteGeometry.attributes.position.array.slice();
    const note = new THREE.Mesh(noteGeometry, new THREE.MeshStandardMaterial({ map: noteTexture(canvasTexture), roughness: 0.95, side: THREE.DoubleSide }));
    note.position.set(30, y + 0.6, 34);
    note.rotation.y = 0.2;
    stack.add(note);
    group.add(stack);
    contactShadow(stack, 420, 300);

    // ---------- the scroll: rolled parchment, tied with a red ribbon and sealed ----------

    const scroll = new THREE.Group();
    const parchment = parchmentTexture(canvasTexture);
    const rolled = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 250, 32, 1, true), new THREE.MeshStandardMaterial({ map: parchment, roughness: 1, side: THREE.DoubleSide }));
    rolled.rotation.z = Math.PI / 2;
    rolled.position.y = 17;
    const endMap = scrollEndTexture(canvasTexture);
    [-1, 1].forEach(side => {
        const end = new THREE.Mesh(new THREE.CircleGeometry(17, 32), new THREE.MeshStandardMaterial({ map: endMap, roughness: 0.9 }));
        end.position.set(side * 125, 17, 0);
        end.rotation.y = side * Math.PI / 2;
        scroll.add(end);
    });
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(17.8, 17.8, 12, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x7a1218, roughness: 0.45, side: THREE.DoubleSide }));
    ribbon.rotation.z = Math.PI / 2;
    ribbon.position.set(30, 17, 0);
    const seal = new THREE.Mesh(new THREE.LatheGeometry(profile([[0, 0], [15, 0], [17, 1.5], [16, 4], [11, 5.5], [0, 5]]), 24), glossy({ map: sealTexture(canvasTexture), color: 0xffffff, roughness: 0.35, clearcoat: 0.4, envMapIntensity: 0.5 }));
    seal.rotation.x = Math.PI / 2;
    seal.position.set(30, 17, 17.5);
    scroll.add(rolled, ribbon, seal);
    scroll.rotation.y = 0.35;
    group.add(scroll);
    contactShadow(scroll, 280, 70);

    // ---------- the hourglass: how far through the book the reader is ----------

    const hourglass = new THREE.Group();
    const frameWood = assets.pbr('dark_wood', [0.5, 0.5], { color: 0x6a4630, normalScale: 1, roughness: 0.6 });
    const plateGeometry = new THREE.CylinderGeometry(30, 30, 8, 24);
    [4, 136].forEach(py => {
        const plate = new THREE.Mesh(plateGeometry, frameWood);
        plate.position.y = py;
        hourglass.add(plate);
    });
    for (let i = 0; i < 3; i++) {
        const post = new THREE.Mesh(new THREE.LatheGeometry(profile([[3, 0], [4.5, 8], [3, 20], [4, 64], [3, 108], [4.5, 120], [3, 128]]), 10), frameWood);
        const a = i * TAU / 3 + 0.3;
        post.position.set(Math.cos(a) * 23, 6, Math.sin(a) * 23);
        hourglass.add(post);
    }
    const bulbProfile = smooth([[2, 8], [14, 13], [20, 28], [17, 48], [7, 62], [3, 70], [7, 78], [17, 92], [20, 112], [14, 127], [2, 132]], 64);
    const bulbs = new THREE.Mesh(new THREE.LatheGeometry(bulbProfile, 36), glossy({ color: 0xdfe6ea, roughness: 0.04, transparent: true, opacity: 0.1, clearcoat: 1, depthWrite: false, envMapIntensity: 0.9, side: THREE.DoubleSide }));
    const sandMaterial = new THREE.MeshStandardMaterial({ color: 0xd8b07a, roughness: 1 });
    const sandBelow = new THREE.Mesh(new THREE.ConeGeometry(18, 1, 24), sandMaterial);
    const sandAbove = new THREE.Mesh(new THREE.ConeGeometry(18, 1, 24), sandMaterial);
    sandAbove.rotation.x = Math.PI; // (a funnel, its tip down at the neck)
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1, 6), sandMaterial);
    const glassParts = new THREE.Group();
    glassParts.add(sandBelow, sandAbove, stream, bulbs);
    hourglass.add(glassParts);
    // (It turns over about its middle: the parts hang from a pivot at half its height.)
    const hourglassPivot = new THREE.Group();
    hourglassPivot.position.y = 70;
    [...hourglass.children].forEach(part => { part.position.y -= 70; hourglassPivot.add(part); });
    hourglass.add(hourglassPivot);
    group.add(hourglass);
    contactShadow(hourglass, 90, 80);

    // ---------- where things go (half: half the book's width on screen; y: just under the book) ----------

    // cx: where the book's middle is (x); vw, distance: the window width and the camera's distance,
    // to keep things on screen: at depth z only |x| < vw/2 · (distance − z) / distance is visible.
    function layout({ half, y: deskY, cx = 0, vw = 1920, distance = 1100, pageGap }) {
        const room = z => (vw / 2) * (distance - z) / distance - 40;
        const right = (x, z) => Math.min(half + x, room(z) - cx);
        const left = (x, z) => Math.max(-half - x, -room(z) - cx);
        group.position.y = deskY;
        // (Shallow enough that the worn desk shows in front of it.)
        blotter.scale.set(2 * half + 200, 300, 1);
        blotter.position.set(0, 0.8, 100);
        const bw = half + 100;
        const bz = [100 - 150, 100 + 150];
        corners[0].position.set(-bw, 1.2, bz[1]); corners[0].rotation.z = 0;
        corners[1].position.set(bw, 1.2, bz[1]); corners[1].rotation.z = Math.PI / 2;
        corners[2].position.set(bw, 1.2, bz[0]); corners[2].rotation.z = Math.PI;
        corners[3].position.set(-bw, 1.2, bz[0]); corners[3].rotation.z = -Math.PI / 2;
        spills.position.set(-half + 200, 0.3, 120);
        candle.position.set(left(150, 150), 0, 150);
        ink.position.set(right(170, 110), 0, 110);
        hourglass.position.set(right(70, -60), 0, -60);
        d20Holder.position.set(Math.min(half * 0.62, right(0, 300)), 0, 300);
        // (The d20 moves inside its holder, in a box around the part of the desk on screen: the
        // book's front, the window's sides at each depth and, toward the camera, the screen's
        // bottom edge; in the holder's coordinates.)
        const hx = d20Holder.position.x;
        const hz = d20Holder.position.z;
        const screenEdge = distance + deskY / Math.tan(THREE.MathUtils.degToRad(15)); // (the depth where the desk leaves the screen)
        bounds = {
            wall: 62 - hz, back: -260 - hz, front: screenEdge - hz - 2 * D20 - 10,
            left: z => -room(z + hz) - cx - hx + 10, right: z => room(z + hz) - cx - hx - 10,
            bookLeft: -half - hx, bookRight: half - hx, deskY, distance, pageGap: pageGap ?? 44
        };
        if (!die) d20.position.set(0, D20_REST, 0);
        stack.position.set(left(260, -250), 0, -250);
        scroll.position.set(-half + 70, 0, 310);
        placeShadows();
    }

    // Shadows fall away from the candle: offset and stretched along that direction.
    const tmp = new THREE.Vector3();
    function placeShadows() {
        const flameAt = new THREE.Vector3();
        candle.updateWorldMatrix(true, true);
        flame.getWorldPosition(flameAt);
        group.worldToLocal(flameAt);
        shadows.forEach(mesh => {
            const { w, d, owner } = mesh.userData;
            (owner === d20Holder ? d20 : owner).getWorldPosition(tmp);
            group.worldToLocal(tmp);
            const dx = tmp.x - flameAt.x;
            const dz = tmp.z - flameAt.z;
            const dist = Math.hypot(dx, dz);
            const away = owner === candle ? 0 : Math.min(30, 4000 / Math.max(dist, 80));
            const nx = dist ? dx / dist : 0;
            const nz = dist ? dz / dist : 0;
            mesh.position.set(tmp.x + nx * away, 0.5, tmp.z + nz * away);
            mesh.rotation.z = -Math.atan2(nz, nx);
            mesh.scale.set(w + away * 2, d, 1);
        });
    }

    // ---------- moving things: flame, smoke, the d20, the hourglass, the quill ----------

    const flameWorld = new THREE.Vector3();
    let lit = 1;          // 0 snuffed … 1 burning
    let litTarget = 1;
    let flameTarget = 1;
    let smokeStart = -10;
    let die = null;       // the d20 in flight: { v, w (spin), still (s at rest so far) }
    let turn = null;      // { start }
    let sand = null;      // the share of sand in the bottom bulb
    let flipOffset = 0;   // sand displaced by a flip, settling back to the reading level
    let levitate = null;  // { start }
    let twitchAt = -1;
    let pulledTome = null;
    let lastT = 0;
    let bounds = { wall: -240, back: -560, front: 70, left: () => -800, right: () => 800, bookLeft: -500, bookRight: 500, deskY: -400, distance: 1100, pageGap: 44 }; // (where the d20 may go; set by layout)

    function update(t, reading = 0, idle = false) {
        const dt = Math.min(0.05, t - (lastT || t));
        lastT = t;
        // The flame (and its light) fade out when snuffed, back in when lit again.
        const glow = litTarget * flameTarget * (idle ? 0.73 : 1);
        lit += Math.sign(glow - lit) * Math.min(Math.abs(glow - lit), dt * (litTarget ? 2.5 : 6));
        const flicker = 0.82 + 0.1 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 13.1 + 1.3) + 0.04 * Math.sin(t * 23.7);
        // (Snuffed, its light goes out with it: the room keeps only the moon and the faint fill.)
        light.intensity = CANDLE * lit * flicker;
        light.visible = lit > 0.001;
        flame.getWorldPosition(flameWorld);
        light.position.set(flameWorld.x + Math.sin(t * 5) * 2, flameWorld.y, flameWorld.z + 30);
        // (The flame sways a little and its tip stretches with the flicker; the core follows.)
        const sway = Math.sin(t * 3.1) * 1.2 + Math.sin(t * 7.7) * 0.6;
        flame.scale.set((19 + Math.sin(t * 9) * 1.5) * lit, 42 * flicker * 1.1 * lit, 1);
        flame.position.x = sway;
        core.scale.set(8 * lit, 20 * (0.9 + 0.2 * flicker) * lit, 1);
        core.position.x = sway * 0.6;
        blue.material.opacity = Math.min(1, 0.55 * lit);
        flames.forEach(o => { o.visible = lit > 0.02; });
        // (The wick's ember glows on a few seconds after the flame is out.)
        const afterglow = litTarget ? 0 : Math.max(0, 1 - (t - smokeStart) / 4);
        ember.visible = lit > 0.02 || afterglow > 0;
        ember.material.color.setRGB(1, 0.48 * Math.max(lit, afterglow), 0.12 * Math.max(lit, afterglow));
        halo.material.opacity = (0.35 + 0.15 * flicker) * lit;
        waxMaterial.emissiveIntensity = 0.9 * lit;
        melt.material.emissiveIntensity = 0.9 * lit;
        const since = t - smokeStart;
        smoke.forEach((puff, i) => {
            const age = since - i * 0.18;
            const on = age > 0 && age < 3.2;
            puff.visible = on;
            if (!on) return;
            puff.position.set(flame.position.x + Math.sin(age * 2 + i) * (4 + age * 6), flame.position.y - 12 + age * 46, flame.position.z + Math.cos(age * 1.6 + i) * 3);
            puff.scale.setScalar(10 + age * 26);
            puff.material.opacity = 0.22 * Math.min(1, age * 3) * (1 - age / 3.2);
        });

        stepDie(dt);
        // (The d20's shadow follows it, smaller and fainter as it flies higher.)
        if (die || d20Shadow.userData.moved) {
            const lift = Math.max(0, d20.position.y - D20_REST);
            d20Shadow.position.set(d20Holder.position.x + d20.position.x, 0.5, d20Holder.position.z + d20.position.z);
            const k = 1 / (1 + lift / 120);
            d20Shadow.scale.set(80 * k, 70 * k, 1);
            d20Shadow.material.opacity = 0.8 * k;
            d20Shadow.userData.moved = !!die;
        }
        stepHourglass(t, dt, reading);
        stepQuill(t);
        for (const tome of tomes) {
            const target = tome === pulledTome ? 66 : 0;
            tome.position.z = THREE.MathUtils.damp(tome.position.z, target, 9, dt);
            tome.position.x = tome.position.z * 0.22;
            tome.userData.title.visible = tome.position.z > 8;
        }
        note.position.x = 30 + tomes[2].position.x;
        note.position.z = 34 + tomes[2].position.z;
        stepNote(t);
    }

    // The d20 thrown by the spell: a rigid body (its twelve corners touch things) flung up at the
    // book. It bounces off the book, the desk and the sides of the box it's kept in (the desk on
    // screen), tumbles and rolls until it comes to rest on a face by itself; then its number is
    // read off the face on top. While it's in the air over the pages on screen, the HTML pages
    // (drawn over the scene) give way to the scene's own, so it flies in front of them.
    const GRAVITY = 2600;
    const up = new THREE.Vector3(0, 1, 0);
    const corners20 = (() => {
        const pos = d20.geometry.attributes.position;
        const seen = new Map();
        for (let i = 0; i < pos.count; i++) {
            const v = new THREE.Vector3().fromBufferAttribute(pos, i);
            seen.set(v.toArray().map(n => n.toFixed(2)).join(), v);
        }
        return [...seen.values()];
    })();
    const INV_I = 1 / (0.4 * D20 * D20); // (a solid ball's inertia, near enough; mass 1)
    const r = new THREE.Vector3();
    const rel = new THREE.Vector3();
    const rxn = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const spin = new THREE.Quaternion();
    const planes = [];
    const plane = (nx, ny, nz, d, restitution) => planes.push({ n: new THREE.Vector3(nx, ny, nz), d, restitution });
    // The planes a corner may not pass at this moment (n · x >= d), for the die's centre p.
    function boxPlanes(p) {
        planes.length = 0;
        plane(0, 1, 0, 0, 0.32);                                    // the desk
        plane(0, 0, -1, -bounds.front, 0.4);                        // toward the camera
        plane(1, 0, 0, bounds.left(p.z), 0.4);                      // the window's sides
        plane(-1, 0, 0, -bounds.right(p.z), 0.4);
        const inFront = p.x > bounds.bookLeft && p.x < bounds.bookRight;
        if (inFront || p.z > bounds.wall) plane(0, 0, 1, inFront ? bounds.wall : bounds.back, 0.45); // the book's front (or the desk's back beside it)
        if (!inFront && p.z < bounds.wall) {                        // the book's ends
            if (p.x <= bounds.bookLeft) plane(-1, 0, 0, -bounds.bookLeft, 0.45);
            else plane(1, 0, 0, bounds.bookRight, 0.45);
        }
    }
    function collide() {
        const p = d20.position;
        boxPlanes(p);
        planes.forEach(({ n, d, restitution }) => {
            let deepest = 0;
            corners20.forEach(corner => {
                r.copy(corner).applyQuaternion(d20.quaternion);
                const depth = d - n.dot(rel.copy(p).add(r));
                if (depth <= 0) return;
                deepest = Math.max(deepest, depth);
                // The corner's velocity: the die's, plus its spin's.
                rel.crossVectors(die.w, r).add(die.v);
                const vn = rel.dot(n);
                if (vn >= 0) return;
                // (Slow knocks don't bounce: that's how it comes to rest.)
                const e = vn < -60 ? restitution : 0;
                rxn.crossVectors(r, n);
                const j = -(1 + e) * vn / (1 + INV_I * rxn.lengthSq());
                die.v.addScaledVector(n, j);
                die.w.addScaledVector(rxn, INV_I * j);
                // Friction against the corner's sliding.
                rel.crossVectors(die.w, r).add(die.v);
                tangent.copy(rel).addScaledVector(n, -rel.dot(n));
                const slide = tangent.length();
                if (slide < 1e-4) return;
                tangent.divideScalar(slide);
                rxn.crossVectors(r, tangent);
                const jt = Math.min(slide / (1 + INV_I * rxn.lengthSq()), 0.45 * j);
                die.v.addScaledVector(tangent, -jt);
                die.w.addScaledVector(rxn, -INV_I * jt);
            });
            if (deepest > 0) p.addScaledVector(n, deepest);
        });
    }
    function stepDie(dt) {
        if (!die) return;
        const p = d20.position;
        const STEPS = 10;
        const h = dt / STEPS;
        for (let k = 0; k < STEPS; k++) {
            die.v.y -= GRAVITY * h;
            p.addScaledVector(die.v, h);
            const speed = die.w.length();
            if (speed > 1e-6) {
                spin.setFromAxisAngle(rel.copy(die.w).divideScalar(speed), speed * h);
                d20.quaternion.premultiply(spin).normalize();
            }
            collide();
            collide();
            // (A little air and rolling drag.)
            die.w.multiplyScalar(1 - 0.25 * h);
            if (p.y < D20 * 1.02) { die.v.multiplyScalar(1 - 0.6 * h); die.w.multiplyScalar(1 - 0.9 * h); }
        }
        // At rest: low on the desk and barely moving for a moment. The face on top is the roll.
        const resting = p.y < D20 && die.v.length() < 8 && die.w.length() < 0.25;
        die.still = resting ? die.still + dt : 0;
        if (die.still > 0.35 || lastT - die.start > 14) {
            let best = 0;
            let bestDot = -2;
            d20.geometry.userData.normals.forEach((n, i) => {
                const dot = rel.copy(n).applyQuaternion(d20.quaternion).dot(up);
                if (dot > bestDot) { bestDot = dot; best = i; }
            });
            const summoned = die.summoned;
            die = null;
            if (!summoned) api.onRolled?.(d20, best + 1);
        }
    }
    // The die is over the pages on screen (higher than their bottom edge seen from the camera).
    function dieOverPages() {
        if (!die) return false;
        const p = d20.position;
        const zw = d20Holder.position.z + p.z;
        const pageBottom = bounds.deskY + bounds.pageGap;
        return p.y + D20 + 4 > pageBottom * (bounds.distance - zw) / bounds.distance - bounds.deskY;
    }
    function throwDie() {
        if (die) return false;
        const p = d20.position;
        // Up in an arc at the book (somewhere along it), spinning hard.
        const aimX = (bounds.bookLeft + bounds.bookRight) / 2 + (Math.random() - 0.5) * (bounds.bookRight - bounds.bookLeft) * 0.6;
        die = {
            start: lastT,
            still: 0,
            v: new THREE.Vector3((aimX - p.x) * 1.2, 900 + Math.random() * 450, -(p.z - bounds.wall) * 1.6 - 320),
            w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(12 + Math.random() * 12)
        };
        return true;
    }

    function summonDie() {
        if (die) return;
        const p = d20.position;
        const aimX = (bounds.bookLeft + bounds.bookRight) / 2;
        die = {
            start: lastT,
            still: 0,
            summoned: true,
            v: new THREE.Vector3((aimX - p.x) * 0.75, 370, (bounds.wall + D20 + 15 - p.z) * 1.8),
            w: new THREE.Vector3(-4, 1, 2)
        };
    }

    // The hourglass: its sand runs down as the book is read, a little with every page; turned
    // over, the sand that was below is now above, and runs down again to the reading level.
    function stepHourglass(t, dt, reading) {
        const previous = sand;
        const flipping = !!turn;
        let slide = 0;
        if (turn) {
            const u = Math.min(1, (t - turn.start) / 0.9);
            const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
            hourglassPivot.rotation.z = e * Math.PI;
            hourglassPivot.position.y = 70 + Math.sin(u * Math.PI) * 25;
            // Past halfway, the sand in each bulb slides to its new low end.
            const k = THREE.MathUtils.clamp((u - 0.45) / 0.55, 0, 1);
            slide = k * k * (3 - 2 * k);
            sand ??= reading;
            if (u >= 1) {
                turn = null;
                sand = 1 - sand;
                flipOffset = sand - reading;
                hourglassPivot.rotation.z = 0;
                hourglassPivot.position.y = 70;
                slide = 0;
            }
        } else {
            const rate = flipOffset < 0 ? 0.08 : 0.5;
            flipOffset -= Math.sign(flipOffset) * Math.min(Math.abs(flipOffset), dt * rate);
            sand = THREE.MathUtils.clamp(reading + flipOffset, 0, 1);
        }
        stream.visible = !flipping && previous !== null && sand - previous > 0.00001 && sand < 0.995;
        if (!flipping && sand === previous) return;
        const bottom = Math.sqrt(sand);
        const top = Math.sqrt(1 - sand);
        const hb = Math.max(0.5, 44 * bottom);
        const ht = Math.max(0.5, 44 * top);
        const rb = 0.08 + 0.92 * bottom;
        const rt = 0.08 + 0.92 * top;
        sandBelow.scale.set(rb, hb, rb);
        sandBelow.position.y = (10 + hb / 2) + ((70 - hb / 2) - (10 + hb / 2)) * slide;
        sandAbove.scale.set(rt, ht, rt);
        sandAbove.position.y = (70 + ht / 2) + ((130 - ht / 2) - (70 + ht / 2)) * slide;
        stream.scale.y = Math.max(0.5, 60 - hb);
        stream.position.y = (70 + 10 + hb) / 2;
    }

    // Wingardium Leviosa: the quill rises out of the inkwell, floats, turning slowly, and
    // drifts back down into it.
    function stepQuill(t) {
        if (!levitate) {
            if (twitchAt < 0) return;
            const p = Math.min(1, (t - twitchAt) / 0.44);
            quill.rotation.z = quillRest.rotation.z + Math.sin(p * 4 * Math.PI) * (1 - p) * 0.12;
            if (p === 1) twitchAt = -1;
            return;
        }
        const u = (t - levitate.start) / 4.2;
        if (u >= 1) {
            levitate = null;
            quill.position.copy(quillRest.position);
            quill.rotation.copy(quillRest.rotation);
            return;
        }
        const rise = u < 0.25 ? Math.sin((u / 0.25) * Math.PI / 2) : u > 0.75 ? Math.cos(((u - 0.75) / 0.25) * Math.PI / 2) : 1;
        const bob = Math.sin(t * 2.6) * 6 * rise;
        quill.position.set(quillRest.position.x + Math.sin(t * 1.3) * 10 * rise, quillRest.position.y + 130 * rise + bob, quillRest.position.z + Math.cos(t * 1.1) * 6 * rise);
        quill.rotation.set(quillRest.rotation.x + Math.sin(t * 1.7) * 0.12 * rise, quillRest.rotation.y + 1.4 * rise * u, quillRest.rotation.z + Math.sin(t * 2.1) * 0.15 * rise);
    }

    // The note on the stack: every half minute or so a draft lifts its free end (the right),
    // flutters it and lets it fall back flat.
    let stir = { start: -1, next: 12 + Math.random() * 20 };
    function stepNote(t) {
        if (t < stir.next && stir.start < 0) return;
        if (stir.start < 0) stir.start = t;
        const p = (t - stir.start) / 3;
        const pos = noteGeometry.attributes.position;
        let lift = 0;
        if (p >= 1) {
            stir = { start: -1, next: t + 18 + Math.random() * 30 };
        } else {
            const env = p < 0.2 ? Math.sin((p / 0.2) * Math.PI / 2) : Math.pow(1 - (p - 0.2) / 0.8, 1.6);
            lift = 24 * env * (0.8 + 0.2 * Math.sin(t * 15)) + 4 * Math.sin(t * 9) * env;
        }
        for (let i = 0; i < pos.count; i++) {
            const x = noteBase[i * 3];
            const z = noteBase[i * 3 + 2];
            const u = (x + 85) / 170;   // 0 at the edge that stays down, 1 at the free one
            const v = (z + 59) / 118;   // the front corner lifts most
            const up = lift * u * u * (0.65 + 0.35 * v);
            pos.setXYZ(i, x - up * 0.35 * u, up, z);
        }
        pos.needsUpdate = true;
        noteGeometry.computeVertexNormals();
    }

    // ---------- clicks (easter eggs): which thing is under the pointer ----------

    const targets = [
        { object: d20Holder, act: castD20 },
        { object: quill, act: castQuill },
        { object: candle, act: toggleCandle },
        { object: hourglass, act: turnHourglass },
        { object: scroll, act: () => api.onScroll?.(scroll) },
        ...tomes.map(object => ({
            object,
            act: () => { pulledTome = pulledTome === object ? null : object; }
        }))
    ];
    // The d20 and the quill answer a spell: the wand appears over them first (onCast, in the
    // scene), then they move.
    async function castD20() {
        if (die) return;
        await api.onCast?.(d20, 'Depulso');
        throwDie();
    }
    async function castQuill() {
        if (levitate) return;
        await api.onCast?.(quill, 'Wingardium Leviosa');
        twitchAt = -1;
        levitate = { start: lastT };
    }
    function toggleCandle() {
        litTarget = litTarget ? 0 : 1;
        if (!litTarget) smokeStart = lastT;
        return litTarget;
    }
    function turnHourglass() {
        if (turn) return;
        turn = { start: lastT };
    }
    const raycaster = new THREE.Raycaster();
    // ndc: the pointer in normalised device coordinates. Returns the thing hit, or null.
    function pick(ndc, camera) {
        raycaster.setFromCamera(ndc, camera);
        let nearest = Infinity;
        let picked = null;
        for (const target of targets) {
            const hit = raycaster.intersectObject(target.object, true).find(({ object }) => object.visible);
            if (!hit || hit.distance >= nearest) continue;
            nearest = hit.distance;
            picked = target;
        }
        return picked;
    }

    const api = {
        group, light, layout, update, pick, dieOverPages, castD20, castQuill, toggleCandle, turnHourglass,
        twitchQuill() { if (!levitate) twitchAt = lastT; },
        typedSpell(spell) {
            if (spell === 'accio') summonDie();
            else {
                litTarget = 1;
                flameTarget = spell === 'lumos' ? 1.6 : 0.52;
                smokeStart = -10;
            }
        },
        onCast: null, onRolled: null, onScroll: null
    };
    return api;
}

// ---------- shapes ----------

const profile = points => points.map(([x, y]) => new THREE.Vector2(x, y));
// A smooth outline through the points (for glass: no facets catching the light).
const smooth = (points, n = 48) => new THREE.SplineCurve(profile(points)).getPoints(n);

// A plane bent along its length (a quill's gentle curve).
function bentPlane(w, h, sx, sy) {
    const geometry = new THREE.PlaneGeometry(w, h, sx, sy);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) / h + 0.5;
        const x = pos.getX(i) / w;
        pos.setZ(i, Math.sin(y * Math.PI) * 18 + x * x * 10);
    }
    geometry.computeVertexNormals();
    return geometry;
}

// An icosahedron whose 20 faces each show a number (non-indexed, each face mapped to its own
// cell of a 5 × 4 atlas). userData.normals: each face's outward normal, by number - 1.
function numberedIcosahedron(r) {
    const geometry = new THREE.IcosahedronGeometry(r, 0); // (already one vertex per face corner)
    const pos = geometry.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    const normals = [];
    // Opposite faces add to 21, as on a real d20: number faces in pairs.
    const centers = [];
    for (let f = 0; f < pos.count / 3; f++) {
        const c = new THREE.Vector3();
        for (let k = 0; k < 3; k++) c.add(new THREE.Vector3().fromBufferAttribute(pos, f * 3 + k));
        centers.push(c.divideScalar(3));
    }
    const value = new Array(20).fill(0);
    let next = 1;
    for (let f = 0; f < 20; f++) {
        if (value[f]) continue;
        let opposite = 0;
        let best = Infinity;
        for (let g = 0; g < 20; g++) {
            const dot = centers[f].clone().normalize().dot(centers[g].clone().normalize());
            if (dot < best) { best = dot; opposite = g; }
        }
        value[f] = next;
        value[opposite] = 21 - next;
        next++;
    }
    for (let f = 0; f < 20; f++) {
        const n = value[f] - 1;
        const cx = (n % 5) / 5;
        const cy = Math.floor(n / 5) / 4;
        // The face's corners map to a triangle inside its cell, upright.
        const corners = [[0.5, 0.92], [0.94, 0.12], [0.06, 0.12]]; // (this winding reads the right way round)
        for (let k = 0; k < 3; k++) {
            uv[(f * 3 + k) * 2] = cx + corners[k][0] / 5;
            uv[(f * 3 + k) * 2 + 1] = 1 - (cy + (1 - corners[k][1]) / 4);
        }
        normals[n] = centers[f].clone().normalize();
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.computeVertexNormals();
    geometry.userData.normals = normals;
    return geometry;
}

// The rotation that turns face `value` of a numbered icosahedron straight up.
function faceUp(geometry, value) {
    return new THREE.Quaternion().setFromUnitVectors(geometry.userData.normals[value - 1], new THREE.Vector3(0, 1, 0));
}

// An old book lying flat: leather boards a little larger than the page block, a rounded spine
// with raised bands, cream pages with darker edges.
// A note in faded ink: a few lines of handwriting.
function noteTexture(canvasTexture) {
    return canvasTexture(256, 178, (g, w, h) => {
        const paper = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.7);
        paper.addColorStop(0, '#efe2bf');
        paper.addColorStop(1, '#cdb684');
        g.fillStyle = paper;
        g.fillRect(0, 0, w, h);
        const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(31);
        g.strokeStyle = 'rgba(70,45,25,0.6)';
        g.lineWidth = 1.3;
        for (let line = 0; line < 7; line++) {
            const y = 28 + line * 20;
            let x = 22;
            const end = w - 26 - (line === 6 ? 90 : rnd() * 30);
            g.beginPath();
            g.moveTo(x, y);
            while (x < end) {
                x += 3 + rnd() * 4;
                g.lineTo(x, y - rnd() * 6 + (rnd() < 0.15 ? 4 : 0));
                if (rnd() < 0.08) { x += 6; g.moveTo(x, y); }
            }
            g.stroke();
        }
    });
}

function oldBook(assets, w, h, d, color, i, titleLines) {
    const book = new THREE.Group();
    const leather = assets.pbr('leather_white', [0.8, 0.8], { color, normalScale: 2, roughness: 0.7 });
    const pages = new THREE.MeshStandardMaterial({ map: pageBlockTexture(assets.canvasTexture, i), roughness: 0.95 });
    const board = 6;
    const block = new THREE.Mesh(new THREE.BoxGeometry(w - 14, h - 2 * board, d - 8), pages);
    block.position.set(4, h / 2, 0);
    // A board: a slab with rounded, worn edges that catch the light.
    const r = 2.2;
    const outline = new THREE.Shape();
    outline.moveTo(-w / 2 + r, -d / 2);
    outline.lineTo(w / 2 - r, -d / 2);
    outline.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
    outline.lineTo(w / 2, d / 2 - r);
    outline.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
    outline.lineTo(-w / 2 + r, d / 2);
    outline.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
    outline.lineTo(-w / 2, -d / 2 + r);
    outline.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
    const boardGeometry = new THREE.ExtrudeGeometry(outline, { depth: board - 2, bevelEnabled: true, bevelThickness: 1, bevelSize: 1.4, bevelSegments: 3, curveSegments: 4 });
    boardGeometry.rotateX(-Math.PI / 2);
    boardGeometry.translate(0, 1, 0);
    const lower = new THREE.Mesh(boardGeometry, leather);
    lower.position.y = 0;
    const upper = lower.clone();
    upper.position.y = h - board;
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(h / 2, h / 2, d, 20, 1, false, Math.PI, Math.PI), leather);
    spine.rotation.x = Math.PI / 2;
    spine.scale.set(0.35, 1, 1);
    spine.position.set(-w / 2, h / 2, 0);
    book.add(block, lower, upper, spine);
    const letters = assets.canvasTexture(320, 112, (g, tw, th) => {
        g.font = 'bold 34px Georgia';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#efd296';
        titleLines.forEach((line, n) => g.fillText(line, tw / 2, th / 2 + (n - 0.5) * 38, tw - 14));
    });
    // Set the label near the visible end of the spine, clear of the chamberstick.
    const lettering = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.27, h * 0.72),
        new THREE.MeshStandardMaterial({ map: letters, transparent: true, alphaTest: 0.15, depthWrite: false, emissive: 0xa57934, emissiveMap: letters, emissiveIntensity: 0.35 }));
    lettering.rotation.y = -Math.PI / 2;
    lettering.position.set(-w / 2 - h * 0.175 - 0.5, h / 2, d * 0.365);
    lettering.visible = false;
    book.add(lettering);
    book.userData.title = lettering;
    const gold = assets.materials.brass;
    [-0.3, 0.19].forEach(k => {
        const band = new THREE.Mesh(new THREE.TorusGeometry(h / 2, 1.6, 6, 16, Math.PI), gold);
        band.scale.set(0.37, 1, 1);
        band.rotation.set(0, 0, Math.PI / 2);
        band.position.set(-w / 2, h / 2, k * d);
        book.add(band);
    });
    return book;
}

// ---------- textures (drawn once, on canvases) ----------

function blotterTexture(canvasTexture) {
    return canvasTexture(1024, 256, (g, w, h) => {
        const base = g.createLinearGradient(0, 0, 0, h);
        base.addColorStop(0, '#26382a');
        base.addColorStop(1, '#1c2b20');
        g.fillStyle = base;
        g.fillRect(0, 0, w, h);
        // Worn lighter where hands rest.
        [[0.3, 0.6], [0.7, 0.55]].forEach(([x, y]) => {
            const r = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, w * 0.18);
            r.addColorStop(0, 'rgba(120,140,110,0.18)');
            r.addColorStop(1, 'rgba(120,140,110,0)');
            g.fillStyle = r;
            g.fillRect(0, 0, w, h);
        });
        // Ink blotted over the years: faint blots and the mirrored ghost of writing.
        g.fillStyle = 'rgba(8,10,20,0.22)';
        for (let i = 0; i < 9; i++) {
            g.beginPath();
            g.ellipse(Math.random() * w, Math.random() * h, 3 + Math.random() * 10, 2 + Math.random() * 6, Math.random() * 3, 0, Math.PI * 2);
            g.fill();
        }
        g.save();
        g.scale(-1, 1);
        g.strokeStyle = 'rgba(10,12,22,0.13)';
        g.lineWidth = 1.2;
        for (let line = 0; line < 7; line++) {
            g.beginPath();
            let x = -w * 0.15 - Math.random() * w * 0.2;
            const y = h * 0.25 + line * 14 + Math.random() * 4;
            g.moveTo(x, y);
            const end = -w * (0.45 + Math.random() * 0.15);
            while (x > end) { x -= 4 + Math.random() * 6; g.lineTo(x, y + (Math.random() - 0.5) * 6); }
            g.stroke();
        }
        g.restore();
        // A darker band and stitching round the edge.
        g.strokeStyle = 'rgba(0,0,0,0.35)';
        g.lineWidth = 10;
        g.strokeRect(5, 5, w - 10, h - 10);
        g.setLineDash([6, 5]);
        g.strokeStyle = 'rgba(205,190,140,0.5)';
        g.lineWidth = 1.6;
        g.strokeRect(16, 16, w - 32, h - 32);
    });
}

function spillTexture(canvasTexture) {
    return canvasTexture(512, 224, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        // An old ink ring and a splash, near the inkwell side, and drops of candle wax.
        g.strokeStyle = 'rgba(10,8,14,0.35)';
        g.lineWidth = 3;
        g.beginPath();
        g.ellipse(w * 0.86, h * 0.35, 22, 18, 0, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = 'rgba(10,8,14,0.3)';
        for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w * 0.82 + Math.random() * 40, h * 0.5 + Math.random() * 30, 1 + Math.random() * 3, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = 'rgba(240,226,190,0.85)';
        for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(w * 0.05 + Math.random() * 60, h * 0.4 + Math.random() * 60, 2 + Math.random() * 4, 1.5 + Math.random() * 3, 0, 0, Math.PI * 2); g.fill(); }
    });
}

function quillTexture(canvasTexture) {
    return canvasTexture(64, 512, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        // Vane: fine barbs either side of the shaft, darker toward the tip, a little ragged.
        for (let y = 24; y < h * 0.82; y += 2) {
            const t = y / (h * 0.82);
            const len = Math.sin(Math.min(1, t * 1.15) * Math.PI) * w * 0.46 * (0.85 + Math.random() * 0.15);
            const shade = Math.round(230 - t * 70 - Math.random() * 20);
            g.strokeStyle = `rgba(${shade},${shade - 8},${shade - 20},0.95)`;
            g.lineWidth = 1.4;
            if (Math.random() > 0.04) { g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 - len * 0.6, y - 10, w / 2 - len, y - 18); g.stroke(); }
            if (Math.random() > 0.04) { g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + len * 0.5, y - 9, w / 2 + len * 0.8, y - 16); g.stroke(); }
        }
        // The shaft: pale, darker at the nib, which is stained with ink.
        const shaft = g.createLinearGradient(0, 0, 0, h);
        shaft.addColorStop(0, '#f2ead8');
        shaft.addColorStop(0.85, '#d8c8a2');
        shaft.addColorStop(0.95, '#3a2c20');
        shaft.addColorStop(1, '#0c0a10');
        g.strokeStyle = shaft;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(w / 2, 8);
        g.lineTo(w / 2, h - 2);
        g.stroke();
    });
}

function d20Texture(canvasTexture) {
    return canvasTexture(1000, 800, (g, w, h) => {
        const cw = w / 5;
        const ch = h / 4;
        for (let n = 0; n < 20; n++) {
            const x = (n % 5) * cw;
            const y = Math.floor(n / 5) * ch;
            const grad = g.createLinearGradient(x, y, x + cw, y + ch);
            grad.addColorStop(0, '#9c1a2a');
            grad.addColorStop(1, '#5a0c16');
            g.fillStyle = grad;
            g.fillRect(x, y, cw, ch);
            g.fillStyle = '#e8c56a';
            g.shadowColor = 'rgba(0,0,0,0.5)';
            g.shadowBlur = 3;
            g.font = `700 ${n >= 9 ? 50 : 58}px Cinzel, serif`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            const label = String(n + 1) + (n === 5 || n === 8 ? '.' : ''); // (6. and 9. as on real dice)
            g.fillText(label, x + cw / 2, y + ch * 0.6);
            g.shadowBlur = 0;
        }
    });
}

function parchmentTexture(canvasTexture) {
    return canvasTexture(512, 128, (g, w, h) => {
        g.fillStyle = '#cdb584';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 600; i++) {
            g.fillStyle = `rgba(${120 + Math.random() * 60},${90 + Math.random() * 40},50,${Math.random() * 0.08})`;
            g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 18, 1 + Math.random() * 3);
        }
        const edges = g.createLinearGradient(0, 0, w, 0);
        edges.addColorStop(0, 'rgba(110,70,30,0.45)');
        edges.addColorStop(0.08, 'rgba(110,70,30,0)');
        edges.addColorStop(0.92, 'rgba(110,70,30,0)');
        edges.addColorStop(1, 'rgba(110,70,30,0.45)');
        g.fillStyle = edges;
        g.fillRect(0, 0, w, h);
        // The last line of writing peeking out at the roll's edge.
        g.strokeStyle = 'rgba(60,40,30,0.35)';
        g.lineWidth = 1;
        for (let x = w * 0.15; x < w * 0.85; x += 8 + Math.random() * 10) { g.beginPath(); g.moveTo(x, h * 0.92); g.lineTo(x + 4 + Math.random() * 6, h * 0.92 + (Math.random() - 0.5) * 3); g.stroke(); }
    });
}

function scrollEndTexture(canvasTexture) {
    return canvasTexture(128, 128, (g, w) => {
        g.fillStyle = '#d8c290';
        g.fillRect(0, 0, w, w);
        // The rolled layers: a spiral of thin darker lines.
        g.strokeStyle = 'rgba(110,80,40,0.65)';
        g.lineWidth = 1.4;
        g.beginPath();
        for (let a = 0; a < Math.PI * 14; a += 0.1) {
            const r = 4 + a * 1.32;
            const x = w / 2 + Math.cos(a) * r;
            const y = w / 2 + Math.sin(a) * r;
            if (a === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
        g.fillStyle = '#3a2a1a';
        g.beginPath();
        g.arc(w / 2, w / 2, 4, 0, Math.PI * 2);
        g.fill();
    });
}

function sealTexture(canvasTexture) {
    return canvasTexture(128, 128, (g, w) => {
        const r = g.createRadialGradient(w * 0.42, w * 0.38, 4, w / 2, w / 2, w / 2);
        r.addColorStop(0, '#b63a3a');
        r.addColorStop(0.6, '#821c1c');
        r.addColorStop(1, '#4e0e0e');
        g.fillStyle = r;
        g.fillRect(0, 0, w, w);
        // The stamped ring and a star, pressed in darker.
        g.strokeStyle = 'rgba(40,5,5,0.7)';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(w / 2, w / 2, w * 0.3, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = 'rgba(40,5,5,0.65)';
        g.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 5;
            const rr = i % 2 ? w * 0.08 : w * 0.2;
            g.lineTo(w / 2 + Math.cos(a) * rr, w / 2 + Math.sin(a) * rr);
        }
        g.fill();
    });
}

function pageBlockTexture(canvasTexture, i) {
    return canvasTexture(256, 64, (g, w, h) => {
        g.fillStyle = ['#9c8862', '#93805a', '#a38e66'][i % 3];
        g.fillRect(0, 0, w, h);
        // One line per leaf, uneven, darker toward the edges where dirt gathers.
        for (let y = 0; y < h; y += 1.5) {
            g.fillStyle = `rgba(60,40,18,${0.18 + Math.random() * 0.22})`;
            g.fillRect(0, y, w, 0.8);
            g.fillStyle = `rgba(255,240,210,${Math.random() * 0.12})`;
            g.fillRect(0, y + 0.8, w, 0.6);
        }
        const dirt = g.createLinearGradient(0, 0, w, 0);
        dirt.addColorStop(0, 'rgba(90,60,25,0.35)');
        dirt.addColorStop(0.15, 'rgba(90,60,25,0)');
        dirt.addColorStop(0.85, 'rgba(90,60,25,0)');
        dirt.addColorStop(1, 'rgba(90,60,25,0.35)');
        g.fillStyle = dirt;
        g.fillRect(0, 0, w, h);
    });
}
