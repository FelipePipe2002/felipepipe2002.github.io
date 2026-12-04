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

    // Test whole pages instead of forcing layout after each appended block. A prefix that
    // fits keeps fitting when we remove blocks from its end, so only a split needs a search.
    function flowBlocks(body, header, blocks) {
        const markup = blocks.map(blockHtml);
        const pages = [];
        let start = 0;
        do {
            if (start && typeof blocks[start] !== 'string') markup[start] = blockHtml({ html: blocks[start].html });
            const prefix = start ? '' : header;
            const fits = end => {
                body.innerHTML = prefix + markup.slice(start, end).join('');
                return !overflows(body);
            };
            let end = markup.length;
            if (!fits(end) && end > start + 1) {
                let lo = start + 1;
                let hi = end;
                while (hi - lo > 1) {
                    const mid = Math.floor((lo + hi) / 2);
                    if (fits(mid)) lo = mid;
                    else hi = mid;
                }
                end = lo;
            }
            pages.push(markup.slice(start, end));
            start = end;
        } while (start < markup.length);
        return pages;
    }

    // Yields one chapter's pages at a time.
    function* paginate(container, chapters) {
        const { page, body } = createMeasurePage(container);

        try {
            for (const chapter of chapters) {
                const header = chapter.header ?? content.chapterHeader(chapter);
                // Measure with the same styles the real page will have.
                page.classList.toggle('page--quest', Boolean(chapter.quest));

                // Lay the blocks out page by page (each page = a list of block markup).
                const chapterPages = flowBlocks(body, header, chapter.blocks);
                balanceEnding(chapterPages, body);

                yield chapterPages.map((blocks, i) => {
                    body.innerHTML = (i === 0 ? header : '') + blocks.join('');
                    return {
                        chapterId: chapter.id,
                        chapterTitle: chapter.title,
                        quest: Boolean(chapter.quest),
                        html: body.innerHTML,
                        isChapterStart: i === 0,
                        overflows: overflows(body)
                    };
                });
            }
        } finally {
            page.remove();
        }
    }

    window.Portfolio.paginate = paginate;
})();
