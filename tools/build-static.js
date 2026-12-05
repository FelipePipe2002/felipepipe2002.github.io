// Generates the Grimoire fallback in index.html and the Codex in cv.html from data/.
//
//   node tools/build-static.js
//
// The book is built by JavaScript, so without it (search engines, no-JS visitors) the page
// would be empty. This puts a plain version of the content in the page itself, between the
// <!-- static-cv:start --> and <!-- static-cv:end --> markers: shown only when JavaScript doesn't
// run, and used as the printed CV (css/base.css, @media print). Run it after changing data/;
// deploy.bat runs it before copying the site.

const fs = require('fs');
const path = require('path');
const { createHash } = require('node:crypto');
const { escapeHtml: esc } = require('../js/core/util');
const { readTechnologyLabels } = require('./codex-technologies');
const renderCodex = require('./render-codex');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const indent = (html, n) => html.split('\n').map(line => (line ? ' '.repeat(n) + line : line)).join('\n');
const versioned = name => `${name}?v=${createHash('sha256').update(fs.readFileSync(path.join(root, name))).digest('hex').slice(0, 12)}`;

const profile = json('data/profile.json');
const folders = json('data/projects/index.json');
if (new Set(folders).size !== folders.length) throw new Error('Project folder listed more than once');
const projects = folders.map(folder => {
    const project = json(`data/projects/${folder}/project.json`);
    if (!project?.id || !project.name || !project.description) {
        throw new Error(`project.json in "${folder}" needs id, name and description`);
    }
    let readme = '';
    try { readme = read(`data/projects/${folder}/README.md`); } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
    const image = project.codexMedia?.image;
    if (image && !/^[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/.test(image)) throw new Error(`Invalid Codex media name for "${folder}"`);
    return {
        ...project, readme, technologies: readTechnologyLabels(readme), basePath: `data/projects/${encodeURIComponent(folder)}/`,
        artwork: image ? versioned(`assets/codex/${image}`) : ''
    };
});

const contact = profile.contact || {};
const links = [
    contact.email && `<a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a>`,
    contact.linkedin && `<a href="${esc(contact.linkedin)}">LinkedIn</a>`,
    contact.github && `<a href="${esc(contact.github)}">GitHub</a>`
].filter(Boolean).join(' · ');

const entries = list => list.map(item => `<li>
    <h3>${esc(item.title)}, <span>${esc(item.organization)}</span></h3>
    <p class="static-cv-period">${esc(item.period)}</p>${item.details && item.details.length ? `
    <ul>${item.details.map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
</li>`).join('\n');

const staticCV = `<article id="static-cv" class="static-cv">
    <p class="static-cv-note">This is the plain version of the portfolio. The book needs JavaScript to open its pages.</p>
    <header>
        <h1>${esc(profile.name)}</h1>
        <p class="static-cv-role">${esc(profile.role)} · ${esc(profile.tagline)}</p>
        <p>${esc(profile.location)} · ${links}</p>
    </header>
    <section>
        <h2>About</h2>
        <p>${esc(profile.summary)}</p>
        <p>${esc(profile.currentFocus)}</p>
    </section>
    <section>
        <h2>Skills</h2>
        <ul class="static-cv-skills">
${profile.skills.map(group => `            <li><strong>${esc(group.category)}:</strong> ${group.items.map(esc).join(', ')}</li>`).join('\n')}
            <li><strong>Languages:</strong> ${profile.languages.map(l => `${esc(l.name)} (${esc(l.level)})`).join(', ')}</li>
        </ul>
    </section>
    <section>
        <h2>Experience</h2>
        <ul class="static-cv-entries">
${indent(entries(profile.experience), 12)}
        </ul>
    </section>
    <section>
        <h2>Projects</h2>
        <ul class="static-cv-entries">
${projects.map(p => `            <li>
                <h3>${esc(p.name)}${p.context ? `, <span>${esc(p.context)}</span>` : ''}</h3>
                <p>${esc(p.description.replace(/\.$/, ''))}.</p>${p.technologies.length ? `
                <p class="static-cv-tech">${p.technologies.map(esc).join(' · ')}</p>` : ''}${p.liveUrl || p.repoUrl ? `
                <p class="static-cv-links">${[p.liveUrl && `<a href="${esc(p.liveUrl)}">${esc(p.liveUrl)}</a>`, p.repoUrl && `<a href="${esc(p.repoUrl)}">${esc(p.repoUrl)}</a>`].filter(Boolean).join(' · ')}</p>` : ''}
            </li>`).join('\n')}
        </ul>
    </section>
    <section>
        <h2>Education</h2>
        <ul class="static-cv-entries">
${indent(entries(profile.education), 12)}
        </ul>
    </section>
</article>`;

const file = path.join(root, 'index.html');
const page = fs.readFileSync(file, 'utf8');
const start = '<!-- static-cv:start -->';
const end = '<!-- static-cv:end -->';
const a = page.indexOf(start);
const b = page.indexOf(end);
if (a < 0 || b < a) throw new Error('index.html has no static-cv markers');
const eol = page.includes('\r\n') ? '\r\n' : '\n';
const out = page.slice(0, a + start.length) + eol + indent(staticCV, 4).replace(/\n/g, eol) + eol + '    ' + page.slice(b);

const css = name => {
    const href = page.match(new RegExp(`href="(${name}\\?v=[^"]+)"`));
    if (!href) throw new Error(`index.html has no versioned stylesheet for ${name}`);
    return href[1];
};
const codex = renderCodex(profile, projects, {
    esc, indent, fonts: css('assets/fonts/fonts.css'),
    style: versioned('css/codex.css'), script: versioned('js/codex/main.js'),
    viewStyle: versioned('css/codex-views.css'),
    nexusStyle: versioned('css/codex-nexus.css'), nexusScript: versioned('js/codex/nexus.js'),
    journeyScript: versioned('js/codex/journey.js'),
    spellbookScript: versioned('js/codex/skills.js'), projectScript: versioned('js/codex/projects.js'),
    paletteScript: versioned('js/codex/palette.js')
});

if (out !== page) fs.writeFileSync(file, out);
fs.writeFileSync(path.join(root, 'cv.html'), codex);
console.log('Generated the Grimoire fallback and the Adventurer’s Codex');
