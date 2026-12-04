// Writes the plain-text CV into index.html, from data/ (the same content the book shows).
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

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const indent = (html, n) => html.split('\n').map(line => (line ? ' '.repeat(n) + line : line)).join('\n');

const profile = json('data/profile.json');
const projects = json('data/projects/index.json').map(id => {
    const project = json(`data/projects/${id}/project.json`);
    // The README's "## Technologies" section: its inline-code items.
    let readme = '';
    try { readme = read(`data/projects/${id}/README.md`); } catch { /* none */ }
    const section = readme.split(/^##\s+/m).find(part => /^Technologies\b/i.test(part)) || '';
    const technologies = [...section.matchAll(/`([^`]+)`/g)].map(m => m[1]);
    return { ...project, technologies };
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

const html = `<article id="static-cv" class="static-cv">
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
const out = page.slice(0, a + start.length) + eol + indent(html, 4).replace(/\n/g, eol) + eol + '    ' + page.slice(b);
fs.writeFileSync(file, out);
console.log('static CV written to index.html');
