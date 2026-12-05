const renderSpellbook = require('./render-spellbook');
const renderNexus = require('./render-nexus');
const renderCharacter = require('./render-character');
const renderNotes = require('./render-notes');
const dieFaces = require('./codex-d20');
const { renderQuestLog, renderCaseStudy } = require('./render-quest-log');
const { journeyMilestones, renderJourney } = require('./render-journey');
const { skillFragment, technologyKey } = require('./codex-technologies');

// The generated section IDs also serve as the Codex's public fragment routes.
const sections = [
    ['nexus', 'Overview', '', ''],
    ['character', 'Character Sheet', 'About', 'M14 3c2.8 2 6 3 9 3v8c0 5-3.7 8.7-9 11-5.3-2.3-9-6-9-11V6c3 0 6.2-1 9-3Z M10 12a4 4 0 0 1 8 0 4 4 0 0 1-8 0Zm-2 7c1.6-3 10.4-3 12 0'],
    ['skills', 'Spellbook', 'Skills', 'M5 20 11 7l8 10 5-12M11 7l13-2M5 20l14-3 2 7M4 20h2m5-14v2m7 9h2m4-13v2m-4 18h2M6 6v4M4 8h4'],
    ['projects', 'Quest Log', 'Projects', 'M4 11h20v12H4zm-1 0 3-6h16l3 6M14 5v18M9 7v13m10-13v13m-3-7h-4v4h4zM7 23v2m14-2v2'],
    ['journey', 'The Journey', 'Experience', 'M14 2v24M2 14h24M14 4l3.5 6.5L24 14l-6.5 3.5L14 24l-3.5-6.5L4 14l6.5-3.5L14 4Zm3.5 6.5L11 13l-1 6 7.5-2.5 1-5'],
    ['notes', 'Author’s Notes', 'How I work', 'M6 23c5-1 8-1 14 0m-8-2h4M8 22c5-6 10-13 15-19M23 3c-11 1-16 7-12 15 7 1 12-5 12-15ZM14 13l4-1m-2-2 1-3'],
    ['contact', 'Send a Raven', 'Contact', 'M4 10h20v13H4zm0 1 10 8 10-8M4 22l7-6m13 6-7-6m-6-9 3-4 3 4M14 3v7']
].map(([id, title, description, path]) => ({ id, title, description, path }));

const icon = ({ path }) => `<svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">${path ? `<path d="${path}"/>` : dieFaces(14, 14, 6.3, false)}</svg>`;
const emblem = `<svg viewBox="0 0 46 46" width="46" height="46" aria-hidden="true" focusable="false" fill="none" stroke="currentColor">
    <circle cx="23" cy="23" r="18" stroke-width=".55"/><circle cx="23" cy="23" r="15.2" stroke-width=".65" stroke-dasharray="1 2"/>
    <g stroke-width=".72" stroke-linejoin="round">${dieFaces(23, 23, 7.2, false)}</g>
    <path d="M23 1v5m0 34v5M1 23h5m34 0h5" stroke-width="1.1"/>
</svg>`;

function webLink(value, label, escape, symbol = '') {
    if (!value) return '';
    try {
        const url = new URL(value);
        if (url.protocol === 'https:' || url.protocol === 'http:') {
            return `<a href="${escape(url.href)}">${symbol}${label}${symbol ? '' : ' <span aria-hidden="true">↗</span>'}</a>`;
        }
    } catch { /* An absent or invalid optional URL has no action. */ }
    return '';
}

module.exports = function renderCodex(profile, projects, { esc, indent, fonts, style, viewStyle, nexusStyle, script, spellbookScript, projectScript, paletteScript, nexusScript, journeyScript }) {
    const nav = sections.map(section => `<li>
    <a href="#${section.id}" data-codex-section="${section.id}" data-section-title="${esc(section.title)}" data-section-description="${esc(section.description)}">
        ${icon(section)}<span class="codex-nav-text"><span>${esc(section.title)}</span>${section.description ? `<small>${esc(section.description)}</small>` : ''}</span>
    </a>
</li>`).join('\n');
    const grimoire = '<a class="codex-return" href="./" data-grimoire-link>Return to the Grimoire</a>';
    const list = items => `<ul>${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`;
    const tags = labels => labels.length ? `<ul class="codex-tags" aria-label="Technologies">${labels.map(label => `<li>${esc(label)}</li>`).join('')}</ul>` : '';
    const projectHref = project => `#project-${esc(encodeURIComponent(project.id))}`;
    const skillHref = tag => `#${esc(encodeURIComponent(skillFragment(technologyKey(tag))))}`;
    const searchButton = '<button class="codex-search-launch" type="button" data-open-palette aria-keyshortcuts="Control+K Meta+K" title="Search portfolio" hidden><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg><span>Search portfolio</span></button>';
    const route = (id, heading, body, { topic = '', project = false } = {}) => {
        const tag = project ? 'article' : 'section';
        const titleId = `codex-title-${esc(id)}`;
        const header = `<header class="codex-view-header">
        ${project ? '<a class="codex-text-link" href="#projects" data-back-to-archive><span aria-hidden="true">←</span> Back to Quest Log</a>\n        ' : ''}${topic ? `<p class="codex-meta">${esc(topic)}</p>\n        ` : ''}<h1 id="${titleId}" tabindex="-1">${esc(heading)}</h1>
    </header>`;
        return `<${tag} id="${esc(id)}" class="codex-view" data-codex-view${project ? ' data-project-view' : ''} aria-labelledby="${titleId}">
${indent(typeof body === 'function' ? body(header) : `${header}\n${body}`, 4)}
</${tag}>`;
    };
    const { email, github, linkedin } = profile.contact || {};
    const profileSymbol = path => `<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
    const linkedinMark = profileSymbol('M20 2H4a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2ZM8.5 19H5.4V9.5h3.1V19ZM7 8.1A1.8 1.8 0 1 1 7 4.5a1.8 1.8 0 0 1 0 3.6ZM19 19h-3v-4.7c0-1.2 0-2.5-1.6-2.5S12.5 13 12.5 14.2V19h-3V9.5h2.9v1.3a3 3 0 0 1 2.7-1.5c3 0 3.9 1.6 3.9 4.3Z');
    const githubMark = profileSymbol('M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.86c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.82.09-.65.35-1.08.64-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85V21c0 .27.18.58.69.48A10 10 0 0 0 12 2Z');
    const contactLinks = [webLink(linkedin, 'LinkedIn', esc, linkedinMark), webLink(github, 'GitHub', esc, githubMark)].filter(Boolean).join('\n');
    const projectIds = new Set();
    for (const project of projects) {
        if (typeof project.id !== 'string' || !project.id || /[\s\x00-\x1f]/.test(project.id)
            || project.id !== project.id.toLowerCase() || projectIds.has(project.id)) {
            throw new Error(`Invalid or duplicate Codex project ID: ${project.id}`);
        }
        projectIds.add(project.id);
    }
    const projectViews = projects.map(project => route(`project-${project.id}`, project.name,
        header => renderCaseStudy(project, { esc, indent, webLink, skillHref }, header),
        { topic: project.context || project.codexMedia?.classification, project: true }));
    const milestones = journeyMilestones(profile, projects);

    const featuredIds = profile.featuredProjects ?? [];
    if (!Array.isArray(featuredIds) || new Set(featuredIds).size !== featuredIds.length) {
        throw new Error('The Codex featured projects must be a list of unique project IDs');
    }
    for (const id of featuredIds) {
        if (!projectIds.has(id)) throw new Error(`Unknown Codex featured project: ${id}`);
    }

    const nexus = renderNexus(profile, projects, milestones, { sections, icon, esc, projectHref, contactLinks });

    const workApproach = profile.notes.find(note => note.id === 'how-i-work');
    const notes = [workApproach, ...profile.notes.filter(note => note !== workApproach)].filter(Boolean);
    const character = renderCharacter(profile, { esc, icon, skillHref });
    const authorNotes = renderNotes(notes, esc);
    const contact = header => `<div class="codex-correspondence raven-stage">
        <div class="raven-details">
            ${header}
            ${email ? `<p><a class="raven-email" href="mailto:${esc(email)}" data-contact-email>${esc(email)}</a></p>
            <div data-contact-copy hidden>
                <button class="codex-button codex-button-primary raven-copy" type="button"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="8" y="8" width="11" height="12" rx="1"/><path d="M15 8V5H5v11h3"/></svg>Copy email address</button>
                <p class="codex-meta codex-copy-status" role="status"></p>
            </div>` : ''}${contactLinks ? `
            <nav class="codex-professional-links" aria-label="Professional profiles">${contactLinks}</nav>` : ''}
            ${grimoire}
        </div>
        <div class="raven-figure">
            <div class="raven-art">
                <img data-codex-art="assets/codex/raven-correspondence.webp" data-srcset="assets/codex/raven-correspondence-compact.webp 704w, assets/codex/raven-correspondence.webp 1024w" sizes="(max-width: 690px) min(92vw, 28rem), min(52vw, 43rem)" width="1024" height="768" alt="" decoding="async">
                <button type="button" class="raven-wax-control" data-raven-seal aria-pressed="false" aria-label="Highlight wax seal" title="Highlight wax seal" hidden></button>
            </div>
        </div>
    </div>`;

    const views = [
        nexus,
        route('character', 'Character Sheet', character),
        route('skills', 'Spellbook', renderSpellbook(profile.skills, projects, milestones.flatMap(group => group.entries), { esc, indent, projectHref })),
        route('projects', 'Quest Log', renderQuestLog(projects, { esc, indent, projectHref, tags })),
        route('journey', 'The Journey', renderJourney(milestones, { esc, indent, list, projectHref, skillHref })),
        route('notes', 'The Author’s Notes', authorNotes),
        route('contact', 'Send a Raven', contact),
        ...projectViews
    ];

    return `<!DOCTYPE html>
<!-- Generated from data/ by tools/build-static.js. -->
<html lang="en" class="codex-page">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="${esc(profile.headline)}">
    <meta name="theme-color" content="#0a0d12">
    <title>${esc(profile.name)} · The Adventurer’s Codex</title>
    <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="${fonts}">
    <link rel="stylesheet" href="${style}">
    <link rel="stylesheet" href="${nexusStyle}">
    <link rel="stylesheet" href="${viewStyle}">
    <script type="importmap">{"imports":{"./js/codex/projects.js":"./${projectScript}","./js/codex/skills.js":"./${spellbookScript}","./js/codex/palette.js":"./${paletteScript}","./js/codex/nexus.js":"./${nexusScript}","./js/codex/journey.js":"./${journeyScript}"}}</script>
    <script type="module" src="${script}"></script>
</head>
<body>
    <a class="codex-skip" href="#content">Skip to content</a>
    <div class="codex-shell">
        <header class="codex-masthead">
            <div class="codex-topbar">
                <a class="codex-brand" href="#nexus">
${indent(emblem, 20)}
                    <span>The Adventurer’s <strong>Codex</strong></span>
                </a>
                <nav class="codex-nav codex-tabs" id="codex-tabs" aria-label="Sections">
                    <ul>
${indent(nav, 24)}
                    </ul>
                    <span class="codex-tab-marker" aria-hidden="true"></span>
                </nav>
                <div class="codex-top-actions">
                    ${searchButton}
                    <a class="codex-return" href="./" data-grimoire-link aria-label="Return to the Grimoire">Grimoire</a>
                    <a class="codex-mobile-contact" href="#contact">Contact</a>
                    <details class="codex-sections" id="codex-sections">
                        <summary>Sections</summary>
                        <nav class="codex-nav" aria-label="Sections">
                            ${searchButton}
                            <ul>
${indent(nav, 32)}
                            </ul>
                            ${grimoire}
                        </nav>
                    </details>
                </div>
            </div>
        </header>
        <div class="codex-workspace">
            <main id="content" tabindex="-1">
${indent(views.join('\n'), 16)}
                <section class="codex-view" id="missing-project" aria-labelledby="missing-project-title" hidden>
                    <header class="codex-view-header"><h1 id="missing-project-title" tabindex="-1">Project unavailable</h1></header>
                    <p>This project link may have changed. Browse the Quest Log for current projects.</p>
                    <a class="codex-text-link" href="#projects">Back to Quest Log</a>
                </section>
            </main>
        </div>
    </div>
    <dialog class="codex-palette" id="codex-palette" aria-labelledby="codex-palette-title">
        <header><h2 id="codex-palette-title">Search portfolio</h2><button class="codex-button" type="button" data-close-palette>Close</button></header>
        <label for="codex-palette-query">Sections, projects, and technologies</label>
        <input class="codex-field" id="codex-palette-query" type="search" autocomplete="off" autofocus>
        <p class="codex-meta" role="status" data-palette-status></p>
        <ul aria-label="Search results" data-palette-results></ul>
    </dialog>
</body>
</html>
`;
};
