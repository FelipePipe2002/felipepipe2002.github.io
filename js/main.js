// Boots the site: loads the profile and opens the book.
//
// URLs:  /                 the closed book
//        #about, #skills…   the book open at a chapter
//        #project/<id>      a project's pages (Back or Esc returns to the Quest Log)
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

    async function start() {
        Portfolio.createEmbers(document.getElementById('ember-field'));
        let profile;
        try {
            profile = await Portfolio.data.loadProfile();
        } catch (error) {
            console.error('Failed to load profile:', error);
            showLoadError();
            return;
        }
        await new Portfolio.Book(root, { profile }).start();
    }

    start();
})();
