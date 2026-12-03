// Hand-drawn SVG art for the book. All original line art.
// Shared gradients, filters and clip paths live in one hidden <svg> so every copy can use them.
// Strokes use pathLength="1" so CSS can make them draw themselves (stroke-dashoffset 1 → 0).
(function () {
    'use strict';

    const DEFS = `
        <svg class="art-defs" aria-hidden="true" focusable="false" width="0" height="0" style="position:absolute">
            <defs>
                <linearGradient id="grim-gold" x1="0" y1="0" x2="0.35" y2="1">
                    <stop offset="0" stop-color="#f4dc98"/>
                    <stop offset="0.45" stop-color="#d4ad55"/>
                    <stop offset="0.7" stop-color="#a98232"/>
                    <stop offset="1" stop-color="#7a5c22"/>
                </linearGradient>
                <linearGradient id="grim-field" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="#2c4176"/>
                    <stop offset="1" stop-color="#16244a"/>
                </linearGradient>
                <linearGradient id="grim-ribbon" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="#2f467c"/>
                    <stop offset="1" stop-color="#1a2a55"/>
                </linearGradient>
                <radialGradient id="grim-wax" cx="0.38" cy="0.32" r="0.75">
                    <stop offset="0" stop-color="#c24343"/>
                    <stop offset="0.55" stop-color="#8e2424"/>
                    <stop offset="1" stop-color="#561212"/>
                </radialGradient>
                <radialGradient id="grim-flame" cx="0.5" cy="0.7" r="0.6">
                    <stop offset="0" stop-color="#fffbe6"/>
                    <stop offset="0.35" stop-color="#ffd36b"/>
                    <stop offset="0.75" stop-color="#ff8a2a"/>
                    <stop offset="1" stop-color="#ff5a1a" stop-opacity="0"/>
                </radialGradient>
                <linearGradient id="grim-wax-candle" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stop-color="#d9c9a3"/>
                    <stop offset="0.5" stop-color="#f6ecd2"/>
                    <stop offset="1" stop-color="#c7b58c"/>
                </linearGradient>
                <linearGradient id="grim-wood" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="#6b4526"/>
                    <stop offset="0.5" stop-color="#3f2713"/>
                    <stop offset="1" stop-color="#24150a"/>
                </linearGradient>
                <!-- Rubs away small specks of gold so the tooling looks old. -->
                <filter id="grim-worn" x="-5%" y="-5%" width="110%" height="110%">
                    <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" result="noise"/>
                    <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -8 6.6" result="wear"/>
                    <feComposite in="SourceGraphic" in2="wear" operator="in"/>
                </filter>
                <!-- The two halves of a broken wax seal (split along its crack). -->
                <clipPath id="grim-seal-left"><path d="M0 0 H22 L20 14 L25 20 L19 28 L23 44 H0 Z"/></clipPath>
                <clipPath id="grim-seal-right"><path d="M22 0 H44 V44 H23 L19 28 L25 20 L20 14 Z"/></clipPath>
                <path id="grim-banner-curve" d="M46 247 Q120 266 194 247"/>
                <!-- The crest's colours: a pale sky field, steel, blue mantling, a gold ribbon. -->
                <linearGradient id="grim-sky" x1="0" y1="0" x2="0.3" y2="1">
                    <stop offset="0" stop-color="#d9e7f4"/>
                    <stop offset="0.55" stop-color="#a9c3e2"/>
                    <stop offset="1" stop-color="#7f9fc8"/>
                </linearGradient>
                <linearGradient id="grim-steel" x1="0" y1="0" x2="1" y2="0.4">
                    <stop offset="0" stop-color="#6e7783"/>
                    <stop offset="0.35" stop-color="#eef1f4"/>
                    <stop offset="0.6" stop-color="#a9b1bb"/>
                    <stop offset="1" stop-color="#4c535c"/>
                </linearGradient>
                <linearGradient id="grim-mantle" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="#2f5ba8"/>
                    <stop offset="0.6" stop-color="#1c3a7a"/>
                    <stop offset="1" stop-color="#0f2252"/>
                </linearGradient>
                <linearGradient id="grim-banner" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="#f3d27a"/>
                    <stop offset="0.5" stop-color="#d7a83f"/>
                    <stop offset="1" stop-color="#9a7121"/>
                </linearGradient>
                <clipPath id="grim-shield-clip"><path d="M66 78 H174 V138 C174 178 150 204 120 218 C90 204 66 178 66 138 Z"/></clipPath>
                <linearGradient id="grim-raven" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stop-color="#2a3142"/>
                    <stop offset="1" stop-color="#0b0d14"/>
                </linearGradient>
            </defs>
        </svg>`;

    const svg = (viewBox, className, body) =>
        `<svg class="${className}" viewBox="${viewBox}" aria-hidden="true" focusable="false">${body}</svg>`;

    // Stroked line-art group whose paths can draw themselves.
    const ink = (paths, width = 1.6) =>
        `<g class="draw" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${
            paths.map(d => `<path d="${d}" pathLength="1"/>`).join('')}</g>`;

    function star(cx, cy, outer, inner = outer * 0.42, points = 5) {
        let d = '';
        for (let i = 0; i < points * 2; i++) {
            const radius = i % 2 ? inner : outer;
            const angle = (Math.PI / points) * i - Math.PI / 2;
            d += `${i ? 'L' : 'M'}${(cx + radius * Math.cos(angle)).toFixed(2)} ${(cy + radius * Math.sin(angle)).toFixed(2)}`;
        }
        return `${d}Z`;
    }

    // ---------- Crest (our own): a raven perched on a branch with its wings raised, on a pale
    // sky shield edged in silver; a steel helm with a twisted blue and silver wreath and a plume
    // above it, blue mantling curling down both sides, and a gold ribbon with the motto. ----------

    const SHIELD = 'M66 78 H174 V138 C174 178 150 204 120 218 C90 204 66 178 66 138 Z'; // (also #grim-shield-clip in DEFS)

    // A mantling leaf: a band along a curve that ends in a curl, tapering as it goes. Returns
    // its outline and a narrower stripe along one side (the lighter lining showing).
    function leaf([p0, p1, p2, p3], { width = 14, curl = 10, turns = 1.1, spin = 1 } = {}) {
        const pts = [];
        const bez = (t, k) => (1 - t) ** 3 * p0[k] + 3 * (1 - t) ** 2 * t * p1[k] + 3 * (1 - t) * t ** 2 * p2[k] + t ** 3 * p3[k];
        for (let i = 0; i <= 30; i++) pts.push([bez(i / 30, 0), bez(i / 30, 1)]);
        // The curl carries on from the curve's last direction, turning `spin` way and tightening.
        const [ax, ay] = pts[pts.length - 2];
        let heading = Math.atan2(p3[1] - ay, p3[0] - ax);
        let [x, y] = p3;
        const steps = 26;
        const total = turns * Math.PI * 2;
        for (let i = 1; i <= steps; i++) {
            const r = curl * (1 - (i / steps) * 0.75);
            const d = total / steps;
            heading += spin * d;
            x += Math.cos(heading) * r * d;
            y += Math.sin(heading) * r * d;
            pts.push([x, y]);
        }
        const n = pts.length;
        const left = [];
        const right = [];
        const lining = [];
        pts.forEach((pt, i) => {
            const a = pts[Math.max(0, i - 1)];
            const b = pts[Math.min(n - 1, i + 1)];
            let nx = -(b[1] - a[1]);
            let ny = b[0] - a[0];
            const len = Math.hypot(nx, ny) || 1;
            nx /= len;
            ny /= len;
            const t = i / (n - 1);
            const w = width * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.9)) * (1 - t * 0.85);
            left.push([pt[0] + nx * w / 2, pt[1] + ny * w / 2]);
            right.push([pt[0] - nx * w / 2, pt[1] - ny * w / 2]);
            lining.push([pt[0] + nx * w * 0.18, pt[1] + ny * w * 0.18]);
        });
        const f = q => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
        return {
            outline: `M${left.map(f).join('L')}L${right.reverse().map(f).join('L')}Z`,
            // (The lining shows from a third of the way along, where the leaf turns over.)
            lining: `M${left.slice(Math.round(n * 0.3)).map(f).join('L')}L${lining.slice(Math.round(n * 0.3)).reverse().map(f).join('L')}Z`
        };
    }
    // The left side's leaves (the right side is their mirror), from the back to the front.
    const MANTLE = [
        leaf([[110, 46], [84, 24], [44, 28], [32, 60]], { width: 26, curl: 9, turns: 1.15, spin: -1 }),
        leaf([[88, 70], [56, 62], [26, 82], [28, 112]], { width: 25, curl: 8.5, turns: 1.1, spin: -1 }),
        leaf([[76, 102], [46, 108], [26, 134], [38, 160]], { width: 23, curl: 8, turns: 1.1, spin: -1 }),
        leaf([[74, 138], [52, 152], [44, 178], [60, 198]], { width: 20, curl: 7, turns: 1.05, spin: -1 }),
        leaf([[100, 58], [80, 50], [60, 58], [54, 80]], { width: 15, curl: 6, turns: 1, spin: -1 })
    ];
    // Behind the leaves, the cloth they're cut from.
    const MANTLE_BACK = 'M108 44 C84 36 56 42 44 62 C34 80 36 100 40 120 C40 140 44 160 54 178 C60 190 66 198 72 200 L80 170 C70 150 66 128 66 110 C66 92 72 76 84 66 C92 58 100 54 108 54 Z';
    const HELM = 'M100 72 C97 46 105 30 120 28 C135 30 143 46 140 72 Z';
    const HELM_GORGET = 'M94 76 C104 67 136 67 146 76 L142 83 H98 Z';
    const HELM_GRILLE = 'M104 46 C112 42 128 42 136 46 M108 50 V66 M114 49 V67 M120 49 V67 M126 49 V67 M132 50 V66';
    // The raven, facing left: head, body and tail in one shape; the raised far wing behind it,
    // the near wing folded on its side.
    const RAVEN = 'M74 110 Q82 102 92 102 C96 96 106 95 112 100 C116 104 118 110 119 114 C130 120 141 130 148 142 L168 175 L181 182 L170 185 L176 195 L163 189 L160 197 L151 184 C141 177 128 172 116 163 C106 155 99 143 97 131 C95 123 91 119 87 117 L74 111 Z';
    const RAVEN_WING = 'M121 124 C125 106 139 90 155 80 L170 69 L167 83 L182 76 L174 92 L190 91 L177 104 L191 110 L174 116 L183 126 L165 126 L169 137 L152 133 C145 138 136 140 128 138 Z';
    const RAVEN_FOLD = 'M112 126 C124 124 138 132 146 146 C152 156 152 166 146 172 C138 162 126 152 116 144 C110 138 108 130 112 126 Z';
    const RAVEN_FEATHERS = 'M138 104 L170 81 M143 111 L176 96 M146 118 L180 108 M147 125 L175 121 M146 131 L163 131';
    const RAVEN_FOLD_LINES = 'M118 140 C128 146 138 156 144 168 M124 136 C134 142 142 152 147 162 M130 132 C138 138 144 146 148 154';
    const RAVEN_SCALLOPS = 'M116 134 Q121 138 126 134 M120 141 Q125 145 130 141 M126 148 Q131 152 136 148';
    const BRANCH = 'M34 196 C80 180 140 178 204 194';

    function crest({ motto = 'SAPIENTIA · LUX', className = 'crest' } = {}) {
        const mantle = MANTLE.map(({ outline }) => `<path d="${outline}"/>`).join('');
        const lining = MANTLE.map(({ lining }) => `<path d="${lining}"/>`).join('');
        const sides = body => `<g>${body}</g><g transform="translate(240 0) scale(-1 1)">${body}</g>`;
        return svg('0 0 240 280', className, `
            ${sides(`<path d="${MANTLE_BACK}" fill="#132a5e" stroke="#0a1430" stroke-width="1.2"/><g fill="url(#grim-mantle)" stroke="#0a1430" stroke-width="1.3" stroke-linejoin="round">${mantle}</g><g fill="#86a8de" opacity="0.5">${lining}</g>`)}
            <path d="${SHIELD}" fill="url(#grim-sky)"/>
            <g clip-path="url(#grim-shield-clip)">
            <g transform="translate(110 146) scale(0.78) translate(-120 -140)">
                <path d="${BRANCH}" fill="none" stroke="#4a3320" stroke-width="6.5" stroke-linecap="round"/>
                <path d="M90 184 C86 175 79 173 72 176 M152 184 C157 175 165 174 172 178" fill="none" stroke="#4a3320" stroke-width="2.4" stroke-linecap="round"/>
                <g fill="#5d7a3a" stroke="#33461f" stroke-width="0.8">
                    <path d="M72 176 C66 170 66 164 70 160 C74 166 74 172 72 176 Z"/>
                    <path d="M172 178 C178 172 184 172 188 174 C184 180 178 181 172 178 Z"/>
                    <path d="M100 183 C98 190 100 196 104 198 C106 192 104 186 100 183 Z"/>
                </g>
                <path d="${RAVEN_WING}" fill="url(#grim-raven)" stroke="#05070c" stroke-width="1"/>
                <path d="${RAVEN}" fill="url(#grim-raven)" stroke="#05070c" stroke-width="1"/>
                <path d="${RAVEN_FOLD}" fill="#1a1f2c" stroke="#05070c" stroke-width="0.9"/>
                <g fill="none" stroke="#7a8aa8" stroke-width="1.05" stroke-linecap="round" opacity="0.85">
                    <path d="${RAVEN_FEATHERS}"/>
                    <path d="${RAVEN_FOLD_LINES}"/>
                    <path d="${RAVEN_SCALLOPS}"/>
                    <path d="M74 110.5 L90 109"/>
                    <path d="M100 112 C102 120 104 126 108 130" opacity="0.6"/>
                </g>
                <path d="M124 165 L122 182 M133 168 L134 183 M116 183 L122 182 L127 186 M128 185 L134 183 L139 186" fill="none" stroke="#1d2230" stroke-width="2.1" stroke-linecap="round"/>
                <circle cx="101" cy="105" r="2.7" fill="#dfe8f4"/>
                <circle cx="101.5" cy="105.2" r="1.4" fill="#05070c"/>
            </g>
            </g>
            <path d="${SHIELD}" fill="none" stroke="#0c1428" stroke-width="8.5" opacity="0.65"/>
            <path d="${SHIELD}" fill="none" stroke="url(#grim-steel)" stroke-width="6"/>
            <path d="${SHIELD}" fill="none" stroke="#ffffff" stroke-width="0.8" opacity="0.5" transform="translate(120 148) scale(0.955) translate(-120 -148)"/>
            <g fill="#2f5ba8" stroke="#0b1530" stroke-width="1.1" stroke-linejoin="round">
                <path d="M116 30 C104 22 96 10 100 0 C106 10 114 16 122 22 Z" fill="#244b93"/>
                <path d="M124 30 C136 22 144 10 140 0 C134 10 126 16 118 22 Z" fill="#244b93"/>
                <path d="M114 30 C112 18 116 8 120 2 C124 8 128 18 126 30 Z"/>
            </g>
            <path d="M120 6 C119 14 119 22 120 28" fill="none" stroke="#9fbbe6" stroke-width="1" opacity="0.8"/>
            <g stroke="#262b33" stroke-width="1.2" stroke-linejoin="round">
                <path d="${HELM}" fill="url(#grim-steel)"/>
                <path d="${HELM_GORGET}" fill="url(#grim-steel)"/>
            </g>
            <path d="${HELM_GRILLE}" fill="none" stroke="#2a2f37" stroke-width="2.3" stroke-linecap="round"/>
            <path d="M112 36 C116 33 122 32 126 33" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity="0.7"/>
            <g stroke="#0b1530" stroke-width="1">
                ${[0, 1, 2, 3, 4, 5, 6].map(i => {
                    // A twisted wreath: slanted segments of blue and silver, rounded at its ends.
                    const x = 97 + i * 6.6;
                    const y = 31 - Math.sin((i + 0.5) / 7 * Math.PI) * 2.5;
                    return `<path d="M${x.toFixed(1)} ${(y + 4).toFixed(1)} L${(x + 3.6).toFixed(1)} ${(y - 4).toFixed(1)} L${(x + 10.2).toFixed(1)} ${(y - 4).toFixed(1)} L${(x + 6.6).toFixed(1)} ${(y + 4).toFixed(1)} Z" fill="${i % 2 ? '#e6ebf2' : '#2f5ba8'}"/>`;
                }).join('')}
            </g>
            <g stroke="#6e5016" stroke-width="1.6" stroke-linejoin="round">
                <path d="M46 232 L20 240 L32 254 L18 268 L50 258 Z" fill="#a67c2a"/>
                <path d="M194 232 L220 240 L208 254 L222 268 L190 258 Z" fill="#a67c2a"/>
                <path d="M46 232 L50 258 L56 252 Z" fill="#6e5016" stroke="none"/>
                <path d="M194 232 L190 258 L184 252 Z" fill="#6e5016" stroke="none"/>
                <path d="M42 228 Q120 250 198 228 L198 256 Q120 278 42 256 Z" fill="url(#grim-banner)"/>
            </g>
            <text font-family="Cinzel, serif" font-size="12" font-weight="700" letter-spacing="1.5" fill="#1d2a52">
                <textPath href="#grim-banner-curve" startOffset="50%" text-anchor="middle">${motto}</textPath>
            </text>`);
    }

    // ---------- A scrap of paper (the quest notes) ----------

    // An irregular outline for a note, as a CSS polygon: a slightly wavy top, uneven sides and a
    // torn bottom edge (its teeth vary), sometimes with a dog-eared corner. The same `seed`
    // always gives the same scrap.
    function scrap(seed) {
        let s = seed * 9301 + 49297;
        const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
        const pct = v => `${v.toFixed(2)}%`;
        const pts = [];
        const fold = rnd() < 0.4 ? (rnd() < 0.5 ? 'bl' : 'br') : null;
        // Top: a cut edge that wanders a little.
        for (let x = 0; x <= 100; x += 10) pts.push([x, rnd() * 0.9]);
        // Right side: a few gentle steps.
        for (let y = 8; y < 92; y += 14) pts.push([100 - rnd() * 0.7, y]);
        // Bottom, right to left: torn, in small teeth (or straight up to a folded corner).
        const torn = rnd() < 0.75;
        const start = fold === 'br' ? 92 : 100;
        const end = fold === 'bl' ? 8 : 0;
        if (fold === 'br') pts.push(['calc(100% - 0.4px)', 'calc(100% - 15px)'], ['calc(100% - 15px)', '100%']);
        for (let x = start; x >= end; x -= torn ? 2.2 + rnd() * 2 : 9) pts.push([x, torn ? 97.2 + rnd() * 2.8 : 99.3 + rnd() * 0.7]);
        if (fold === 'bl') pts.push(['15px', '100%'], ['0.4px', 'calc(100% - 15px)']);
        // Left side, bottom to top.
        for (let y = 90; y > 8; y -= 13) pts.push([rnd() * 0.7, y]);
        const poly = pts.map(([x, y]) => `${typeof x === 'number' ? pct(x) : x} ${typeof y === 'number' ? pct(y) : y}`).join(',');
        return {
            clip: `polygon(${poly})`, fold,
            crease: rnd() < 0.35 ? (30 + rnd() * 40).toFixed(1) : null,
            tone: Math.floor(rnd() * 3),            // fresh, aged or well yellowed
            width: (96 + rnd() * 4).toFixed(1),     // % of the page's text width
            shift: ((rnd() - 0.5) * 1.2).toFixed(2) // em, sideways from the middle
        };
    }

    // ---------- Cover and page ornaments ----------

    function flourish(className = 'flourish') {
        return svg('0 0 64 64', className, `
            ${ink(['M8 8 C26 8 34 18 34 32 C34 22 26 17 19 20', 'M8 8 C8 26 18 34 32 34 C22 34 17 26 20 19', 'M8 8 L22 22'])}
            <g class="fill-in" fill="currentColor">
                <circle cx="8" cy="8" r="3.4"/>
                <path d="M34 32 C40 30 45 24 44 17 C37 19 33 25 34 32 Z"/>
                <path d="M32 34 C30 40 24 45 17 44 C19 37 25 33 32 34 Z"/>
                <path d="M24 24 L29 27 L27 29 Z"/>
            </g>`);
    }

    function headpiece() {
        return svg('0 0 160 16', 'headpiece', `
            ${ink(['M4 8 H58', 'M102 8 H156', 'M58 8 C66 1 72 1 76 8 C72 15 66 15 58 8 Z', 'M102 8 C94 1 88 1 84 8 C88 15 94 15 102 8 Z'], 1.2)}
            <path class="fill-in" d="M80 2 L86 8 L80 14 L74 8 Z" fill="currentColor"/>`);
    }

    function tailpiece() {
        return svg('0 0 120 20', 'tailpiece', `
            ${ink(['M10 10 C30 2 44 2 56 10', 'M110 10 C90 2 76 2 64 10', 'M40 14 C50 18 70 18 80 14'], 1.1)}
            <path class="fill-in" d="${star(60, 10, 4)}" fill="currentColor"/>`);
    }

    // Illuminated initial: a gold frame on blue with a vine, the letter in gold.
    function dropCap(letter) {
        return `<span class="drop-cap" aria-hidden="true">${svg('0 0 40 40', 'drop-cap-frame', `
            <rect x="1.5" y="1.5" width="37" height="37" rx="2" fill="url(#grim-field)"/>
            ${ink(['M3 3 H37 V37 H3 Z', 'M6 6 H34 V34 H6 Z', 'M6 14 C10 14 12 12 12 6', 'M34 26 C30 26 28 28 28 34', 'M6 30 C9 29 10 27 10 24', 'M34 10 C31 11 30 13 30 16'], 1)}
            <g class="fill-in" fill="currentColor"><circle cx="12" cy="6" r="1.3"/><circle cx="28" cy="34" r="1.3"/></g>`)}<span class="drop-cap-letter">${letter}</span></span>`;
    }

    // ---------- Skill sigils ----------

    const SIGILS = {
        arcane: ['M16 3 A13 13 0 1 1 15.9 3', 'M16 7 L24 21 H8 Z', 'M16 26 L8 12 H24 Z'],
        tower: ['M10 29 V13 H22 V29', 'M10 13 V8 H12.5 V10.5 H14.8 V8 H17.2 V10.5 H19.5 V8 H22 V13', 'M14 29 V24 A2 2 0 0 1 18 24 V29', 'M15 17 H17', 'M16 8 V2 L21 3.5 L16 5'],
        d20: ['M16 2 L28 9 V23 L16 30 L4 23 V9 Z', 'M16 8 L24 21 H8 Z', 'M16 2 V8 M28 9 L24 21 M4 9 L8 21 M4 23 L8 21 M28 23 L24 21 M16 30 L8 21 M16 30 L24 21 M4 9 L16 8 M28 9 L16 8'],
        crystal: ['M16 2 L25 11 L16 30 L7 11 Z', 'M7 11 H25', 'M16 2 L12.5 11 L16 30 L19.5 11 Z'],
        scroll: ['M8 7 H24 C27 7 27 12 24 12 H11', 'M11 7 V25 C11 28 7 28 7 25 V24 H24 V26 C24 29 28 29 28 26 V12', 'M14 16 H21 M14 20 H19']
    };

    function sigilFor(category) {
        const name = category.toLowerCase();
        if (name.includes('program') || name.includes('language')) return name.includes('language') && !name.includes('program') ? 'scroll' : 'arcane';
        if (name.includes('framework')) return 'tower';
        if (name.includes('game')) return 'd20';
        if (name.includes('data')) return 'crystal';
        return 'scroll';
    }

    function sigil(category) {
        return svg('0 0 32 32', 'sigil', ink(SIGILS[sigilFor(category)], 1.5));
    }

    // ---------- Project emblems (set with "emblem" in project.json) ----------

    const EMBLEMS = {
        staff: ['M24 5 V44', 'M24 11 C33 12 33 18 24 20 C15 22 15 28 24 30 C33 32 33 37 24 39', 'M24 11 C22 8 26 6 28 8 C29 10 27 12 24 11', 'M20 44 H28'],
        d20: ['M24 4 L41 14 V34 L24 44 L7 34 V14 Z', 'M24 13 L35 31 H13 Z', 'M24 4 V13 M41 14 L35 31 M7 14 L13 31 M7 34 L13 31 M41 34 L35 31 M24 44 L13 31 M24 44 L35 31 M7 14 L24 13 M41 14 L24 13', 'M21 22.5 C21 20 25 20 25 22 C25 24 21 25 21 27 H25.5'],
        anchor: ['M24 7 V41', 'M24 7 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0', 'M16 16 H32', 'M10 30 C11 38 18 42 24 42 C30 42 37 38 38 30', 'M10 30 L7 33 M10 30 L13 33 M38 30 L35 33 M38 30 L41 33'],
        fortress: ['M9 43 V19 H14 V23 H19 V19 H24 V23 H29 V19 H34 V23 H39 V19 V43 Z', 'M19 43 V35 C19 30 29 30 29 35 V43', 'M24 19 V6 L33 9.5 L24 13', 'M14 29 V32 M34 29 V32'],
        purse: ['M17 17 C10 23 8 35 14 40 C18 43 30 43 34 40 C40 35 38 23 31 17 Z', 'M17 17 H31', 'M18 12 L24 17 L30 12', 'M24 26 V35 M21.5 28 C21.5 26 26.5 26 26.5 28.5 C26.5 31 21.5 30 21.5 32.5 C21.5 35 26.5 35 26.5 33'],
        orb: ['M24 7 A14 14 0 1 1 23.9 7', 'M13 38 H35 L32 44 H16 Z', 'M17 36 C20 34 28 34 31 36', 'M17 16 C19 13 22 12 25 12', 'M30 22 L31 19 L32 22 L35 23 L32 24 L31 27 L30 24 L27 23 Z'],
        tablet: ['M11 5 H37 A3 3 0 0 1 40 8 V40 A3 3 0 0 1 37 43 H11 A3 3 0 0 1 8 40 V8 A3 3 0 0 1 11 5 Z', 'M14 12 V21 M14 12 L19 16 M14 16 L19 20', 'M24 11 V22 M21 14 L27 19', 'M31 12 L34 21 L29 17', 'M14 29 H34 M14 34 H29 M14 38 H24'],
        lantern: ['M24 3 A2 2 0 1 1 23.9 3', 'M18 12 H30 L27 7 H21 Z', 'M16 12 H32 V36 H16 Z', 'M14 36 H34 V40 H14 Z', 'M20 31 V23 C20 18 28 18 28 23 V31 L26.5 29 L24 31 L21.5 29 Z', 'M22.5 24 V24.5 M25.5 24 V24.5'],
        scroll: ['M12 10 H34 C38 10 38 16 34 16 H16', 'M16 10 V36 C16 41 10 41 10 36 V35 H32 V38 C32 42 38 42 38 38 V16', 'M20 22 H30 M20 27 H28']
    };

    function emblem(name, className = 'emblem') {
        return svg('0 0 48 48', className, ink(EMBLEMS[name] || EMBLEMS.scroll, 1.6));
    }

    // ---------- Margin doodles ----------

    const DOODLES = {
        quill: { box: '0 0 40 64', paths: ['M34 3 C22 9 13 24 7 58', 'M34 3 C33 15 26 27 15 38 C19 26 26 14 34 3', 'M34 3 C28 7 22 15 18 25', 'M7 58 L5 62'] },
        potion: { box: '0 0 40 56', paths: ['M16 10 H24 V20 C31 23 34 30 31 38 C28 46 12 46 9 38 C6 30 9 23 16 20 Z', 'M15 5 H25 V10 H15 Z', 'M10 32 C16 29 24 35 30 32', 'M18 38 A1.5 1.5 0 1 1 17.9 38 M23 35 A1 1 0 1 1 22.9 35 M21 41 A0.8 0.8 0 1 1 20.9 41'] },
        candle: { box: '0 0 32 64', paths: ['M11 26 H21 V58 H11 Z', 'M8 58 H24', 'M16 26 V21', 'M16 8 C20 13 20 18 16 21 C12 18 12 13 16 8 Z', 'M21 30 C23 33 22 36 21 38'] },
        compass: { box: '0 0 64 64', paths: ['M32 6 A26 26 0 1 1 31.9 6', 'M32 11 A21 21 0 1 1 31.9 11', 'M32 3 L36 32 L32 61 L28 32 Z', 'M3 32 L32 28 L61 32 L32 36 Z', 'M14 14 L33 31 M50 14 L31 31 M14 50 L31 33 M50 50 L33 33'] },
        stars: { box: '0 0 48 48', paths: [star(14, 14, 7), star(34, 26, 5), star(16, 38, 4), 'M40 8 L40 12 M38 10 L42 10'] }
    };

    function doodle(name, className = 'doodle') {
        const art = DOODLES[name];
        return art ? svg(art.box, `${className} doodle--${name}`, ink(art.paths, 1.3)) : '';
    }

    // A footprint (toes up, in a 10 × 19 box), for the walkers on the pages (walkers.js).
    const FOOTPRINT = 'M5 1 C8 1 9 5 8.5 9 C8 12 6 12.5 4.5 12.5 C2.5 12.5 2 9 2 6 C2 3 3 1 5 1 Z M5 14 C7 14 7.5 15.5 7 17 C6.5 18.5 3.5 18.5 3 17 C2.5 15.5 3 14 5 14 Z';

    // ---------- Candles, seal, wand, ravens ----------

    function candle(className = 'candle') {
        return svg('0 0 24 64', className, `
            <ellipse class="candle-glow" cx="12" cy="13" rx="11" ry="13" fill="url(#grim-flame)" opacity="0.45"/>
            <path class="candle-flame" d="M12 4 C16 9 16.5 14 12 18 C7.5 14 8 9 12 4 Z" fill="url(#grim-flame)"/>
            <path d="M12 18 V22" stroke="#2a1c0f" stroke-width="1.2"/>
            <path d="M7 22 H17 V62 H7 Z" fill="url(#grim-wax-candle)"/>
            <path d="M7 22 C8 26 9 27 9 31 C9 33 11 33 11 31 V24 C12 27 13 26 14 24 V22 Z" fill="#fbf4e2" opacity="0.85"/>`);
    }

    // Small journey milestone: a candle that lights up.
    function milestone() {
        return svg('0 0 20 32', 'milestone', `
            <path class="milestone-flame" d="M10 2 C13 6 13.5 9.5 10 12 C6.5 9.5 7 6 10 2 Z" fill="url(#grim-flame)"/>
            <path d="M10 12 V15" stroke="currentColor" stroke-width="1"/>
            <path d="M6.5 15 H13.5 V30 H6.5 Z" fill="none" stroke="currentColor" stroke-width="1.2"/>`);
    }

    const SEAL_BLOB = 'M22 2 C28 2 31 5 35 6 C40 9 42 15 41 20 C43 26 40 32 36 36 C32 41 26 42 22 42 C16 43 10 40 7 35 C3 31 2 25 3 20 C2 14 6 8 11 5 C14 3 18 2 22 2 Z';
    const SEAL_FACE = `<path d="${SEAL_BLOB}" fill="url(#grim-wax)"/>
        <circle cx="22" cy="22" r="13" fill="none" stroke="#4a0e0e" stroke-width="1.2" opacity="0.7"/>
        <circle cx="22" cy="22" r="11" fill="none" stroke="#e08080" stroke-width="0.6" opacity="0.35"/>
        <path d="${star(22, 22, 6.5)}" fill="#5c1414" opacity="0.8"/>
        <path d="${star(21.5, 21.5, 6.5)}" fill="#c75454" opacity="0.45"/>`;

    function waxSeal() {
        return svg('0 0 44 44', 'wax-seal', `
            <g class="seal-half seal-half--left" clip-path="url(#grim-seal-left)">${SEAL_FACE}</g>
            <g class="seal-half seal-half--right" clip-path="url(#grim-seal-right)">${SEAL_FACE}</g>
            <path class="seal-crack" d="M22 3 L20 14 L25 20 L19 28 L23 41" pathLength="1" fill="none" stroke="#2a0606" stroke-width="1.4" stroke-linejoin="round"/>`);
    }

    function wand() {
        return svg('0 0 200 20', 'wand-art', `
            <path d="M6 7 L196 9.2 L196 10.8 L6 13 Z" fill="url(#grim-wood)"/>
            <path d="M6 6.4 L62 7.6 V12.4 L6 13.6 Z" fill="#2a170a"/>
            <path d="M14 6.6 V13.4 M24 6.8 V13.2 M54 7.4 V12.6" stroke="#8a6a3a" stroke-width="1.4"/>
            <circle cx="6" cy="10" r="3.6" fill="#8a6a3a"/>
            <path d="M70 9 H190" stroke="rgba(255,235,200,.25)" stroke-width="0.6"/>`);
    }

    // ---------- The flying raven (send a raven): a side view, facing right ----------

    // A heavy body with a thick, curved beak, a shaggy throat and a wedge-shaped tail.
    const RAVEN_FLY_BODY = 'M10 44 L24 37 C30 33 40 31 50 31 C56 30 62 27 68 25 C72 22 77 22 80 24 L88 26.5 C91 27.3 92 28 91 28.6 L82 29.6 C80 31.5 77 33 73 34.5 C70 37 66 40 60 42 C52 45 42 46 34 45.5 L22 49 L10 49.5 L16 46.5 Z';
    const RAVEN_FLY_BEAK = 'M79.5 24.2 L88 26.5 C91 27.3 92 28 91 28.6 L81.5 29 C80.6 27.5 80 26 79.5 24.2 Z';
    // A wing from the shoulder (sx, sy): its arm reaches the wrist at `arm` degrees, the
    // primaries fan out from the wrist around `hand` degrees, the secondaries hang behind the arm.
    // (Angles in SVG degrees: 0 points right, -90 up.)
    function ravenWing(sx, sy, arm, hand, { reach = 1, spread = 9 } = {}) {
        const rad = d => d * Math.PI / 180;
        const at = (x, y, deg, len) => [x + Math.cos(rad(deg)) * len, y + Math.sin(rad(deg)) * len];
        const [wx, wy] = at(sx, sy, arm, 22 * reach);
        const f = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
        // Five primaries: long, narrow, slightly apart at the tips (the raven's "fingers").
        const tips = [];
        for (let i = 0; i < 5; i++) {
            const deg = hand - 2 * spread + i * spread;
            const len = (30 - Math.abs(i - 3) * 3.2) * reach;
            const [tx, ty] = at(wx, wy, deg, len);
            const [b1x, b1y] = at(wx, wy, deg - 4, len * 0.82);
            const [b2x, b2y] = at(wx, wy, deg + 4, len * 0.82);
            tips.push({ tip: [tx, ty], a: [b1x, b1y], b: [b2x, b2y] });
        }
        // Outline: from behind the shoulder (the broad trailing edge of the secondaries) out to the
        // wrist, round the primaries, and back along the leading edge, close to the arm.
        const [lx, ly] = at(sx + 8, sy, arm, 9 * reach);
        const side = arm < 0 ? 1 : -1; // (the trailing edge bulges away from the wingbeat)
        const [mx, my] = [(sx - 24 + wx) / 2, (sy + wy) / 2];
        let d = `M${f([sx - 24, sy + 2])} Q${f([mx - 9, my + side * 9])} ${f([(mx + wx) / 2 - 4, (my + wy) / 2 + side * 4])} L${f([wx - 3 * side, wy + 2])}`;
        tips.forEach(t => { d += ` L${f(t.a)} L${f(t.tip)} L${f(t.b)}`; });
        d += ` L${f([lx, ly])} L${f([sx + 9, sy + 1])} Z`;
        // Feather lines on the hand (one per primary) and a covert line along the arm.
        const lines = tips.map(t => `M${f([wx, wy])} L${f([(t.a[0] + t.b[0]) / 2, (t.a[1] + t.b[1]) / 2])}`).join(' ');
        return { d, lines };
    }
    // Three poses of a wingbeat: raised, level, lowered (the near wing; the far wing a little
    // behind it, darker).
    const RAVEN_POSES = [
        { near: ravenWing(54, 33, -96, -112, { reach: 1, spread: 8 }), far: ravenWing(60, 31, -84, -100, { reach: 0.85, spread: 7 }) },
        { near: ravenWing(54, 33, -138, -152, { reach: 1.05, spread: 8 }), far: ravenWing(60, 31, -126, -142, { reach: 0.82, spread: 7 }) },
        { near: ravenWing(54, 36, 96, 112, { reach: 0.92, spread: 8 }), far: ravenWing(60, 34, 108, 122, { reach: 0.7, spread: 7 }) }
    ];

    function flyingRaven(className = 'flying-raven') {
        const pose = (p, i) => `<g class="raven-pose raven-pose--${i}">
                <path d="${p.far.d}" fill="#0a0806"/>
                <path d="${p.near.d}" fill="currentColor"/>
                <path d="${p.near.lines}" fill="none" stroke="#3b3530" stroke-width="0.7" stroke-linecap="round" opacity="0.8"/>
            </g>`;
        return svg('0 -20 100 100', className, `
            <g class="raven-poses">${RAVEN_POSES.map(pose).join('')}</g>
            <path d="${RAVEN_FLY_BODY}" fill="currentColor"/>
            <path d="M20 47 L12 49 M22 46 L14 47.5 M24 45 L17 45.6" stroke="#3b3530" stroke-width="0.6" stroke-linecap="round"/>
            <path d="${RAVEN_FLY_BEAK}" fill="#1e1a17"/>
            <path d="M80.5 27.4 L89.5 27.6" stroke="#4a423c" stroke-width="0.5"/>
            <path d="M80 24.4 C83 24.6 86 25.4 88 26.4" fill="none" stroke="#5a524b" stroke-width="0.6" opacity="0.8"/>
            <circle cx="76.4" cy="26.3" r="1.25" fill="#0a0806"/>
            <circle cx="76.8" cy="25.9" r="0.45" fill="#d8cdb8"/>`);
    }

    function letter(className = 'raven-letter') {
        return svg('0 0 48 34', className, `
            <rect x="2" y="4" width="44" height="28" rx="1.5" fill="#f6ecd2" stroke="#8a6d2c" stroke-width="1"/>
            <path class="letter-flap" d="M2 4 L24 20 L46 4" fill="#ecdfb8" stroke="#8a6d2c" stroke-width="1" stroke-linejoin="round"/>
            <g class="letter-seal"><circle cx="24" cy="20" r="5" fill="url(#grim-wax)"/><path d="${star(24, 20, 2.6)}" fill="#5c1414" opacity="0.8"/></g>`);
    }

    // Raven constellation for the night sky behind the book.
    const CONSTELLATION = {
        stars: [[232, 84], [204, 76], [176, 84], [120, 90], [74, 92], [40, 116], [30, 98], [150, 82], [178, 40], [206, 8], [118, 104], [92, 108]],
        lines: [[0, 1], [1, 2], [2, 7], [7, 3], [3, 4], [4, 5], [4, 6], [7, 8], [8, 9], [3, 10], [10, 11], [11, 4]]
    };

    function constellation() {
        const { stars, lines } = CONSTELLATION;
        const path = lines.map(([a, b]) => `M${stars[a][0]} ${stars[a][1]} L${stars[b][0]} ${stars[b][1]}`).join(' ');
        return svg('0 0 260 140', 'constellation', `
            <path class="constellation-lines" d="${path}" pathLength="1" fill="none" stroke="#c9d6ff" stroke-width="0.7" stroke-dasharray="1" stroke-dashoffset="1"/>
            ${stars.map(([x, y], i) => `<circle class="constellation-star" style="--i:${i}" cx="${x}" cy="${y}" r="${i % 3 ? 1.4 : 2}" fill="#e8eeff"/>`).join('')}`);
    }

    function install() {
        if (!document.querySelector('.art-defs')) document.body.insertAdjacentHTML('afterbegin', DEFS);
    }

    window.Portfolio.art = {
        install, crest, flourish, headpiece, tailpiece, dropCap, sigil, emblem, doodle, scrap, footprintPath: FOOTPRINT,
        candle, milestone, waxSeal, wand, flyingRaven, letter, constellation
    };
})();
