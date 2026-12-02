// Flows chapter blocks onto fixed-size pages by measuring them in a hidden page.
// A chapter always starts on a new page. A block that is taller than a whole page
// keeps its own page and scrolls inside it (never clipped).
(function () {
    'use strict';

    const { content } = window.Portfolio;

    function createMeasurePage(container) {
        const page = document.createElement('div');
        // page--right gives it the same spine-side padding as real pages (left pages mirror it).
        page.className = 'page page--right page--measure';
        page.setAttribute('aria-hidden', 'true');
        page.innerHTML = `
            <div class="page-inner">
                <div class="page-running">Measure</div>
                <div class="page-body"></div>
                <div class="page-folio">0</div>
            </div>`;
        container.appendChild(page);
        return { page, body: page.querySelector('.page-body') };
    }

    function overflows(body) {
        return body.scrollHeight > body.clientHeight + 1;
    }

    // Blocks are HTML strings, or { html, tight } for a block that continues the previous one
    // (e.g. the next item of a list) and sits closer to it.
    const blockHtml = block => {
        const { html, tight } = typeof block === 'string' ? { html: block, tight: false } : block;
        return `<div class="block${tight ? ' block--tight' : ''}">${html}</div>`;
    };

    // Returns [{ chapterId, chapterTitle, quest, html, isChapterStart, overflows }]
    function paginate(container, chapters) {
        const { page, body } = createMeasurePage(container);
        const pages = [];

        for (const chapter of chapters) {
            let blocks = 0;
            let isChapterStart = true;
            const header = chapter.header ?? content.chapterHeader(chapter);
            // Measure with the same styles the real page will have.
            page.classList.toggle('page--quest', Boolean(chapter.quest));

            const flush = () => {
                pages.push({ chapterId: chapter.id, chapterTitle: chapter.title, quest: Boolean(chapter.quest), html: body.innerHTML, isChapterStart, overflows: overflows(body) });
                isChapterStart = false;
                blocks = 0;
                body.innerHTML = '';
            };

            body.innerHTML = header;
            for (const block of chapter.blocks) {
                body.insertAdjacentHTML('beforeend', blockHtml(block));
                if (overflows(body) && blocks) {
                    body.lastElementChild.remove();
                    flush();
                    // A continuation block that starts a new page gets normal spacing.
                    body.insertAdjacentHTML('beforeend', blockHtml(typeof block === 'string' ? block : { html: block.html }));
                }
                blocks++;
            }
            flush();
        }

        page.remove();
        return pages;
    }

    window.Portfolio.paginate = paginate;
})();
