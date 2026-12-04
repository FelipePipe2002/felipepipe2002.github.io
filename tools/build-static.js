// Writes the plain CV into index.html and cv.html from data/.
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

const cv = note => `<article id="static-cv" class="static-cv">${note ? `
    <p class="static-cv-note">This is the plain version of the portfolio. The book needs JavaScript to open its pages.</p>` : ''}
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
const out = page.slice(0, a + start.length) + eol + indent(cv(true), 4).replace(/\n/g, eol) + eol + '    ' + page.slice(b);
fs.writeFileSync(file, out);

const css = name => {
    const href = page.match(new RegExp(`href="(${name}\\?v=[^"]+)"`));
    if (!href) throw new Error(`index.html has no versioned stylesheet for ${name}`);
    return href[1];
};
fs.writeFileSync(path.join(root, 'cv.html'), `<!DOCTYPE html>
<!-- Generated from data/ by tools/build-static.js. -->
<html lang="en" class="cv-page">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(profile.name)} · CV</title>
    <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="${css('assets/fonts/fonts.css')}">
    <link rel="stylesheet" href="${css('css/base.css')}">
</head>
<body>
    <nav class="cv-navigation" aria-label="Portfolio">
        <a id="return-to-grimoire" href="./">Return to the Grimoire</a>
    </nav>
${indent(cv(false), 4)}
    <script>
        try {
            const saved = sessionStorage.getItem('grimoire-cv-return');
            if (saved) {
                const home = new URL('./', location.href);
                const returnTo = new URL(saved, home);
                const paths = [home.pathname, home.pathname + 'index.html', home.pathname + 'prototype/', home.pathname + 'prototype/index.html'];
                if (returnTo.origin === home.origin && paths.includes(returnTo.pathname)) {
                    document.getElementById('return-to-grimoire').href = returnTo.href;
                }
            }
        } catch { /* The link already points to the cover. */ }
    </script>
</body>
</html>
`);
console.log('Static CV written to index.html and cv.html');
