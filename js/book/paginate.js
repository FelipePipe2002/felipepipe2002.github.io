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

    // Avoid a lonely block on a chapter's last page: move blocks over from the page
    // before, as long as that page keeps at least two (one if it opens the chapter)
    // and everything still fits.
    function balanceEnding(chapterPages, body) {
        const count = chapterPages.length;
        if (count < 2) return;
        const last = chapterPages[count - 1];
        const previous = chapterPages[count - 2];
        const keep = count === 2 ? 1 : 2;
        while (last.length < 2 && previous.length > keep) {
            body.innerHTML = previous[previous.length - 1] + last.join('');
            if (overflows(body)) break;
            last.unshift(previous.pop());
        }
    }

    // Returns [{ chapterId, chapterTitle, quest, html, isChapterStart, overflows }]
    function paginate(container, chapters) {
        const { page, body } = createMeasurePage(container);
        const pages = [];

        for (const chapter of chapters) {
            const header = chapter.header ?? content.chapterHeader(chapter);
            // Measure with the same styles the real page will have.
            page.classList.toggle('page--quest', Boolean(chapter.quest));

            // Lay the blocks out page by page (each page = a list of block markup).
            const chapterPages = [[]];
            body.innerHTML = header;
            for (const block of chapter.blocks) {
                const markup = blockHtml(block);
                const current = chapterPages[chapterPages.length - 1];
                body.insertAdjacentHTML('beforeend', markup);
                if (overflows(body) && current.length) {
                    // Doesn't fit: it starts the next page (a continuation gets normal spacing there).
                    const fresh = blockHtml(typeof block === 'string' ? block : { html: block.html });
                    chapterPages.push([fresh]);
                    body.innerHTML = fresh;
                } else {
                    current.push(markup);
                }
            }
            balanceEnding(chapterPages, body);

            chapterPages.forEach((blocks, i) => {
                body.innerHTML = (i === 0 ? header : '') + blocks.join('');
                pages.push({
                    chapterId: chapter.id,
                    chapterTitle: chapter.title,
                    quest: Boolean(chapter.quest),
                    html: body.innerHTML,
                    isChapterStart: i === 0,
                    overflows: overflows(body)
                });
            });
        }

        page.remove();
        return pages;
    }

    window.Portfolio.paginate = paginate;
})();
