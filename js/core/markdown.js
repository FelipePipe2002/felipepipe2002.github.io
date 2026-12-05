// Small Markdown renderer for project READMEs.
//
// Supported: # / ## / ### headings, paragraphs, `-` `*` `+` bullet lists,
// numbered lists, horizontal rules (---), **bold**, *italic*, `inline code`,
// [links](url), ![images](url) and bare http(s) URLs.
// Everything else is shown as plain (escaped) text.
(function () {
    'use strict';

    const commonJs = typeof module === 'object' && module.exports;
    const { escapeHtml, safeUrl, linkAttributes } = commonJs ? require('./util') : window.Portfolio.util;

    const HEADING = /^(#{1,6})\s+(.*?)\s*#*$/;
    const BULLET = /^\s*[-*+]\s+(.*)$/;
    const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;
    const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
    const CONTINUATION = /^\s{2,}\S/;

    // Bold and italic on text that is already escaped.
    function emphasis(text) {
        return text
            .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '<strong>$1</strong>')
            .replace(/(^|[^*\w])\*(?=\S)(.+?)(?<=\S)\*(?!\*)/g, '$1<em>$2</em>');
    }

    function inline(text, basePath) {
        // Code spans, links and images are swapped for placeholders first,
        // so emphasis can never reach into them.
        const stash = [];
        const keep = html => `\u0000${stash.push(html) - 1}\u0000`;

        let out = String(text)
            .replace(/`([^`]+)`/g, (_, code) => keep(`<code class="inline-code">${escapeHtml(code)}</code>`))
            .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (match, alt, url) => {
                const src = safeUrl(url, basePath);
                return src ? keep(`<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" class="md-image" loading="lazy">`) : match;
            })
            .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, url) => {
                const href = safeUrl(url, basePath);
                return href ? keep(`<a href="${escapeHtml(href)}" class="md-link"${linkAttributes(href)}>${emphasis(escapeHtml(label))}</a>`) : match;
            })
            .replace(/https?:\/\/[^\s<>"')]+[^\s<>"').,;:!?]/g, url =>
                keep(`<a href="${escapeHtml(url)}" class="md-link"${linkAttributes(url)}>${escapeHtml(url)}</a>`));

        out = emphasis(escapeHtml(out));
        return out.replace(/\u0000(\d+)\u0000/g, (_, index) => stash[Number(index)]);
    }

    const bookHeading = (level, content) => level === 1 ? `<h2 class="project-name">${content}</h2>` : `<h3>${content}</h3>`;

    function parse(markdown, { basePath = '', renderHeading = bookHeading } = {}) {
        if (!markdown) return '';

        const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n');
        const html = [];
        let paragraph = [];
        let list = null; // { tag: 'ul' | 'ol', items: [] }

        const flushParagraph = () => {
            if (!paragraph.length) return;
            html.push(`<p>${paragraph.map(line => inline(line, basePath)).join('<br>')}</p>`);
            paragraph = [];
        };

        const flushList = () => {
            if (!list) return;
            const items = list.items.map(item => `<li>${inline(item, basePath)}</li>`).join('');
            html.push(`<${list.tag} class="md-list">${items}</${list.tag}>`);
            list = null;
        };

        const addListItem = (tag, text) => {
            flushParagraph();
            if (list && list.tag !== tag) flushList();
            if (!list) list = { tag, items: [] };
            list.items.push(text);
        };

        for (const line of lines) {
            if (!line.trim()) {
                flushParagraph();
                continue;
            }

            if (RULE.test(line)) {
                flushParagraph();
                flushList();
                html.push('<hr class="md-rule">');
                continue;
            }

            const heading = line.match(HEADING);
            if (heading) {
                flushParagraph();
                flushList();
                const content = inline(heading[2], basePath);
                html.push(renderHeading(heading[1].length, content));
                continue;
            }

            const bullet = line.match(BULLET);
            if (bullet) {
                addListItem('ul', bullet[1]);
                continue;
            }

            const numbered = line.match(NUMBERED);
            if (numbered) {
                addListItem('ol', numbered[1]);
                continue;
            }

            if (list && !paragraph.length && CONTINUATION.test(line)) {
                list.items[list.items.length - 1] += ` ${line.trim()}`;
                continue;
            }

            flushList();
            paragraph.push(line.trim());
        }

        flushParagraph();
        flushList();
        return html.join('\n');
    }

    if (commonJs) module.exports = { parse };
    else window.Portfolio.markdown = { parse };
})();
