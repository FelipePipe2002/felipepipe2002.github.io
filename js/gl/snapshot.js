// Turns a page of the HTML book into an image (canvas), so WebGL can draw it.
//
// Browsers can't screenshot an element, but they can draw an SVG image, and an SVG can hold
// HTML in a <foreignObject>. An SVG image can't load anything from outside, so everything the
// page needs goes inside it: the site's CSS, the fonts (as data URLs) and the shared SVG art
// definitions (gradients, symbols).

const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;500;600;700&family=Cinzel+Decorative:wght@700;900&family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,600&display=swap';
const LOCAL_FONT = { family: 'Photograph Signature', url: 'assets/fonts/Photograph-Signature.ttf', format: 'truetype' };

// Pages are captured as they finally look (no animations, no transitions), or with `first`,
// as every animation on them begins (the cover before its intro plays), or with `live`, as they
// look right now, every animation stopped where it is (see liveRules).
const STILL = '*, *::before, *::after { animation: none !important; transition: none !important; }';
const LIVE = '*, *::before, *::after { animation-play-state: paused !important; transition: none !important; }';
const FIRST = '*, *::before, *::after { animation-duration: 1000000s !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; animation-fill-mode: both !important; animation-play-state: paused !important; transition: none !important; }';

const toDataUrl = async url => {
    const blob = await (await fetch(url)).blob();
    return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(blob);
    });
};

// The CSS an SVG image needs, built once: site CSS + fonts inlined (latin subsets only).
let cssPromise = null;
function pageCss() {
    if (cssPromise) return cssPromise;
    cssPromise = (async () => {
        const [base, book, fonts] = await Promise.all([
            fetch('css/base.css').then(r => r.text()),
            fetch('css/book.css').then(r => r.text()),
            fetch(FONT_CSS).then(r => r.text())
        ]);
        // Google serves one @font-face per subset; keep the latin ones and inline their files.
        const faces = fonts.split('/*').filter(block => block.trim().startsWith('latin */')).map(block => block.slice(block.indexOf('*/') + 2));
        const inlined = await Promise.all(faces.map(async face => {
            const url = face.match(/url\((https:[^)]+)\)/)[1];
            return face.replace(url, await toDataUrl(url));
        }));
        const local = `@font-face { font-family: '${LOCAL_FONT.family}'; src: url('${await toDataUrl(LOCAL_FONT.url)}') format('${LOCAL_FONT.format}'); }`;
        // The site's own @font-face points at a relative file the image can't load: drop it.
        // An SVG image has no <body>: `body` rules (the font, the ink colour) apply to the
        // image's root element (.snap-body) instead, without the body's dark background.
        const site = (base + '\n' + book).replace(/@font-face\s*{[^}]*}/g, '').replace(/(?<![-\w.#])body(?![-\w])/g, '.snap-body');
        const shown = '.book-stage { opacity: 1 !important; } .snap-body { background: none !important; min-height: 0 !important; }';
        return [inlined.join('\n'), local, site, shown].join('\n');
    })();
    return cssPromise;
}

// The site CSS with its fonts, as XML text and URI-encoded: built once for each kind of capture.
const CSS_SLOT = '/*site-css*/';
const encoded = {};
async function encodedCss(kind) {
    if (!encoded[kind]) {
        const text = (await pageCss()) + '\n' + ({ first: FIRST, live: LIVE, still: STILL })[kind];
        encoded[kind] = encodeURIComponent(text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
    }
    return encoded[kind];
}

const faceSize = face => {
    const stage = document.querySelector('.book-stage');
    return [face.offsetWidth || parseFloat(stage.style.getPropertyValue('--page-w')), face.offsetHeight || parseFloat(stage.style.getPropertyValue('--page-h'))];
};

// Draws one face (`.face` element of the HTML book) into a canvas, `scale` px per CSS px.
// Pages are page-sized; covers and endpapers are larger (the boards overhang the pages).
// `blank`: a page that hasn't inked in yet as it first shows (otherwise every page as it looks
// once inked in). `first`: as its animations begin (the cover before its intro). `live`: as it
// looks this moment, mid-animation (ink-in, doodles, glints), each animation stopped where it is;
// the result then carries `times`: each animation and its time then, so the page can carry on
// from exactly there later (see captures.js, live).
export async function snapshotFace(face, { scale = 2, first = false, blank = false, live = false } = {}) {
    const [w, h] = faceSize(face);
    const css = await encodedCss(live ? 'live' : first ? 'first' : 'still');
    const { view, faceCopy, rules, times } = flatCopy(face, w, h, { live });
    if (!blank && !live) faceCopy.querySelectorAll('.awaits-ink').forEach(el => el.classList.remove('awaits-ink'));

    const style = document.createElement('style');
    style.textContent = CSS_SLOT; // (the site CSS goes in already encoded, see encodedCss)
    const root = document.createElement('div'); // (serialized with the XHTML namespace)
    root.className = 'snap-body is-ready';
    const sw = Math.max(w, PROBE_W); // (wide enough for the probe, whatever the page's size)
    root.style.cssText = `width:${sw}px;height:${h + PROBE_H}px;position:relative`;
    root.append(style, view, fontProbe(h));
    if (rules) {
        const liveStyle = document.createElement('style');
        liveStyle.textContent = rules;
        root.append(liveStyle);
    }

    const xhtml = new XMLSerializer().serializeToString(root);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${h + PROBE_H}" viewBox="0 0 ${sw} ${h + PROBE_H}"><foreignObject x="0" y="0" width="${sw}" height="${h + PROBE_H}">${xhtml}</foreignObject></svg>`;
    // (A data URL: a Blob would taint the canvas. The half megabyte of CSS and fonts is encoded
    // once and spliced in; only the page itself is encoded each time.)
    const [before, after] = svg.split(CSS_SLOT);
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(before) + css + encodeURIComponent(after);
    // The page's web fonts are inlined, but an SVG image can draw before they're applied (the
    // text then shows in a fallback font): a hidden probe under the page tells, and it waits.
    // The image is drawn once per try, page and probe together, and the page cut out of it.
    const sheet = document.createElement('canvas');
    sheet.width = Math.round(sw * scale);
    sheet.height = Math.round((h + PROBE_H) * scale);
    const g = sheet.getContext('2d');
    let img = null;
    let tries = 0;
    let applied = false;
    for (; tries < 8 && !applied; tries++) {
        if (tries) await new Promise(r => setTimeout(r, 60));
        if (!img || tries === 3 || tries === 6) {
            img = new Image();
            img.decoding = 'sync';
            img.src = url;
            await img.decode();
        }
        g.clearRect(0, 0, sheet.width, sheet.height);
        g.drawImage(img, 0, 0, sheet.width, sheet.height);
        applied = fontsApplied(sheet, h * scale, scale);
    }
    if (tries > 1) console.warn(`[snapshot] fonts ${applied ? `applied after ${tries} tries` : 'never applied'}`);

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas.getContext('2d').drawImage(sheet, 0, 0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    canvas.fontsApplied = applied; // (if not, the caller can take it again a little later)
    if (times) canvas.times = times;
    return canvas;
}

// Three lines of the same letters under the page: in Cinzel, in EB Garamond and in the plain
// fallback. If either web font's line is as long as the fallback's, it isn't applied.
const PROBE_H = 150;
const PROBE_W = 640;
const PROBE_TEXT = 'llllllllllllllll'; // (where the three fonts differ most: 329, 154 and 178 px at 40 px)
function fontProbe(top) {
    const probe = document.createElement('div');
    probe.style.cssText = `position:absolute;left:0;top:${top}px;font-size:40px;line-height:50px;color:#000;white-space:nowrap;font-weight:400;letter-spacing:0;text-transform:none`;
    ['Cinzel', 'EB Garamond', 'serif'].forEach(family => {
        const line = document.createElement('div');
        line.style.fontFamily = family === 'serif' ? 'serif' : `'${family}', serif`;
        line.textContent = PROBE_TEXT;
        probe.appendChild(line);
    });
    return probe;
}
// (Read at quarter size from the drawn sheet: enough to tell the lines' lengths apart.)
const probeCanvas = document.createElement('canvas');
function fontsApplied(sheet, top, scale) {
    const width = PROBE_W / 4;
    const height = PROBE_H / 4;
    probeCanvas.width = width;
    probeCanvas.height = height;
    const g = probeCanvas.getContext('2d', { willReadFrequently: true });
    g.drawImage(sheet, 0, top, PROBE_W * scale, PROBE_H * scale, 0, 0, width, height);
    let data;
    try { data = g.getImageData(0, 0, width, height).data; } catch { return true; }
    const reach = row => {
        let right = 0;
        for (let y = Math.round(row * 12.5 + 2); y < row * 12.5 + 11; y++) {
            for (let x = width - 1; x > right; x--) if (data[(y * width + x) * 4 + 3] > 60) { right = x; break; }
        }
        return right;
    };
    const fallback = reach(2);
    return Math.abs(reach(0) - fallback) > 2 && Math.abs(reach(1) - fallback) > 2;
}

// Where parts of a face lie on it, as fractions of its size ({ x0, y0, x1, y1 } from its top
// left), laid out flat as it's captured: a copy is laid out off screen and measured.
export function measureFace(face, selector) {
    const [w, h] = faceSize(face);
    const { view, faceCopy } = flatCopy(face, w, h);
    Object.assign(view.style, { position: 'fixed', left: '-20000px', top: '0' });
    faceCopy.querySelectorAll('*').forEach(el => { el.style.animation = 'none'; el.style.transition = 'none'; });
    document.body.appendChild(view);
    const box = faceCopy.getBoundingClientRect();
    const rects = [...faceCopy.querySelectorAll(selector)].map(el => {
        const r = el.getBoundingClientRect();
        return { x0: (r.left - box.left) / box.width, y0: (r.top - box.top) / box.height, x1: (r.right - box.left) / box.width, y1: (r.bottom - box.top) / box.height };
    });
    view.remove();
    return rects;
}

// A copy of the face inside the ancestors its selectors expect (view > stage > book > leaf),
// laid out flat.
function flatCopy(face, w, h, { live = false } = {}) {
    const stage = document.querySelector('.book-stage');
    const box = `position:relative;left:0;top:0;width:${w}px;height:${h}px;display:block;transform:none`;
    const view = document.createElement('div');
    view.className = 'book-view';
    view.style.cssText = `${box};inset:auto;background:none;perspective:none`;
    const stageCopy = document.createElement('div');
    stageCopy.className = stage.className;
    stageCopy.style.cssText = `${stage.style.cssText};${box}`;
    const bookCopy = document.createElement('div');
    bookCopy.className = 'book';
    bookCopy.style.cssText = `${box};perspective:none`;
    const leafCopy = document.createElement('div');
    leafCopy.className = face.parentElement.classList.contains('leaf--board') ? 'leaf leaf--board' : 'leaf';
    leafCopy.style.cssText = `${box};position:absolute`;
    const faceCopy = face.cloneNode(true);
    const { rules, times } = live ? liveRules(face, faceCopy) : {};
    faceCopy.style.cssText = 'position:absolute;inset:0;transform:none;visibility:visible;clip-path:none;backface-visibility:visible';
    faceCopy.querySelectorAll('.shade, .flap, .clasp').forEach(el => el.remove()); // (the scene draws its own clasp)
    // A page that hasn't inked in yet is captured blank, as it first shows; one inking in, as it
    // ends (or, live, as it is).
    if (!live) faceCopy.querySelectorAll('.is-inking').forEach(el => el.classList.remove('is-inking'));
    leafCopy.appendChild(faceCopy);
    bookCopy.appendChild(leafCopy);
    stageCopy.appendChild(bookCopy);
    view.appendChild(stageCopy);
    const defs = document.querySelector('.art-defs')?.cloneNode(true);
    if (defs) view.prepend(defs);
    return { view, faceCopy, rules, times };
}

// Every animation running on a face, stopped in its copy where it is now: the copy's elements
// are tagged, and each gets its animations' delays set so that, paused at their start (LIVE),
// they show this moment's frame. Also returns each animation with its time now.
function liveRules(face, copy) {
    const originals = [face, ...face.querySelectorAll('*')];
    const copies = [copy, ...copy.querySelectorAll('*')];
    const index = new Map(originals.map((el, i) => [el, i]));
    const groups = new Map(); // `${i}|${pseudo}` -> { i, pseudo, byName }
    const times = [];
    face.getAnimations({ subtree: true }).forEach(anim => {
        if (!anim.animationName || !anim.effect) return; // (CSS animations only)
        const { target, pseudoElement } = anim.effect;
        const i = index.get(target);
        if (i === undefined) return;
        const key = `${i}|${pseudoElement || ''}`;
        if (!groups.has(key)) groups.set(key, { i, pseudo: pseudoElement || '', byName: new Map() });
        const now = anim.currentTime ?? 0;
        // (Paused at time 0 in the copy, an animation shows the frame `-delay` into its effect.)
        groups.get(key).byName.set(anim.animationName, (anim.effect.getTiming().delay || 0) - now);
        times.push({ anim, time: now });
    });
    let rules = '';
    groups.forEach(({ i, pseudo, byName }) => {
        const el = originals[i];
        const names = getComputedStyle(el, pseudo || null).animationName.split(',').map(n => n.trim());
        const delays = getComputedStyle(el, pseudo || null).animationDelay.split(',').map(d => d.trim());
        const list = names.map((name, k) => (byName.has(name) ? `${byName.get(name).toFixed(1)}ms` : delays[k % delays.length]));
        copies[i].setAttribute('data-snap', String(i));
        rules += `[data-snap="${i}"]${pseudo} { animation-delay: ${list.join(', ')} !important; }\n`;
    });
    return { rules, times };
}
