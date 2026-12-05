// Shared helpers. Every script attaches to the single `window.Portfolio` namespace.
(function () {
    'use strict';

    const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

    function escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => HTML_ESCAPES[char]);
    }

    // Returns a URL that is safe to put in href/src, or '' when it isn't.
    // Relative paths are resolved against `basePath` (e.g. a project folder).
    function safeUrl(url, basePath = '') {
        const value = String(url ?? '').trim();
        if (!value || /[\x00-\x1f\x7f]/.test(value)) return '';
        if (/^(https?:|mailto:)/i.test(value)) return value;
        if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return ''; // javascript:, data:, etc.
        if (value.startsWith('#') || value.startsWith('/') || !basePath) return value;
        return basePath.replace(/\/?$/, '/') + value.replace(/^\.\//, '');
    }

    function isExternalUrl(url) {
        return /^https?:/i.test(url);
    }

    function linkAttributes(url) {
        return isExternalUrl(url) ? ' target="_blank" rel="noopener noreferrer"' : '';
    }

    function displayUrl(url) {
        return String(url ?? '').replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
    }

    if (typeof module === 'object' && module.exports) {
        module.exports = { escapeHtml, safeUrl, linkAttributes };
        return;
    }

    const Portfolio = (window.Portfolio = window.Portfolio || {});
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    function prefersReducedMotion() {
        return reducedMotionQuery.matches;
    }

    // How richly this browser can draw the book, decided once at start-up:
    // - full: a desktop whose browser draws with the graphics card;
    // - lite: phones and tablets, and desktops where the browser draws without the graphics
    //   card (hardware acceleration off or blocked: WebGL reports a "major performance caveat"),
    //   and anyone who prefers reduced motion (the HTML book then switches pages without turning).
    //   Lite keeps the book and its background but turns pages as single rigid sheets.
    // `?quality=lite` or `?quality=full` forces one (for testing).
    let quality = null;
    // (`keep`: the context that passes is kept for the WebGL scene, `glCanvas`, instead of thrown
    // away: creating one takes a few hundred ms. It's made as the scene wants it.)
    let glCanvas = null;
    function hasWebGL(options, keep = false) {
        try {
            const canvas = document.createElement('canvas');
            const attributes = { alpha: false, antialias: true, powerPreference: 'high-performance', ...options };
            const gl = canvas.getContext('webgl2', attributes) || canvas.getContext('webgl', attributes);
            if (gl && keep) { glCanvas = canvas; canvas.keptContext = gl; }
            else gl?.getExtension('WEBGL_lose_context')?.loseContext();
            return !!gl;
        } catch (error) {
            return false;
        }
    }
    function renderQuality() {
        if (quality) return quality;
        const forced = new URLSearchParams(window.location.search).get('quality');
        const phone = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
        const gpu = hasWebGL({ failIfMajorPerformanceCaveat: true }, true) ? 'hardware' : hasWebGL() ? 'software' : 'none';
        const still = prefersReducedMotion();
        const isForced = forced === 'lite' || forced === 'full' || forced === 'soft';
        const lite = isForced ? forced !== 'full' : phone || still || gpu !== 'hardware';
        const reason = isForced ? 'forced' : phone ? 'phone' : still ? 'reduced-motion' : gpu !== 'hardware' ? 'no-gpu' : null;
        // Soft: a desktop drawing without the graphics card (every pixel painted by the CPU):
        // lighter still. Pages turn quickly as single sheets, a jump turns one leaf, and the
        // decorations hold still (no wand, ink, dust, walkers, embers or looping animations).
        const soft = isForced ? forced === 'soft' : !phone && !still && gpu !== 'hardware';
        quality = { lite, soft, phone, gpu, reason };
        document.documentElement.classList.toggle('quality-lite', lite);
        document.documentElement.classList.toggle('quality-soft', soft);
        // (Lite has no scene: the kept context goes.)
        if (lite && glCanvas) {
            glCanvas.keptContext.getExtension('WEBGL_lose_context')?.loseContext();
            glCanvas = null;
        }
        return quality;
    }

    // Effects that only decorate (the wand, sparks, ink, walkers, the raven's flight) are left
    // out for reduced motion and in soft quality.
    const calmEffects = () => prefersReducedMotion() || renderQuality().soft;
    const yieldToMain = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));

    async function copyText(text) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (error) {
            return false;
        }
    }

    Portfolio.util = {
        escapeHtml,
        safeUrl,
        linkAttributes,
        displayUrl,
        reducedMotionQuery,
        prefersReducedMotion,
        yieldToMain,
        copyText,
        renderQuality,
        takeGlCanvas: () => { const canvas = glCanvas; glCanvas = null; return canvas; },
        calmEffects
    };
})();
