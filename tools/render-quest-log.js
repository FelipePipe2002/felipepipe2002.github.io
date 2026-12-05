const { parse } = require('../js/core/markdown');
const { projectTechnologyIndex, technologyKey } = require('./codex-technologies');
const dieFaces = require('./codex-d20');

const marks = {
    staff: 'M14 3v22M8 11h12M14 2l4 5-4 4-4-4zM11 21h6',
    fortress: 'M5 23V9h4v4h3V9h4v4h3V9h4v14zm7 0v-5h4v5M9 15v3m10-3v3',
    anchor: 'M14 8v15m-5-9h10M5 16c0 5 3 8 9 9 6-1 9-4 9-9M4 18l1-3 3 1m16 2-1-3-3 1M14 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z',
    purse: 'M10 9h8l4 4v9l-3 2H9l-3-2v-9Zm0 0-2-4h12l-2 4m-4 5-3 3 3 3 3-3z',
    orb: 'M14 4v20M4 14h20m-16-6 12 12m0-12L8 20m6-16a10 10 0 1 1 0 20 10 10 0 0 1 0-20Z',
    tablet: 'M5 4h18v20H5zM12 9l-4 5 4 5m4-10 4 5-4 5',
    lantern: 'M11 6a3 3 0 1 1 6 0H11Zm-3 4h12l2 4-3 9H9l-3-9Zm6 4v5m-4 5h8'
};
function mark(emblem) {
    const shape = emblem === 'd20' ? dieFaces(14, 14, 6, false)
        : `<path d="${marks[emblem] || 'M6 4h16v20H6zM9 9h10m-10 5h10m-10 5h10'}"/>`;
    return `<svg class="quest-mark" viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${shape}</svg>`;
}

function caseStudyMarkdown(project, makeHeading) {
    // The project title already appears above the case study.
    const readme = (project.readme || '').trimStart().replace(/^#[ \t]+[^\r\n]*(?:\r\n?|\n|$)/, '');
    let previous = 1;
    return parse(readme, {
        basePath: project.basePath,
        renderHeading(level, content) {
            const heading = Math.min(Math.max(2, level), previous + 1);
            previous = heading;
            return makeHeading ? makeHeading(heading, content) : `<h${heading}>${content}</h${heading}>`;
        }
    });
}

function projectArt(project, esc, kind) {
    const media = project.codexMedia;
    if (!project.artwork) return '';
    const format = media.icon ? 'icon' : 'image';
    const dimensions = media.icon ? 'width="240" height="240"' : 'width="1120" height="480"';
    return `<figure class="quest-plate quest-plate-${kind} quest-plate-${format}">
        <div class="quest-art-window"><img src="${esc(project.artwork)}" ${dimensions} alt="" decoding="async" loading="lazy"></div>
        <figcaption>${esc(media.caption)}</figcaption>
    </figure>`;
}

function technicalPlate(project, esc) {
    const media = project.codexMedia;
    if (media?.terminal) {
        const { caption, lines } = media.terminal;
        return `<figure class="quest-plate quest-plate-terminal">
        <pre><code>${lines.map(esc).join('&#10;')}</code></pre>
        <figcaption>${esc(caption)}</figcaption>
    </figure>`;
    }
    if (!media?.flow && !media?.modules) return '';
    const list = (items, tag) => `<${tag}>${items.map(([title, detail]) =>
        `<li><span>${esc(title)}</span><strong>${esc(detail)}</strong></li>`
    ).join('')}</${tag}>`;
    return `<figure class="quest-plate quest-plate-${media.flow ? 'flow' : 'modules'}">
        ${media.flow ? list(media.flow, 'ol') : list(media.modules, 'ul')}
        <figcaption>${esc(media.technicalCaption || media.caption)}</figcaption>
    </figure>`;
}

function renderCaseStudy(project, { esc, indent, webLink, skillHref }, heading = '') {
    const actions = [webLink(project.liveUrl, 'Live project', esc), webLink(project.repoUrl, 'Source repository', esc)]
        .filter(Boolean).join('\n');
    const actionUrls = [project.liveUrl, project.repoUrl].filter(Boolean).map(esc);
    const headings = [];
    const slugs = new Map();
    const article = caseStudyMarkdown(project, (level, content) => {
        if (level > 2) return `<h${level}>${content}</h${level}>`;
        const slug = content.replace(/<[^>]*>|&\w+;/g, ' ').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
        const count = (slugs.get(slug) || 0) + 1;
        slugs.set(slug, count);
        const id = `case-section-${project.id}-${slug}${count > 1 ? `-${count}` : ''}`;
        headings.push({ id, label: content.replace(/<\/?a\b[^>]*>/g, ''), slug });
        return `<h2 id="${esc(id)}" tabindex="-1" data-codex-anchor>${content}</h2>`;
    });
    const technologies = project.technologies || [];
    const core = project.codexMedia?.core?.length ? project.codexMedia.core : technologies.slice(0, 4);
    const otherTechnologies = technologies.filter(label => !core.includes(label));
    const technologyItems = labels => labels.map(label => `<li><a href="${skillHref(label)}">${esc(label)}</a></li>`).join('');
    const technologyLinks = technologies.length ? `<nav class="quest-dossier-tech" aria-label="Related technologies">
        <ul class="codex-tags codex-linked-tags">${technologyItems(core)}</ul>${otherTechnologies.length ? `
        <details><summary>More technologies</summary><ul>${technologyItems(otherTechnologies)}</ul></details>` : ''}
    </nav>` : '';
    const summary = `<p class="codex-lead">${esc(project.description)}</p>`;
    const media = projectArt(project, esc, 'dossier');
    const diagram = technicalPlate(project, esc);
    if (!heading && !article && !media && !project.status && !actions && !technologyLinks && !diagram) return summary;
    const overviewId = `case-overview-${project.id}`;
    const techIndex = headings.findIndex(({ slug }) => slug === 'architecture');
    const diagramAt = techIndex < 0 ? headings.findIndex(({ slug }) => slug === 'technical-implementation') : techIndex;
    const blocks = article ? article.split(/(?=<h2 id="case-section-)/) : [];
    const introduction = blocks[0] && !blocks[0].startsWith('<h2') ? blocks.shift() : '';
    const hasOverview = headings.some(({ slug }) => slug === 'overview');
    const overviewLabel = hasOverview ? 'Introduction' : 'Overview';
    const overview = introduction || (diagram && diagramAt < 0) ? `<section class="quest-chapter">
        <h2 id="${esc(overviewId)}" tabindex="-1" data-codex-anchor>${overviewLabel}</h2>
        ${introduction}${diagram && diagramAt < 0 ? `
        ${diagram}` : ''}
    </section>` : '';
    const moved = [];
    const links = overview ? [{ id: overviewId, label: overviewLabel }] : [];
    if (!overview && !hasOverview) moved.push(overviewId);
    const chapters = blocks.flatMap((block, i) => {
        const heading = headings[i];
        const soleLink = heading.slug === 'links' && block.match(
            /^<h2[^>]*>Links<\/h2>\s*<ul[^>]*><li>(?:Live site: )?<a href="([^"]+)"[^>]*>[^<]+<\/a><\/li><\/ul>\s*$/
        );
        if (soleLink && actionUrls.includes(soleLink[1])) {
            moved.push(heading.id);
            return [];
        }
        links.push(heading);
        return `<section class="quest-chapter" data-case-topic="${esc(heading.slug)}">
            ${block}${i === diagramAt ? diagram : ''}
        </section>`;
    });
    const contents = links.length ? `<nav class="quest-case-index" aria-label="Case study sections">
        <h2>Contents</h2><ul>${links.map(({ id, label }) => `<li><a href="#${esc(encodeURIComponent(id))}" data-codex-anchor-link>${label}</a></li>`).join('')}</ul>
    </nav>` : '';
    const movedAnchors = moved.map(id => `<span class="quest-legacy-anchor" id="${esc(id)}" tabindex="-1" data-codex-anchor></span>`).join('');
    return `<div class="quest-dossier-head">
        <div>
            ${movedAnchors}${heading}
            ${summary}${project.status ? `
            <p class="codex-meta">${esc(project.status)}</p>` : ''}${actions ? `
            <div class="quest-dossier-actions">${actions}</div>` : ''}${technologyLinks ? `
            ${technologyLinks}` : ''}
        </div>${media ? `
        ${media}` : ''}
    </div>${article || diagram ? `
    <div class="quest-dossier-body">
        ${contents}
        <div class="codex-case-study">
${indent([overview, ...chapters].filter(Boolean).join('\n'), 12)}
        </div>
    </div>
    <a class="codex-text-link codex-case-return" href="#projects" data-back-to-archive>Back to Quest Log</a>` : ''}`;
}

function renderQuestLog(projects, { esc, indent, projectHref, tags }) {
    const index = projectTechnologyIndex(projects);
    const options = [...index].map(([key, evidence]) => {
        const labels = evidence.flatMap(entry => entry.labels);
        const label = labels.find(text => text.trim().toLowerCase() === key) || labels[0];
        return { key, label };
    }).sort((a, b) => a.label.localeCompare(b.label, 'en'));
    const rows = projects.map(project => `<li data-project-row data-technology-labels="${esc(project.technologies.join(' '))}" data-technology-keys="${esc(JSON.stringify([...new Set(project.technologies.map(technologyKey))]))}">
    <button class="codex-preview-select" data-select-preview type="button" aria-controls="codex-project-preview" aria-pressed="false" hidden>
        ${mark(project.emblem)}<span>${esc(project.name)}</span>${project.context ? `
        <small>${esc(project.context)}</small>` : ''}
    </button>
    <a class="codex-index-link" id="open-project-${esc(project.id)}" href="${projectHref(project)}" aria-label="Open ${esc(project.name)}">
        ${mark(project.emblem)}<span class="codex-index-name" data-project-name>${esc(project.name)}</span><span class="codex-index-open" aria-hidden="true">›</span>
    </a>${project.context ? `
    <p class="codex-meta codex-index-context">${esc(project.context)}</p>` : ''}
    <p class="codex-index-summary" data-project-summary>${esc(project.description)}</p>
    <template data-project-preview>
        ${projectArt(project, esc, 'preview')}
        <div class="codex-preview-copy">${project.context || project.codexMedia?.classification ? `
            <p class="codex-meta">${[project.codexMedia?.classification, project.context].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
            <h2>${esc(project.name)}</h2>
            <p>${esc(project.description)}</p>${project.status ? `
            <p class="codex-meta">${esc(project.status)}</p>` : ''}
            ${tags(project.codexMedia?.core?.length ? project.codexMedia.core : project.technologies.slice(0, 4))}
            <div class="quest-preview-action"><a class="codex-button codex-button-primary" href="${projectHref(project)}">View Project <span aria-hidden="true">→</span></a></div>
        </div>
    </template>
</li>`).join('\n');

    return `<div class="codex-archive" data-quest-log>
    <div class="codex-archive-index">
        <form class="codex-project-filters" data-project-filters hidden>
            <label>Search projects<input class="codex-field" type="search" name="project-search"></label>
            <label>Technology<select class="codex-field" name="project-technology">
                <option value="">All technologies</option>
${indent(options.map(({ key, label }) => `<option value="${esc(key)}">${esc(label)}</option>`).join('\n'), 16)}
            </select></label>
            <p class="codex-meta" data-project-results role="status"></p>
            <button type="reset" class="codex-filter-reset">Clear filters</button>
        </form>
        <label class="quest-mobile-picker" data-mobile-project-picker hidden>Preview a project <select class="codex-field"></select></label>
        <div data-mobile-project-stage></div>
        <div class="quest-index-frame">
            <ul class="codex-project-index" aria-label="Project archive">
${indent(rows, 16)}
            </ul>
            <span class="quest-archive-marker" aria-hidden="true"></span>
        </div>
    </div>
    <section class="codex-project-preview" id="codex-project-preview" aria-label="Selected project" hidden></section>
</div>`;
}

module.exports = { caseStudyMarkdown, renderCaseStudy, renderQuestLog };
