// Turns profile and project data into book content.
// Chapters are split into "blocks" so the paginator can flow them across pages.
(function () {
    'use strict';

    const { util, art, markdown } = window.Portfolio;
    const { escapeHtml: esc, safeUrl, linkAttributes, displayUrl } = util;

    // Each letter inks in one after another; words never break.
    function inkName(name) {
        let index = 0;
        return name.split(' ').map(word => `<span class="ink-word">${Array.from(word).map(char =>
            `<span class="ink-letter" style="--i:${index++}">${esc(char)}</span>`).join('')}</span>`).join(' ');
    }

    // Paragraph opening with an illuminated initial (screen readers still read the whole word).
    function illuminated(text, className = 'lead') {
        // Only a real word gets an initial ("C++20…" would split oddly).
        if (!/^[A-Za-z][A-Za-z]/.test(text)) return `<p class="${className}">${esc(text)}</p>`;
        const [first, ...rest] = Array.from(String(text));
        return `<p class="${className} has-drop-cap">${art.dropCap(esc(first))}<span class="visually-hidden">${esc(first)}</span>${esc(rest.join(''))}</p>`;
    }

    function link(label, url) {
        const href = safeUrl(url);
        return href ? `<a href="${esc(href)}"${linkAttributes(href)}>${label}</a>` : '';
    }

    function contactLinks(contact) {
        return [
            link('Email', `mailto:${contact.email}`),
            link('LinkedIn', contact.linkedin),
            link('GitHub', contact.github)
        ].filter(Boolean).join('<span class="dot" aria-hidden="true">&middot;</span>');
    }

    const corners = () => ['tl', 'tr', 'bl', 'br'].map(corner => art.flourish(`flourish flourish--${corner}`)).join('');

    // ---------- covers and front matter ----------

    function cover(profile) {
        return `
            <div class="cover">
                <div class="cover-grain" aria-hidden="true"></div>
                <span class="cover-hinge" aria-hidden="true"></span>
                <div class="cover-tooling" aria-hidden="true"><span class="cover-vine"></span>${corners()}</div>
                <span class="brass brass--top" aria-hidden="true"></span>
                <span class="brass brass--bottom" aria-hidden="true"></span>
                <div class="cover-content">
                    ${art.crest({ className: 'crest cover-crest' })}
                    <h1 class="cover-name"><span class="visually-hidden">${esc(profile.name)}</span><span aria-hidden="true">${inkName(profile.name)}</span></h1>
                    <div class="cover-rule" aria-hidden="true"><span>&#10070;</span></div>
                    <p class="cover-role">${esc(profile.role)}</p>
                    ${profile.motto ? `<p class="cover-motto">${esc(profile.motto)}</p>` : ''}
                </div>
                <button type="button" class="clasp" data-action="open" aria-label="Open the book">
                    <span class="clasp-strap"></span>
                    <span class="clasp-buckle"></span>
                </button>
            </div>`;
    }

    function backCover() {
        return `
            <div class="cover cover--back">
                <div class="cover-grain" aria-hidden="true"></div>
                <span class="cover-hinge" aria-hidden="true"></span>
                <div class="cover-tooling" aria-hidden="true"><span class="cover-vine"></span>${corners()}</div>
                <div class="cover-content">
                    ${art.crest({ className: 'crest back-crest' })}
                    <p class="back-finis">Finis</p>
                </div>
            </div>`;
    }

    function endpaper() {
        return '<div class="endpaper" aria-hidden="true"></div>';
    }

    function titlePage(profile) {
        return `
            <div class="title-page">
                <p class="title-eyebrow">The Grimoire of</p>
                <h2 class="title-name">${esc(profile.name)}</h2>
                <p class="title-role">${esc(profile.role)}</p>
                <p class="title-tagline">${esc(profile.tagline)}</p>
                ${art.crest({ className: 'crest title-crest' })}
                <p class="title-place">${esc(profile.location)}</p>
                <p class="title-links">${contactLinks(profile.contact)}</p>
                ${art.tailpiece()}
            </div>`;
    }

    function contentsPage(chapters, firstPageOf) {
        return `
            <nav class="contents" aria-label="Contents">
                ${art.headpiece()}
                <h2>Contents</h2>
                <ol>${chapters.filter(chapter => !chapter.quest).map(chapter => `
                    <li>
                        <a href="#${chapter.id}" data-goto-chapter="${chapter.id}">
                            <span class="contents-numeral">${chapter.numeral}</span>
                            <span class="contents-title">${esc(chapter.title)}</span>
                            <span class="contents-leader" aria-hidden="true"></span>
                            <span class="contents-page">${firstPageOf[chapter.id] ?? ''}</span>
                        </a>
                    </li>`).join('')}
                </ol>
                <a class="contents-cv-link" href="cv.html" data-plain-cv>Open the Codex</a>
                ${art.tailpiece()}
            </nav>`;
    }

    function chapterHeader(chapter) {
        return `
            <header class="chapter-header">
                ${art.headpiece()}
                <p class="chapter-numeral">Chapter ${chapter.numeral}</p>
                <h2>${esc(chapter.title)}</h2>
            </header>`;
    }

    // ---------- chapters ----------

    function entry(item) {
        return `
            <li class="entry">
                ${art.milestone()}
                <h4>${esc(item.title)}</h4>
                <p>${esc(item.organization)}</p>
                <p class="entry-period">${esc(item.period)}</p>
                ${item.details && item.details.length ? `<ul class="entry-details">${item.details.map(detail => `<li>${esc(detail)}</li>`).join('')}</ul>` : ''}
            </li>`;
    }

    const TILTS = [-1.1, 0.8, -0.5, 1.2, -0.85, 0.6, -1.3, 0.95];

    function questCard(project, index, total) {
        const live = safeUrl(project.liveUrl);
        // A scrap of paper pinned to the page: its own torn outline, tilt and markings.
        const paper = art.scrap(index + 1);
        const marks = ` quest--tone-${paper.tone}${paper.fold ? ` quest--fold-${paper.fold}` : ''}`;
        return `
            <div class="quest-sheet" style="--tilt:${TILTS[index % TILTS.length]}deg;--w:${paper.width}%;--shift:${paper.shift}em">
            <span class="quest-pin" aria-hidden="true"></span>
            <article class="quest${marks}" style="clip-path:${paper.clip}${paper.crease ? `;--crease:${paper.crease}%` : ''}">
                ${art.emblem(project.emblem, 'emblem quest-emblem')}
                <p class="quest-number">Quest ${index + 1} of ${total}</p>
                <h3>${esc(project.name)}</h3>
                ${project.context ? `<p class="quest-context">${esc(project.context)}</p>` : ''}
                <p class="quest-text">${esc(project.description)}</p>
                <div class="quest-actions">
                    <button type="button" class="seal-button" data-project-id="${esc(project.id)}">
                        ${art.waxSeal()}<span class="seal-label">View project</span>
                    </button>
                    ${live ? `<a class="quest-link" href="${esc(live)}"${linkAttributes(live)}>Live site &#8599;</a>` : ''}
                </div>
                ${paper.fold ? '<span class="quest-dogear" aria-hidden="true"></span>' : ''}
            </article>
            </div>`;
    }

    function buildChapters(profile, projects, readmes = {}) {
        const journeySection = (title, items) => items.map((item, i) =>
            `${i === 0 ? `<h3>${esc(title)}</h3>` : ''}<ol class="entries">${entry(item)}</ol>`);

        const chapters = [
            {
                id: 'about',
                numeral: 'I',
                title: 'Character Sheet',
                blocks: [
                    illuminated(profile.summary),
                    `<dl class="stats">
                        <div><dt>Class</dt><dd>${esc(profile.role)}</dd></div>
                        <div><dt>Training</dt><dd>${esc(profile.tagline)}</dd></div>
                        <div><dt>Home</dt><dd>${esc(profile.location)}</dd></div>
                        <div><dt>Tongues</dt><dd>${profile.languages.map(l => `${esc(l.name)} (${esc(l.level)})`).join(', ')}</dd></div>
                    </dl>`,
                    `<h3>Current quest</h3><p>${esc(profile.currentFocus)}</p>`,
                    `<h3>Interests</h3><ul class="bullets">${profile.interests.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`
                ]
            },
            {
                id: 'skills',
                numeral: 'II',
                title: 'Spellbook',
                blocks: profile.skills.map(group => `
                    <section class="skill-group">
                        <h3>${art.sigil(group.category)}<span>${esc(group.category)}</span></h3>
                        <ul>${group.items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>
                    </section>`)
            },
            {
                id: 'notes',
                numeral: 'III',
                title: 'Notes from the Author',
                blocks: profile.notes.map(note => `
                    <h3>${esc(note.title)}</h3>
                    <ul class="bullets">${note.items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`)
            },
            {
                id: 'projects',
                numeral: 'IV',
                title: 'Quest Log',
                blocks: projects.state === 'ready'
                    ? projects.list.map((project, i) => questCard(project, i, projects.list.length))
                    : [`<p class="quest-status">The quest log could not be read.
                        <button type="button" class="seal-button seal-button--plain" data-action="retry-projects"><span class="seal-label">Try again</span></button></p>`]
            },
            {
                id: 'journey',
                numeral: 'V',
                title: 'The Journey',
                blocks: [
                    ...journeySection('Experience', profile.experience),
                    ...journeySection('Education', profile.education)
                ]
            },
            {
                id: 'contact',
                numeral: 'VI',
                title: 'Send a Raven',
                blocks: [
                    illuminated('Looking for a backend or software developer? A raven always finds me.'),
                    `<p class="raven-email"><a href="mailto:${esc(profile.contact.email)}">${esc(profile.contact.email)}</a></p>`,
                    `<div class="raven-post">
                        <button type="button" class="raven-button" data-action="send-raven">
                            ${art.letter()}<span>Send a raven</span><span class="visually-hidden"> (copies the email address)</span>
                        </button>
                        <span class="copy-status" role="status"></span>
                    </div>`,
                    `<p class="contact-links">${contactLinks(profile.contact)}</p>`,
                    `<p class="contact-github">More builds on ${link(esc(displayUrl(profile.contact.github)), profile.contact.github)}</p>`
                ]
            }
        ];

        // Each quest's pages follow the Quest Log, in order.
        if (projects.state === 'ready') {
            const questLog = chapters.findIndex(chapter => chapter.id === 'projects');
            const quests = projects.list.map((project, i) => questChapter(project, i, projects.list, readmes[project.id]));
            chapters.splice(questLog + 1, 0, ...quests);
        }
        return chapters;
    }

    // ---------- quest pages (each project is a chapter of the book) ----------

    // Splits a README into page blocks: a heading stays with what follows it, and each list
    // item is its own block, so long lists flow onto the next page instead of scrolling.
    // The "Technologies" section is returned separately (shown as chips on the first page).
    function readmeBlocks(readmeText, basePath) {
        const template = document.createElement('template');
        template.innerHTML = markdown.parse(readmeText, { basePath });
        const nodes = Array.from(template.content.children).filter(node => !node.classList.contains('project-name'));

        let technologies = [];
        const techIndex = nodes.findIndex(node => node.tagName === 'H3' && /^technolog/i.test(node.textContent.trim()));
        if (techIndex !== -1) {
            let end = techIndex + 1;
            while (end < nodes.length && nodes[end].tagName !== 'H3') end++;
            technologies = nodes.slice(techIndex + 1, end).flatMap(node => Array.from(node.querySelectorAll('.inline-code'), code => code.textContent));
            nodes.splice(techIndex, end - techIndex);
        }

        const blocks = [];
        let heading = '';
        nodes.forEach(node => {
            if (node.tagName === 'H3') {
                heading += node.outerHTML;
                return;
            }
            if (node.classList.contains('md-list')) {
                const tag = node.tagName.toLowerCase();
                Array.from(node.children).forEach((item, i) => {
                    const start = tag === 'ol' && i ? ` start="${i + 1}"` : '';
                    blocks.push({ html: `${heading}<${tag} class="md-list"${start}>${item.outerHTML}</${tag}>`, tight: i > 0 });
                    heading = '';
                });
                return;
            }
            blocks.push({ html: heading + node.outerHTML });
            heading = '';
        });
        if (heading) blocks.push({ html: heading });
        return { blocks, technologies };
    }

    function questChapter(project, index, list, readmeText) {
        const total = list.length;
        const readme = typeof readmeText === 'string'
            ? readmeBlocks(readmeText, project.basePath)
            : { blocks: [{ html: '<p class="quest-status">This scroll is sealed for now. Please try again later.</p>' }], technologies: [] };

        const links = [
            { label: 'Live site', url: safeUrl(project.liveUrl) },
            { label: 'Repository', url: safeUrl(project.repoUrl) }
        ].filter(item => item.url).map(item =>
            `<a href="${esc(item.url)}"${linkAttributes(item.url)}>${item.label} &#8599;</a>`).join('');

        const intro = [
            illuminated(project.description),
            links ? `<p class="project-links">${links}</p>` : '',
            readme.technologies.length
                ? `<div class="project-tech"><h3>Spell components</h3><ul class="tech-chips">${readme.technologies.map(name => `<li>${esc(name)}</li>`).join('')}</ul></div>`
                : '',
            `<div class="quest-divider" aria-hidden="true">${art.tailpiece()}</div>`
        ].filter(Boolean);

        return {
            id: `project/${project.id}`,
            quest: true,
            project,
            title: project.name,
            header: `
                <header class="quest-header">
                    ${art.emblem(project.emblem, 'emblem project-emblem')}
                    <p class="chapter-numeral">Quest ${index + 1} of ${total}</p>
                    <h2 class="project-title">${esc(project.name)}</h2>
                    ${project.context ? `<p class="quest-context">${esc(project.context)}</p>` : ''}
                </header>`,
            blocks: [...intro, ...readme.blocks]
        };
    }

    // Last page: the colophon, with a way back to the beginning.
    function colophon(profile, rolledTen) {
        return `
            <div class="colophon">
                ${art.headpiece()}
                <p class="colophon-finis">Finis</p>
                <p>Here ends the Grimoire of ${esc(profile.name)}.</p>
                <p class="colophon-small">Thank you for reading. Set in EB Garamond and Cinzel, bound by hand in ${esc(profile.location.split(',')[0])}.</p>
                <p class="colophon-achievement${rolledTen ? '' : ' is-locked'}">Thou hast rolled ten times</p>
                <p class="colophon-actions">
                    <a href="#contact" data-goto-chapter="contact">Send a raven</a>
                    <span class="dot" aria-hidden="true">&middot;</span>
                    <button type="button" data-action="restart">Close the book</button>
                </p>
                ${art.tailpiece()}
            </div>`;
    }

    window.Portfolio.content = {
        cover,
        backCover,
        endpaper,
        titlePage,
        contentsPage,
        chapterHeader,
        buildChapters,
        colophon
    };
})();
