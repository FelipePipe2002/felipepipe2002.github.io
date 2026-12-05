const dieFaces = require('./codex-d20');

const orbit = [
    { id: 'character', x: 158, y: 118, path: 'M259 209C213 197 206 153 158 118', arc: 'M126 168A225 225 0 0 1 210 86' },
    { id: 'skills', x: 462, y: 118, path: 'M361 209C408 198 414 152 462 118', arc: 'M410 86A225 225 0 0 1 494 168' },
    { id: 'projects', x: 535, y: 283, path: 'M409 283C447 242 492 308 535 283', arc: 'M522 210A225 225 0 0 1 522 356' },
    { id: 'journey', x: 462, y: 448, path: 'M362 356C413 368 414 414 462 448', arc: 'M494 398A225 225 0 0 1 410 480' },
    { id: 'notes', x: 158, y: 448, path: 'M258 356C207 368 206 414 158 448', arc: 'M210 480A225 225 0 0 1 126 398' },
    { id: 'contact', x: 85, y: 283, path: 'M211 283C174 325 128 259 85 283', arc: 'M98 356A225 225 0 0 1 98 210' }
];
const defaultDestination = 'projects';

function renderChart() {
    const stars = [
        [52, 158], [97, 70], [104, 115], [133, 196], [198, 47], [212, 139], [236, 106], [265, 32],
        [278, 152], [345, 76], [375, 133], [412, 43], [471, 63], [515, 116], [552, 166], [575, 219],
        [36, 351], [128, 371], [73, 443], [119, 494], [182, 374], [207, 510], [257, 449], [280, 529],
        [357, 458], [390, 506], [438, 514], [475, 358], [511, 459], [546, 395], [582, 347]
    ].map(([x,y], i) => i % 5 === 0
        ? `<path d="M${x - 4} ${y}h8m-4-4v8" stroke="currentColor" stroke-width=".9"/>`
        : `<circle cx="${x}" cy="${y}" r="${i % 3 ? .85 : 1.6}" fill="currentColor"/>`).join('');
    return `<svg class="nexus-chart-art" viewBox="0 0 620 566" aria-hidden="true" focusable="false" fill="none">
        <defs>
            <linearGradient id="nexus-brass" x1="0" x2=".8" y1="0" y2="1">
                <stop stop-color="#fbdf9b"/><stop offset=".32" stop-color="#b68c53"/><stop offset=".77" stop-color="#49321f"/><stop offset="1" stop-color="#bb955a"/>
            </linearGradient>
            <linearGradient id="nexus-bevel" x2=".86" y2="1">
                <stop stop-color="#fff0b9" stop-opacity=".38"/><stop offset=".35" stop-color="#fff0b9" stop-opacity="0"/>
                <stop offset="1" stop-color="#080913" stop-opacity=".49"/>
            </linearGradient>
            <radialGradient id="nexus-recess" cx=".46" cy=".44">
                <stop offset=".52" stop-color="#835f34" stop-opacity=".57"/>
                <stop offset=".87" stop-color="#0e1118" stop-opacity=".8"/>
                <stop offset="1" stop-color="#080910"/>
            </radialGradient>
            <pattern id="nexus-hatch" width="2.25" height="2.25" patternUnits="userSpaceOnUse" patternTransform="rotate(33)">
                <path d="M0 0v2.25" stroke="#fae0a6" stroke-opacity=".14" stroke-width=".6"/>
            </pattern>
        </defs>
        <g class="nexus-stars">${stars}</g>
        <g class="nexus-die-bearing">
            <circle cx="310" cy="283" r="91" fill="url(#nexus-recess)" stroke="#161019" stroke-width="5"/>
            <circle cx="310" cy="283" r="89" stroke="url(#nexus-brass)" stroke-width="2.6"/>
            <path d="M307 194h6l3 9h-12Zm0 178h6l3-9h-12ZM221 280v6l9 3v-12Zm178 0v6l-9 3v-12Z" fill="#a1814b" stroke="#3e2b1a"/>
        </g>
        <g class="nexus-engraving" stroke="url(#nexus-brass)">
            <path d="M310 20v38m0 450v38M45 283h39m452 0h39M105 78l25 25m360 360 25 25m-410 0 25-25m360-360 25-25"/>
            <g class="nexus-ring-ticks">
                <circle cx="310" cy="283" r="98" pathLength="72" stroke-dasharray=".15 .85" stroke-width="3"/>
                <path d="M310 179v12m0 184v12M206 283h12m184 0h12m-173-69 6 6m126 126 6 6m-138 0 6-6m126-126 6-6" stroke-width="1.3"/>
            </g>
        </g>
        ${orbit.map(({ id, path, arc }) => `<g class="nexus-route" data-chart-route="${id}"${id === defaultDestination ? ' data-illuminated' : ''}>
            <path class="nexus-route-line" d="${path}" pathLength="1"/>
            <path class="nexus-route-arc" d="${arc}" pathLength="1"/>
            <path class="nexus-route-pulse" d="${path}" pathLength="1"/>
        </g>`).join('')}
        <g class="nexus-die">
            <g class="nexus-die-rotor" stroke="url(#nexus-brass)" stroke-width="1.15" stroke-linejoin="round">
                ${dieFaces(310, 283, 47)}
            </g>
        </g>
    </svg>`;
}

module.exports = function renderNexus(profile, projects, milestones, { sections, icon, esc, projectHref, contactLinks }) {
    const destinations = new Map(sections.map(section => [section.id, section]));
    const featured = (profile.featuredProjects || []).map(id => projects.find(project => project.id === id));
    const latestRole = milestones.find(group => group.title === 'Experience')?.entries[0];
    const approach = profile.notes.find(note => note.id === 'how-i-work');
    const email = profile.contact?.email;
    const mail = email ? `<a href="mailto:${esc(email)}">Email</a>` : '';
    const [surname, ...givenNames] = profile.name.trim().split(/\s+/).reverse();
    const preview = {
        character: `<p>${esc(profile.currentFocus)}</p><p class="nexus-preview-meta">${esc(profile.location)}</p>`,
        skills: `<ul class="nexus-skill-preview">${profile.skills.map(group => `<li>${esc(group.category)}</li>`).join('')}</ul>`,
        projects: `<ul class="nexus-evidence">${featured.map(project => `<li><a href="${projectHref(project)}">${esc(project.name)}</a>${project.context ? `<small>${esc(project.context)}</small>` : ''}</li>`).join('')}</ul>`,
        journey: latestRole ? `<div class="nexus-role-preview"><p class="nexus-preview-meta">${esc(latestRole.period)}</p>
            <a href="${latestRole.fragment ? `#${esc(latestRole.fragment)}` : '#journey'}">${esc(latestRole.title)}</a>
            <p>${esc(latestRole.organization)}</p></div>` : '',
        notes: approach?.items?.[0] ? `<blockquote>${esc(approach.items[0])}</blockquote>` : '',
        contact: `<div class="codex-professional-links">${mail} ${contactLinks}</div>`
    };
    const action = {
        character: 'Open character sheet', skills: 'Explore skills', projects: 'Browse all projects',
        journey: 'View experience', notes: 'Read the notes', contact: 'Get in touch'
    };
    return `<section id="nexus" class="codex-view codex-nexus" data-codex-view aria-labelledby="codex-title-nexus">
        <div class="nexus-stage">
            <header class="nexus-identity">
                <p class="nexus-role">${esc(profile.role)}</p>
                <h1 id="codex-title-nexus" tabindex="-1">${givenNames.length ? `<span>${esc(givenNames.reverse().join(' '))}</span> ` : ''}${esc(surname)}</h1>
                <p class="nexus-intro">${esc(profile.headline)}</p>
                <p class="nexus-location"><svg viewBox="0 0 18 18" aria-hidden="true" fill="none"><path d="M9 2v14M2 9h14M9 4.5l4.5 4.5L9 13.5 4.5 9Z" stroke="currentColor"/></svg>${esc(profile.location)}</p>
                <div class="nexus-identity-rule" aria-hidden="true"></div>
                <div class="nexus-quick-links">
                    <a class="codex-button codex-button-primary" href="#projects">Projects <span aria-hidden="true">→</span></a>
                    <a class="codex-button" href="#journey">Experience</a>
                </div>
                <nav class="codex-professional-links" aria-label="Professional links">${mail} ${contactLinks}</nav>
            </header>
            <nav class="nexus-instrument" aria-label="Celestial navigation">
                <img class="nexus-astrolabe" data-codex-art="assets/codex/astrolabe.webp" data-srcset="assets/codex/astrolabe-compact.webp 400w, assets/codex/astrolabe-medium.webp 576w, assets/codex/astrolabe.webp 720w" sizes="(max-width: 650px) min(72vw, 21rem), min(43vw, 36rem)" width="720" height="720" alt="" decoding="async">
                ${renderChart()}
                <ul class="nexus-orbit">
                    ${orbit.map(({ id, x, y }) => {
                        const section = destinations.get(id);
                        return `<li style="--node-x:${x / 6.2}%;--node-y:${y / 5.66}%">
                            <a class="nexus-destination" href="#${id}" data-nexus-destination="${id}"${id === defaultDestination ? ' data-illuminated' : ''}>
                                <span class="nexus-medallion">${icon(section)}</span>
                                <span class="nexus-name">${esc(section.title)}</span>
                            </a>
                        </li>`;
                    }).join('')}
                </ul>
            </nav>
            <aside class="nexus-discovery" aria-label="Destination preview">
                <div class="nexus-discovery-content">
                    ${orbit.map(({ id }) => {
                        const section = destinations.get(id);
                        return `<section class="nexus-preview" data-nexus-preview="${id}"${id === defaultDestination ? '' : ' hidden'}>
                            <div class="nexus-preview-heading"><h2>${esc(section.title)}</h2></div>
                            ${preview[id]}
                            <a class="nexus-open" href="#${id}">${action[id]} <span aria-hidden="true">→</span></a>
                        </section>`;
                    }).join('')}
                </div>
                <label class="nexus-preview-selector" data-nexus-selector hidden>
                    <span>Preview section</span>
                    <select class="codex-field">
                        ${orbit.map(({ id }) => `<option value="${id}"${id === defaultDestination ? ' selected' : ''}>${esc(destinations.get(id).title)}</option>`).join('')}
                    </select>
                </label>
            </aside>
        </div>
    </section>`;
};
