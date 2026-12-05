const { profileSkillKey, skillFragment, projectTechnologyIndex } = require('./codex-technologies');

// These are decorative star patterns. The points are independent of the skill records.
const skies = [
    { path: 'M17 49 47 15 81 38 113 12 143 43M47 15 55 51', stars: [[17,49],[47,15],[81,38],[113,12],[143,43],[55,51]] },
    { path: 'M27 38 51 14 88 18 113 47 71 56ZM51 14 71 56', stars: [[27,38],[51,14],[88,18],[113,47],[71,56]] },
    { path: 'M37 45 65 21 101 35 130 13M65 21 73 53', stars: [[37,45],[65,21],[101,35],[130,13],[73,53]] },
    { path: 'M63 35 83 21 101 34 81 51Z', stars: [[63,35],[83,21],[101,34],[81,51]] }
];
const chartPositions = [
    [[18, 56], [34, 23], [51, 63], [70, 23], [83, 68]],
    [[19, 51], [50, 23], [81, 58]],
    [[28, 26], [70, 63]],
    [[50, 44]]
];

function starFigure(index) {
    const { path, stars } = skies[index % skies.length];
    return '<svg class="spell-chart-mark" viewBox="0 0 160 68" aria-hidden="true" focusable="false">' +
        '<path class="spell-chart-line" pathLength="1" d="' + path + '"/>' +
        stars.map(([x, y], i) => '<path class="spell-chart-star" transform="translate(' + x + ' ' + y + ')" d="' +
            (i === 1 ? 'M0-6 1.5-1.5 6 0 1.5 1.5 0 6-1.5 1.5-6 0-1.5-1.5Z' : 'M0-2.5 2.5 0 0 2.5-2.5 0Z') +
            '"/>').join('') + '</svg>';
}

module.exports = function renderSpellbook(skills, projects, milestones, { esc, indent, projectHref }) {
    const index = projectTechnologyIndex(projects);
    const groups = skills.map(group => ({
        name: group.category,
        entries: group.items.map(label => ({ label, key: profileSkillKey(label) }))
    })).filter(group => group.entries.length);
    const profileKeys = new Set(groups.flatMap(group => group.entries.map(entry => entry.key)));
    const projectOnly = [...index].filter(([key]) => !profileKeys.has(key))
        .map(([key, evidence]) => ({ label: evidence[0].labels[0], key }))
        .sort((a, b) => a.label.localeCompare(b.label, 'en'));
    if (!groups.length && !projectOnly.length) return '<p>There are no skills or project technologies listed yet.</p>';
    const linked = new Set();

    function record({ label, key }, groupIndex, entryIndex, groupName, position) {
        const evidence = index.get(key) || [];
        const related = milestones.filter(entry => entry.skillKeys.includes(key));
        const panelId = 'codex-skill-evidence-' + groupIndex + '-' + entryIndex;
        const route = linked.has(key) ? '' : ' id="' + esc(skillFragment(key)) + '" data-codex-anchor data-skill-anchor';
        linked.add(key);
        const links = evidence.map(({ project, labels }, i) => `<li><a href="${projectHref(project)}">
    <span class="codex-evidence-name">${esc(project.name)}</span>
    <span class="codex-meta codex-stack">${labels.map(esc).join(' · ')}</span>
</a>${i === 0 ? `<p class="codex-evidence-context">${esc(project.description)}</p>` : ''}</li>`).join('\n');
        const experience = related.map(entry => `<li><a href="#${esc(entry.fragment)}">
    <span class="codex-evidence-name">${esc(entry.title)} · ${esc(entry.organization)}</span>
    <span class="codex-meta">${esc(entry.period)}</span>
</a></li>`).join('\n');
        return `<li${position ? ` style="--node-x:${position[0]}%;--node-y:${position[1]}%"` : ''}>
    <details class="codex-skill-record" data-skill-record data-project-count="${evidence.length}" data-milestone-count="${related.length}">
        <summary class="codex-skill-control"><span data-skill-name>${esc(label)}</span></summary>
        <div class="codex-skill-evidence" id="${panelId}" data-skill-evidence>
            <div class="codex-evidence-header">
                <h3 tabindex="-1"${route}>${esc(label)}</h3>
                <p class="codex-meta">${esc(groupName)}</p>
            </div>${links ? `
            <h4>Projects</h4><ul class="codex-evidence-list">
${indent(links, 16)}
            </ul>` : ''}${experience ? `
            <h4>Related experience</h4><ul class="codex-evidence-list">
${indent(experience, 16)}
            </ul>` : ''}${!links && !experience ? `
            <p class="codex-evidence-context">No projects or experience are linked to this skill.</p>` : ''}
        </div>
    </details>
</li>`;
    }

    const records = groups.map((group, i) => {
        const positions = chartPositions[i];
        const chart = positions?.length === group.entries.length;
        return `<section id="codex-skill-group-${i}" data-skill-group data-skill-tone="${i % skies.length}"${chart ? ` data-plot-size="${positions.length}"` : ''}>
        <h2>${esc(group.name)}</h2>
        <ul class="codex-skill-list">
${indent(group.entries.map((entry, j) => record(entry, i, j, group.name, chart ? positions[j] : undefined)).join('\n'), 12)}
        </ul>
    </section>`;
    }).join('\n');
    const atlasExamples = [...new Map(groups.flatMap(group => group.entries)
        .filter(entry => index.has(entry.key)).map(entry => [entry.key, entry])).values()].slice(0, 3);

    const technicalIndex = projectOnly.length ? `<section id="codex-technical-index" data-skill-group data-technical-index>
        <h2>Technical Index</h2>
        <label class="codex-technology-search" hidden>Find a project technology
            <input class="codex-field" type="search" data-technology-filter>
        </label>
        <p class="codex-meta" data-index-results hidden></p>
        <ul class="codex-skill-list">
${indent(projectOnly.map((entry, j) => record(entry, groups.length, j, 'Project technology')).join('\n'), 12)}
        </ul>
    </section>` : '';

    return `<div class="codex-spellbook" data-spellbook>
    <div class="codex-skill-picker">
        <div class="spell-view-actions" data-skill-categories hidden>
            <div class="spell-view-mode" role="group" aria-label="Skill presentation">
                <button type="button" data-skill-mode="chart" aria-pressed="true">Atlas</button>
                <button type="button" data-skill-mode="list" aria-pressed="false">List</button>${technicalIndex ? `
                <button type="button" data-skill-mode="index" aria-pressed="false">Technical Index</button>` : ''}
            </div>
            <button class="codex-evidence-jump" type="button" data-skill-jump>Related work <span aria-hidden="true">↓</span></button>
        </div>
        <div class="spell-atlas" data-spell-atlas hidden>
            <ul aria-label="Primary skill constellations">
${indent(groups.map((group, i) => `<li data-skill-tone="${i % skies.length}">
    <button type="button" data-select-group="codex-skill-group-${i}" aria-controls="codex-skill-group-${i}">
        ${starFigure(i)}
        <span>${esc(group.name)}</span>
    </button>
</li>`).join('\n'), 16)}
            </ul>
        </div>
        <button type="button" class="spell-back" data-spell-back hidden><span aria-hidden="true">←</span> All constellations</button>
        ${records}
        ${technicalIndex}
    </div>
    <aside class="codex-evidence-stage" data-skill-stage aria-labelledby="codex-evidence-title" hidden>
        <h2 id="codex-evidence-title" class="codex-visually-hidden">Skill evidence</h2>
        <div class="spell-atlas-summary" data-atlas-summary>
            <h3>${atlasExamples.length ? 'Projects by skill' : 'Explore a constellation'}</h3>
            ${atlasExamples.length ? `<ul>${atlasExamples.map(({ label, key }) => `<li><a href="#${esc(encodeURIComponent(skillFragment(key)))}">
                <strong>${esc(label)}</strong><span>${esc(index.get(key)[0].project.name)}</span>
            </a></li>`).join('')}</ul>` : '<p>Choose a category to see its technologies.</p>'}
        </div>
    </aside>
    <p class="codex-visually-hidden" role="status" data-skill-status></p>
</div>`;
};
