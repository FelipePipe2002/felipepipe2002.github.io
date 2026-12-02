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
        copyText
    };
})();
