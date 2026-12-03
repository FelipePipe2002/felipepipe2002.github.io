// The reading desk in front of the book: dark wood, a leather blotter, a candle in a brass
// holder (the scene's main light, flickering), an inkwell with a quill, a d20, a stack of old
// books and a sealed scroll. Positions follow the book's size (layout).

import * as THREE from 'three';

const CANDLE = 850; // the candle light's strength (decay 1: it fades with distance)

export function createDesk(assets) {
    const { materials, textures } = assets;
    const group = new THREE.Group();

    const top = new THREE.Mesh(new THREE.PlaneGeometry(7000, 2600), materials.wood);
    top.rotation.x = -Math.PI / 2;
    group.add(top);
    const blotter = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), materials.blotter);
    blotter.rotation.x = -Math.PI / 2;
    blotter.position.y = 0.6;
    group.add(blotter);

    // The candle and its light.
    const candle = new THREE.Group();
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(48, 54, 7, 32), materials.brass);
    dish.position.y = 3.5;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(9, 14, 34, 16), materials.brass);
    stem.position.y = 24;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(22, 14, 14, 24), materials.brass);
    cup.position.y = 46;
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(15, 16, 120, 24), new THREE.MeshStandardMaterial({ color: 0xeee3c8, roughness: 0.6, emissive: 0x3a2408, emissiveIntensity: 0.6 }));
    wax.position.y = 113;
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.flame, color: 0xffd9a0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    flame.scale.set(20, 42, 1);
    flame.position.y = 190;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.glow, color: 0xffa64d, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45, fog: false }));
    halo.scale.set(260, 260, 1);
    halo.position.y = 186;
    candle.add(dish, stem, cup, wax, flame, halo);
    group.add(candle);
    const light = new THREE.PointLight(0xffa04a, CANDLE, 0, 1);

    // Inkwell and quill.
    const ink = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(30, 38, 46, 24), new THREE.MeshStandardMaterial({ color: 0x12182a, roughness: 0.12, metalness: 0.3 }));
    glass.position.y = 23;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(15, 18, 14, 20), materials.brass);
    neck.position.y = 52;
    const quill = new THREE.Mesh(new THREE.PlaneGeometry(40, 300), new THREE.MeshStandardMaterial({ map: textures.feather, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9 }));
    quill.position.set(26, 170, -6);
    quill.rotation.set(-0.15, 0.4, -0.32);
    ink.add(glass, neck, quill);
    group.add(ink);

    const d20 = new THREE.Mesh(new THREE.IcosahedronGeometry(30, 0), new THREE.MeshStandardMaterial({ color: 0x8a1325, roughness: 0.28, metalness: 0.05, flatShading: true }));
    d20.rotation.set(0.4, 0.7, 0.2);
    group.add(d20);

    const stack = new THREE.Group();
    let y = 0;
    [[330, 58, 230, 0x6b2420, 0], [300, 52, 210, 0x284a33, 0.12], [340, 62, 240, 0x5c3c22, -0.08]].forEach(([w, h, d, color, rot]) => {
        const leather = assets.pbr('leather_white', [1, 1], { color, normalScale: 1.4 });
        const book = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [leather, leather, leather, leather, materials.edge, leather]);
        book.position.y = y + h / 2;
        book.rotation.y = rot;
        y += h;
        stack.add(book);
    });
    group.add(stack);

    const scroll = new THREE.Group();
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 250, 24), new THREE.MeshStandardMaterial({ color: 0xe8d6a8, roughness: 0.9 }));
    roll.rotation.z = Math.PI / 2;
    roll.position.y = 17;
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 5, 24), new THREE.MeshStandardMaterial({ color: 0x7a1515, roughness: 0.45 }));
    seal.rotation.x = Math.PI / 2;
    seal.position.set(30, 17, 18);
    scroll.add(roll, seal);
    scroll.rotation.y = 0.35;
    group.add(scroll);

    // half: half the book's width on screen; y: the desk's height (just under the book).
    function layout({ half, y: deskY }) {
        group.position.y = deskY;
        blotter.scale.set(2 * half + 260, 420, 1);
        blotter.position.set(0, 0.6, 140);
        candle.position.set(-half - 150, 0, 150);
        ink.position.set(half + 150, 0, 60);
        d20.position.set(half + 110, 24, 210);
        stack.position.set(-half - 250, 0, -260);
        scroll.position.set(-half + 60, 0, 300);
    }

    // The flame sways and the light breathes with it.
    const flameWorld = new THREE.Vector3();
    function update(t) {
        const flicker = 0.82 + 0.1 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 13.1 + 1.3) + 0.04 * Math.sin(t * 23.7);
        light.intensity = CANDLE * flicker;
        flame.getWorldPosition(flameWorld);
        light.position.set(flameWorld.x + Math.sin(t * 5) * 2, flameWorld.y, flameWorld.z + 30);
        flame.scale.set(20 + Math.sin(t * 9) * 1.5, 42 * flicker * 1.1, 1);
        halo.material.opacity = 0.35 + 0.15 * flicker;
    }

    return { group, light, layout, update };
}
