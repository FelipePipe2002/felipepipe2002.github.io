// Shared helpers. Every script attaches to the single `window.Portfolio` namespace.
(function () {
    'use strict';

    const Portfolio = (window.Portfolio = window.Portfolio || {});

    const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

    function escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => HTML_ESCAPES[char]);
    }

    // Returns a URL that is safe to put in href/src, or '' when it isn't.
    // Relative paths are resolved against `basePath` (e.g. a project folder).
    function safeUrl(url, basePath = '') {
        const value = String(url ?? '').trim();
        if (!value) return '';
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

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    function prefersReducedMotion() {
        return reducedMotionQuery.matches;
    }

    function nextFrame() {
        return new Promise(resolve => requestAnimationFrame(resolve));
    }

    // How richly this browser can draw the book, decided once at start-up:
    // - full: a desktop whose browser draws with the graphics card;
    // - lite: phones and tablets, and desktops where the browser draws without the graphics
    //   card (hardware acceleration off or blocked: WebGL reports a "major performance caveat"),
    //   and anyone who prefers reduced motion (the HTML book then switches pages without turning).
    //   Lite keeps the book and its background but turns pages as single rigid sheets.
    // `?quality=lite` or `?quality=full` forces one (for testing).
    let quality = null;
    function hasWebGL(options) {
        try {
            const canvas = document.createElement('canvas');
            const gl = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);
            gl?.getExtension('WEBGL_lose_context')?.loseContext();
            return !!gl;
        } catch (error) {
            return false;
        }
    }
    function renderQuality() {
        if (quality) return quality;
        const forced = new URLSearchParams(window.location.search).get('quality');
        const phone = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
        const gpu = hasWebGL({ failIfMajorPerformanceCaveat: true }) ? 'hardware' : hasWebGL() ? 'software' : 'none';
        const still = prefersReducedMotion();
        const lite = forced === 'lite' || forced === 'full' ? forced === 'lite' : phone || still || gpu !== 'hardware';
        const reason = forced === 'lite' || forced === 'full' ? 'forced' : phone ? 'phone' : still ? 'reduced-motion' : gpu !== 'hardware' ? 'no-gpu' : null;
        quality = { lite, phone, gpu, reason };
        document.documentElement.classList.toggle('quality-lite', lite);
        return quality;
    }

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
        isExternalUrl,
        linkAttributes,
        displayUrl,
        reducedMotionQuery,
        prefersReducedMotion,
        nextFrame,
        copyText,
        renderQuality
    };
})();
