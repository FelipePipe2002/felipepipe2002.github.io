// Boots the site: loads the profile and opens the book.
//
// URLs:  /                 the closed book
//        #about, #skills…   the book open at a chapter
//        #project/<id>      a project's pages (browser Back returns to the Quest Log)
(function () {
    'use strict';

    const Portfolio = window.Portfolio;
    const root = document.getElementById('book-view');
    const bookExit = Portfolio.bookExit = new AbortController();

    Portfolio.openPlainCV = async scroll => {
        if (Portfolio.leavingForCV) return;
        Portfolio.leavingForCV = true;
        const cv = new URL('cv.html', document.baseURI);
        const html = Portfolio.htmlBook;
        if (!location.hash && html?.layout) {
            const current = html.visiblePages(html.spread).map(index => html.pages[index]);
            const front = current.find(page => page?.kind === 'contents' || page?.kind === 'title');
            if (front) history.replaceState(history.state, '', `#${front.kind}`);
        }
        try { sessionStorage.setItem('grimoire-cv-return', location.pathname + location.search + location.hash); } catch { /* storage unavailable */ }

        try {
            if (scroll && !Portfolio.util.calmEffects()) await Portfolio.motion.unfurlToCV(scroll);
        } finally {
            Portfolio.htmlBook?.cancelFlights();
            Portfolio.walkers.track(new Set());
            const waitingCanvas = Portfolio.util.takeGlCanvas();
            waitingCanvas?.keptContext?.getExtension('WEBGL_lose_context')?.loseContext();
            bookExit.abort();
            location.assign(cv.href);
        }
    };

    document.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        if (!event.target.closest?.('a[data-plain-cv]')) return;
        event.preventDefault();
        Portfolio.openPlainCV();
    });
    // Back can restore the old document from memory after its graphics context was released.
    window.addEventListener('pageshow', event => {
        if (event.persisted && bookExit.signal.aborted) location.reload();
    });

    function showLoadError() {
        root.innerHTML = `
            <div class="load-error">
                <p>The grimoire could not be opened.</p>
                <button type="button" class="seal-button">Try again</button>
                <a href="cv.html" data-plain-cv>Open the Codex</a>
            </div>`;
        root.querySelector('button').addEventListener('click', () => location.reload());
        document.body.classList.add('is-ready');
    }

    // On a desktop whose browser draws without the graphics card, the book runs in its lighter
    // mode; a small note says how to get the full one. Closing it hides it for good.
    const GPU_NOTE_KEY = 'grimoire-gpu-note-closed';
    function showGpuNote() {
        const quality = Portfolio.util.renderQuality();
        if (quality.reason !== 'no-gpu') return;
        try { if (localStorage.getItem(GPU_NOTE_KEY)) return; } catch (error) { /* storage unavailable: show it */ }
        const note = document.createElement('aside');
        note.className = 'gpu-note';
        note.setAttribute('role', 'note');
        note.innerHTML = `
            <p><strong>You're seeing the lighter book.</strong> Your browser is drawing without the graphics card.
            For the full experience, turn on <em>graphics</em> (or <em>hardware</em>) <em>acceleration</em> in its settings
            (usually under System), relaunch it and reload this page.</p>
            <button type="button" class="gpu-note-close" aria-label="Close this note">&times;</button>`;
        note.querySelector('button').addEventListener('click', () => {
            note.remove();
            try { localStorage.setItem(GPU_NOTE_KEY, '1'); } catch (error) { /* ignore */ }
        });
        document.body.appendChild(note);
    }

    async function start() {
        Portfolio.createEmbers(document.getElementById('ember-field'));
        const profile = await Portfolio.data.loadProfile();
        if (bookExit.signal.aborted) return null;
        // (Kept on the namespace so the WebGL scene can follow and set the open page.)
        Portfolio.htmlBook = new Portfolio.Book(root, { profile });
        await Portfolio.htmlBook.start();
        if (bookExit.signal.aborted) return null;
        showGpuNote();
        return Portfolio.htmlBook;
    }

    Portfolio.bookReady = start().catch(error => {
        console.error('Failed to open the grimoire:', error);
        showLoadError();
        return null;
    });
})();
