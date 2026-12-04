// Boots the site: loads the profile and opens the book.
//
// URLs:  /                 the closed book
//        #about, #skills…   the book open at a chapter
//        #project/<id>      a project's pages (browser Back returns to the Quest Log)
(function () {
    'use strict';

    const Portfolio = window.Portfolio;
    const root = document.getElementById('book-view');

    function showLoadError() {
        root.innerHTML = `
            <div class="load-error">
                <p>The grimoire could not be opened.</p>
                <button type="button" class="seal-button">Try again</button>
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
        // (Kept on the namespace so the WebGL scene can follow and set the open page.)
        Portfolio.htmlBook = new Portfolio.Book(root, { profile });
        await Portfolio.htmlBook.start();
        showGpuNote();
        return Portfolio.htmlBook;
    }

    Portfolio.bookReady = start().catch(error => {
        console.error('Failed to open the grimoire:', error);
        showLoadError();
        return null;
    });
})();
