const { profileSkillKey, technologyKey } = require('./codex-technologies');

function journeyMilestones(profile, projects) {
    const byProjectId = new Map(projects.map(project => [project.id, project]));
    const profileSkills = new Set(profile.skills.flatMap(group => group.items.map(profileSkillKey)));
    const ids = new Set();
    return [
        { title: 'Experience', entries: profile.experience },
        { title: 'Education', entries: profile.education }
    ].map(group => ({ ...group, entries: group.entries.map(entry => {
        if (entry.id !== undefined) {
            if (typeof entry.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.id) || ids.has(entry.id)) {
                throw new Error(`Invalid or duplicate Journey ID: ${entry.id}`);
            }
            ids.add(entry.id);
        }
        const projectLinks = (entry.projectIds || []).map(id => {
            const project = byProjectId.get(id);
            if (!project) throw new Error(`Unknown Journey project: ${id}`);
            return project;
        });
        const skillKeys = (entry.skillTags || []).map(tag => {
            const key = technologyKey(tag);
            if (!profileSkills.has(key)) throw new Error(`Unknown Journey skill: ${tag}`);
            if (!entry.id) throw new Error(`Journey skill evidence needs a milestone ID: ${entry.title}`);
            return key;
        });
        return { ...entry, fragment: entry.id ? `milestone-${entry.id}` : '', projectLinks, skillKeys };
    }) })).filter(group => group.entries.length);
}

function dateKey(period) {
    const date = period.match(/\b(?:(\w+)\s+)?((?:19|20)\d{2})\b/);
    if (!date) return null;
    const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    const month = months.indexOf(date[1]?.toLowerCase());
    return Number(date[2]) * 12 + month + 1;
}

const mapMarks = {
    education: 'M4 8c5-2 8-1 10 2 2-3 5-4 10-2v13c-5-2-8-1-10 2-2-3-5-4-10-2zm10 2v12M7 12l4 1m6 0 4-1',
    teaching: 'M6 23l16-18M22 5c-8 1-14 5-12 13 7 1 11-4 12-13Zm-9 10 5-1m-2-2 1-3',
    internship: 'M14 3l10 6v10l-10 6-10-6V9l10-6Zm0 5 5 10H9z',
    experience: 'M14 3c3 2 6 3 9 3v8c0 5-4 9-9 11-5-2-9-6-9-11V6c3 0 6-1 9-3Zm0 6v10m-4-5h8'
};
const mapMark = type => `<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${mapMarks[type]}"/></svg>`;

const landmarks = {
    education: '<path fill="#343b3b" d="M9 25h34v15H9z"/><path fill="#c49b61" d="m5 25 21-14 21 14Z"/><path d="M12 37h28M14 26v11m6-11v11m12-11v11m6-11v11M6 40h40m-36 3h32"/><path fill="#181d23" d="M23 40v-9a3 3 0 0 1 6 0v9Z"/>',
    teaching: '<path fill="#4b4845" d="m10 31 14-9v18H10zm14-9 13 6v12H24z"/><path fill="#b29055" d="m7 31 17-12 17 9-4 2-13-7-13 9Z"/><path fill="#c8a16a" d="M22 23V11l5-5 5 5v14l-5-4Z"/><path d="M27 12v5m-12 15v3m6-6v5m9 0h3m-7 6v-9M7 40h36m-33 3h28"/>',
    internship: '<path fill="#394341" d="M8 28h37v13H8Z"/><path fill="#b38c56" d="m5 28 8-9h25l10 9Z"/><path fill="#6e5942" d="M31 19v-8h6v8Z"/><path d="M30 11h8m2 18v8m-5-8v8M13 32h8m-4 0v5m9 4v-9l3-3 3 3v9M5 41h43m-40 3h36"/>',
    experience: '<path fill="#444745" d="M11 26h30v14H11z"/><path fill="#bd9960" d="M8 26v-6h9v4h5v-5h8v5h5v-4h9v6Z"/><path d="M19 28v5m14-5v5m-9 7v-7l2-3 2 3v7M8 40h36m-33 3h30"/>',
    study: '<path fill="#353e43" d="M16 25h21v15H16Z"/><path fill="#b39661" d="M13 25a13 13 0 0 1 26 0Z"/><path fill="#374d52" d="m22 23 11-10 5 4-11 7Z"/><path d="m29 12 6-6m-4-2 4 2 3 2M19 29h14m-11 11v-6l4-3 4 3v6M11 40h32m-28 3h24"/>'
};
const atlasMark = type => `<svg class="journey-landmark" viewBox="0 0 52 47" width="52" height="47" fill="none" stroke="#e1c49a" stroke-width="1" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false">${landmarks[type]}</svg>`;

function renderJourney(groups, { esc, indent, list, projectHref, skillHref }) {
    const entries = groups.flatMap(group => group.entries.map(entry => ({
        ...entry,
        type: group.title === 'Education' ? 'education'
            : entry.title.startsWith('Teaching') ? 'teaching'
                : /\bintern\b/i.test(entry.title) ? 'internship' : 'experience',
        date: dateKey(entry.period || '')
    })));
    const dated = entries.filter(entry => entry.date !== null).sort((a, b) => a.date - b.date);
    const undated = entries.filter(entry => entry.date === null);
    const atlasStops = [[16, 74], [50, 48], [77, 34]];
    const atlasRoad = [
        'M16 74C19 71 28 71 26 64S25 57 34 53 45 57 50 48',
        'M50 48C54 38 61 46 66 41S70 41 72 37 75 34 77 34'
    ];
    const mapped = dated.filter(entry => entry.fragment).map((entry, index, all) => {
        const t = all.length > 1 ? index / (all.length - 1) : .5;
        const [x, y] = all.length === atlasStops.length ? atlasStops[index] : [16 + t * 61, 74 - 40 * t];
        return { ...entry, x, y };
    });
    const study = undated.filter(entry => entry.fragment);
    const latest = dated.findLast(entry => entry.type !== 'education' && entry.fragment) || dated.findLast(entry => entry.fragment);
    const renderEntry = entry => {
        const [summary, ...details] = entry.details || [];
        const relatedProjects = entry.projectLinks.map(project => `<a class="codex-text-link" href="${projectHref(project)}">${esc(project.name)}</a>`);
        return `<li class="codex-milestone"${entry.fragment ? ` id="${esc(entry.fragment)}" tabindex="-1" data-codex-anchor` : ''}>
    <span class="journey-milestone-symbol" aria-hidden="true">${mapMark(entry.type)}</span>
    <div class="codex-milestone-copy">
        <p class="codex-milestone-period">${esc(entry.period)}</p>
        <h3>${esc(entry.title)}</h3>
        <p class="codex-milestone-organization">${esc(entry.organization)}</p>${summary ? `
        <p class="codex-milestone-summary">${esc(summary)}</p>` : ''}${entry.skillTags?.length ? `
        <ul class="journey-skill-links" aria-label="Related technical skills">${entry.skillTags.map(tag => `<li><a href="${skillHref(tag)}">${esc(tag)}</a></li>`).join('')}</ul>` : ''}${relatedProjects.length ? `
        <div class="codex-milestone-links">${relatedProjects.join('')}</div>` : ''}${details.length ? `
        <details class="codex-milestone-detail">
            <summary>Role details</summary>
            ${list(details)}
        </details>` : ''}
    </div>
</li>`;
    };
    const plot = mapped.slice(1).map((to, i) => {
        const from = mapped[i];
        const x = (from.x + to.x) / 2;
        const path = mapped.length === atlasStops.length ? atlasRoad[i]
            : `M${from.x} ${from.y}C${x} ${from.y + 4} ${x} ${to.y - 4} ${to.x} ${to.y}`;
        return `<path data-journey-segment="${i}" pathLength="1" d="${path}"/>`;
    }).join('');
    const node = (entry, i, isStudy = false) => `<li style="--point-x:${entry.x}%;--point-y:${entry.y}%">
        <a href="#${esc(entry.fragment)}" data-codex-anchor-link ${isStudy ? 'data-journey-study' : `data-journey-point="${i}"`}>
            ${atlasMark(isStudy ? 'study' : entry.type)}
            <strong${entry.mapLabel ? ' class="journey-point-title"' : ''}>${esc(entry.title)}</strong>${entry.mapLabel ? `
            <strong class="journey-point-short">${esc(entry.mapLabel)}</strong>` : ''}
            <small>${esc(isStudy ? 'Education · undated' : entry.period)}</small>
        </a>
    </li>`;
    const branchStart = mapped[Math.floor(mapped.length / 2)];
    const branch = study.length && branchStart
        ? `<path data-journey-branch pathLength="1" d="M${branchStart.x} ${branchStart.y}C55 59 53 66 62 69S69 68 75 76"/>` : '';
    return `<div class="journey" data-journey${latest ? ` data-journey-default="${esc(latest.fragment)}"` : ''}>
    <div class="journey-mode" role="group" aria-label="Journey presentation" data-journey-controls hidden>
        <button type="button" data-journey-mode="map" aria-pressed="true">Career map</button>
        <button type="button" data-journey-mode="timeline" aria-pressed="false">Timeline</button>
    </div>
    <div class="journey-stage" data-journey-stage hidden>
        <div>
            <div class="journey-map">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="journey-route" aria-hidden="true" focusable="false" fill="none">${plot}${branch}</svg>
                <nav aria-label="Dated milestones"><ol class="journey-map-points">${mapped.map((entry, i) => node(entry, i)).join('')}</ol></nav>
                ${study.length ? `<nav class="journey-study" aria-label="Academic milestones without dates">
                    <ul class="journey-map-points">${study.map((entry, i) => node({ ...entry, x: 75 + i % 2 * 11, y: 76 - Math.floor(i / 2) * 19 }, i, true)).join('')}</ul>
                </nav>` : ''}
            </div>
        </div>
        <section class="journey-selected" aria-labelledby="journey-selected-title">
            <h2 id="journey-selected-title" class="codex-visually-hidden">Milestone details</h2>
            <ol class="journey-entry-slot" data-journey-entry></ol>
        </section>
    </div>
    <div class="journey-timelines" data-journey-timeline>
        ${dated.length ? `<section><h2>Chronology</h2><ol class="journey-timeline">${indent(dated.map(renderEntry).join('\n'), 12)}</ol></section>` : ''}
        ${undated.length ? `<section><h2>Education</h2><ul class="journey-timeline">${indent(undated.map(renderEntry).join('\n'), 12)}</ul></section>` : ''}
    </div>
</div>`;
}

module.exports = { journeyMilestones, renderJourney };
