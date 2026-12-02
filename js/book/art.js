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
                <path id="grim-banner-curve" d="M24 228 Q100 246 176 228"/>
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

    // ---------- Crest: a raven displayed (wings raised), head in profile, on a blue shield ----------

    const RAVEN_LEFT_WING = 'M92 101 C80 90 62 74 43 49 C46 58 45 63 40 67 C48 69 49 74 44 80 C52 81 53 86 49 92 C57 93 59 97 56 103 C64 103 67 107 65 113 C73 112 77 116 77 121 C83 118 88 120 92 125 Z';
    const RAVEN_FEATHER_LINES = 'M86 108 L51 71 M87 113 L55 86 M89 118 L61 100 M90 121 L69 111';
    const RAVEN_HEAD = 'M111 76 C111 66 104 60 96 60 C90 60 86 64 85 68 C78 70 70 74 63 80.5 C70 81.5 78 83.5 86 86 C89 90 94 92 100 92 C107 92 111 85 111 76 Z';
    const RAVEN_BODY = 'M89 86 L83 95 L89 94 L83 104 L90 102 L86 112 C87 126 92 140 100 152 C108 140 114 126 114 110 C114 100 112 93 109 86 Z';
    const RAVEN_TAIL = 'M94 146 L87 176 L100 185 L113 176 L106 146 Z';

    function crest({ motto = 'SAPIENTIA · LUX', className = 'crest' } = {}) {
        return svg('0 0 200 252', className, `
            <path d="M30 28 H170 V114 C170 171 134 203 100 221 C66 203 30 171 30 114 Z" fill="url(#grim-field)"/>
            <g filter="url(#grim-worn)">
                <path d="M30 28 H170 V114 C170 171 134 203 100 221 C66 203 30 171 30 114 Z" fill="none" stroke="url(#grim-gold)" stroke-width="5"/>
                <path d="M40 38 H160 V113 C160 163 128 191 100 207 C72 191 40 163 40 113 Z" fill="none" stroke="url(#grim-gold)" stroke-width="1.4" opacity="0.85"/>
                <g fill="url(#grim-gold)">
                    <path d="${star(62, 54, 6.5)}"/>
                    <path d="${star(138, 54, 6.5)}"/>
                    <path d="${star(100, 47, 5)}"/>
                    <path d="${RAVEN_LEFT_WING}"/>
                    <path d="${RAVEN_LEFT_WING}" transform="translate(200 0) scale(-1 1)"/>
                    <path d="${RAVEN_BODY}"/>
                    <path d="${RAVEN_HEAD}"/>
                    <path d="${RAVEN_TAIL}"/>
                    <path d="M95 150 L91 162 L86 165 M91 162 L92 168 M105 150 L109 162 L114 165 M109 162 L108 168" fill="none" stroke="url(#grim-gold)" stroke-width="2.2" stroke-linecap="round"/>
                </g>
                <g fill="none" stroke="#16244a" stroke-width="1.3" stroke-linecap="round" opacity="0.85">
                    <path d="${RAVEN_FEATHER_LINES}"/>
                    <path d="${RAVEN_FEATHER_LINES}" transform="translate(200 0) scale(-1 1)"/>
                    <path d="M100 156 V180 M95 160 L92 174 M105 160 L108 174"/>
                    <path d="M86 77.5 L69 80.5"/>
                </g>
                <circle cx="99" cy="72" r="2.2" fill="#16244a"/>
                <circle cx="98.3" cy="71.3" r="0.7" fill="#f4dc98"/>
                <g stroke="url(#grim-gold)" stroke-width="2" stroke-linejoin="round">
                    <path d="M18 222 L42 213 L42 242 L18 250 L28 234 Z" fill="url(#grim-ribbon)"/>
                    <path d="M182 222 L158 213 L158 242 L182 250 L172 234 Z" fill="url(#grim-ribbon)"/>
                    <path d="M38 212 Q100 230 162 212 L162 241 Q100 259 38 241 Z" fill="url(#grim-ribbon)"/>
                </g>
                <text font-family="Cinzel, serif" font-size="10.5" font-weight="700" letter-spacing="1.2" fill="url(#grim-gold)">
                    <textPath href="#grim-banner-curve" startOffset="50%" text-anchor="middle">${motto}</textPath>
                </text>
            </g>`);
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

    const FOOTPRINT = 'M5 1 C8 1 9 5 8.5 9 C8 12 6 12.5 4.5 12.5 C2.5 12.5 2 9 2 6 C2 3 3 1 5 1 Z M5 14 C7 14 7.5 15.5 7 17 C6.5 18.5 3.5 18.5 3 17 C2.5 15.5 3 14 5 14 Z';

    // A trail of footprints walking up the margin (Quest Log pages).
    function footprints(count = 8) {
        return `<div class="footprints" aria-hidden="true">${Array.from({ length: count }, (_, i) =>
            `<svg class="footprint" style="--i:${i}" viewBox="0 0 10 19" data-side="${i % 2 ? 'r' : 'l'}"><path d="${FOOTPRINT}" fill="currentColor"/></svg>`).join('')}</div>`;
    }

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

    const RAVEN_FLY_BODY = 'M14 22 C22 18 34 17 44 20 L51 18 L59 20.5 L51 23 C44 27 30 28 20 26 L7 31 L11 24 Z';
    const RAVEN_WING_UP = 'M25 21 C26 11 35 4 47 1 C42 8 39 12 40 15 C37 15 35 18 34 21 Z';
    const RAVEN_WING_DOWN = 'M25 23 C27 32 33 38 43 41 C39 34 37 30 38 27 C36 27 34 25 33 23 Z';

    function flyingRaven(className = 'flying-raven') {
        return svg('0 0 64 44', className, `
            <path class="wing wing--up" d="${RAVEN_WING_UP}" fill="currentColor"/>
            <path class="wing wing--down" d="${RAVEN_WING_DOWN}" fill="currentColor"/>
            <path d="${RAVEN_FLY_BODY}" fill="currentColor"/>
            <circle cx="49" cy="19.5" r="0.9" fill="#e6c876"/>`);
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
        install, crest, flourish, headpiece, tailpiece, dropCap, sigil, emblem, doodle, footprints,
        candle, milestone, waxSeal, wand, flyingRaven, letter, constellation
    };
})();
