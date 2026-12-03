// Turns a page of the HTML book into an image (canvas), so WebGL can draw it.
//
// Browsers can't screenshot an element, but they can draw an SVG image, and an SVG can hold
// HTML in a <foreignObject>. An SVG image can't load anything from outside, so everything the
// page needs goes inside it: the site's CSS, the fonts (as data URLs) and the shared SVG art
// definitions (gradients, symbols).

const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;500;600;700&family=Cinzel+Decorative:wght@700;900&family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,600&display=swap';
const LOCAL_FONT = { family: 'Photograph Signature', url: 'assets/fonts/Photograph-Signature.ttf', format: 'truetype' };

// Pages are captured as they finally look (no animations, no transitions), or with `first`,
// as every animation on them begins (the cover before its intro plays).
const STILL = '*, *::before, *::after { animation: none !important; transition: none !important; }';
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

const faceSize = face => {
    const stage = document.querySelector('.book-stage');
    return [face.offsetWidth || parseFloat(stage.style.getPropertyValue('--page-w')), face.offsetHeight || parseFloat(stage.style.getPropertyValue('--page-h'))];
};

// Draws one face (`.face` element of the HTML book) into a canvas, `scale` px per CSS px.
// Pages are page-sized; covers and endpapers are larger (the boards overhang the pages).
// `blank`: a page that hasn't inked in yet as it first shows (otherwise every page as it looks
// once inked in). `first`: as its animations begin (the cover before its intro).
export async function snapshotFace(face, { scale = 2, first = false, blank = false } = {}) {
    const [w, h] = faceSize(face);
    const css = (await pageCss()) + '\n' + (first ? FIRST : STILL);
    const { view, faceCopy } = flatCopy(face, w, h);
    if (!blank) faceCopy.querySelectorAll('.awaits-ink').forEach(el => el.classList.remove('awaits-ink'));

    const style = document.createElement('style');
    style.textContent = css;
    const root = document.createElement('div'); // (serialized with the XHTML namespace)
    root.className = 'snap-body is-ready';
    const sw = Math.max(w, PROBE_W); // (wide enough for the probe, whatever the page's size)
    root.style.cssText = `width:${sw}px;height:${h + PROBE_H}px;position:relative`;
    root.append(style, view, fontProbe(h));

    const xhtml = new XMLSerializer().serializeToString(root);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${h + PROBE_H}" viewBox="0 0 ${sw} ${h + PROBE_H}"><foreignObject x="0" y="0" width="${sw}" height="${h + PROBE_H}">${xhtml}</foreignObject></svg>`;
    const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    // The page's web fonts are inlined, but an SVG image can draw before they're applied (the
    // text then shows in a fallback font): a hidden probe under the page tells, and it waits.
    let img = null;
    let tries = 0;
    let applied = false;
    for (; tries < 8 && !applied; tries++) {
        if (tries) await new Promise(r => setTimeout(r, 60));
        if (!img || tries === 3 || tries === 6) {
            img = new Image();
            img.decoding = 'sync';
            img.src = src;
            await img.decode();
        }
        applied = fontsApplied(img, h);
    }
    if (tries > 1) console.warn(`[snapshot] fonts ${applied ? `applied after ${tries} tries` : 'never applied'}`);

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, w, h, 0, 0, canvas.width, canvas.height);
    return canvas;
}

// Three lines of the same letters under the page: in Cinzel, in EB Garamond and in the plain
// fallback. If either web font's line is as long as the fallback's, it isn't applied.
const PROBE_H = 150;
const PROBE_W = 640;
const PROBE_TEXT = 'WMWMWMWMWM';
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
const probeCanvas = document.createElement('canvas');
function fontsApplied(img, h) {
    const width = PROBE_W;
    probeCanvas.width = width;
    probeCanvas.height = PROBE_H;
    const g = probeCanvas.getContext('2d', { willReadFrequently: true });
    g.clearRect(0, 0, width, PROBE_H);
    g.drawImage(img, 0, h, width, PROBE_H, 0, 0, width, PROBE_H);
    const data = g.getImageData(0, 0, width, PROBE_H).data;
    const reach = row => {
        let right = 0;
        for (let y = row * 50 + 5; y < row * 50 + 45; y += 2) {
            for (let x = width - 1; x > right; x--) if (data[(y * width + x) * 4 + 3] > 100) { right = x; break; }
        }
        return right;
    };
    const fallback = reach(2);
    return Math.abs(reach(0) - fallback) > 4 && Math.abs(reach(1) - fallback) > 4;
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
function flatCopy(face, w, h) {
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
    faceCopy.style.cssText = 'position:absolute;inset:0;transform:none;visibility:visible;clip-path:none;backface-visibility:visible';
    faceCopy.querySelectorAll('.shade, .flap, .clasp').forEach(el => el.remove()); // (the scene draws its own clasp)
    // A page that hasn't inked in yet is captured blank, as it first shows; one inking in, as it ends.
    faceCopy.querySelectorAll('.is-inking').forEach(el => el.classList.remove('is-inking'));
    leafCopy.appendChild(faceCopy);
    bookCopy.appendChild(leafCopy);
    stageCopy.appendChild(bookCopy);
    view.appendChild(stageCopy);
    const defs = document.querySelector('.art-defs')?.cloneNode(true);
    if (defs) view.prepend(defs);
    return { view, faceCopy };
}
