// Run with node --test tools/test-codex-projects.js.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { parse } = require('../js/core/markdown');
const { escapeHtml, safeUrl } = require('../js/core/util');
const { caseStudyMarkdown, renderCaseStudy } = require('./render-quest-log');
const { projectTechnologyIndex, readTechnologyLabels } = require('./codex-technologies');

test('the default Markdown markup still matches the Grimoire page layout', () => {
    assert.equal(parse('# A & B\n\n## Context\n### Details\n\n- **One**\n- `Two`'),
        '<h2 class="project-name">A &amp; B</h2>\n<h3>Context</h3>\n<h3>Details</h3>\n'
        + '<ul class="md-list"><li><strong>One</strong></li><li><code class="inline-code">Two</code></li></ul>');
});

test('case studies use the project title once and keep a nested heading hierarchy', () => {
    assert.equal(caseStudyMarkdown({ readme: '\n# README title\n\n### Context\n##### Approach\n## Results' }),
        '<h2>Context</h2>\n<h3>Approach</h3>\n<h2>Results</h2>');
});

test('Markdown uses the actual project folder for safe relative links and lazy images', () => {
    const html = caseStudyMarkdown({ id: 'public-slug', basePath: 'data/projects/project-folder/',
        readme: '[Notes](./notes.md) ![Local image](images/sample.png) [Site](https://example.com)' });
    assert.match(html, /href="data\/projects\/project-folder\/notes\.md"/);
    assert.match(html, /src="data\/projects\/project-folder\/images\/sample\.png" alt="Local image" class="md-image" loading="lazy"/);
    assert.match(html, /href="https:\/\/example.com" class="md-link" target="_blank" rel="noopener noreferrer"/);
});

test('unsafe schemes stay outside href and src and HTML remains escaped', () => {
    const html = parse('[Link](javascript:alert) ![Image](data:image/png;base64,xyz) <script>example</script>');
    assert.doesNotMatch(html, /href=|src=|<script>/);
    assert.match(html, /&lt;script&gt;/);
    assert.equal(safeUrl('java\tscript:alert(1)'), '');
});

test('both technology headings feed one index with the original stack labels', () => {
    const first = { technologies: readTechnologyLabels('## Technologies\n`JavaScript` `C++20` `C++20`\n## Result\n`no`') };
    const second = { technologies: readTechnologyLabels('## Technology Stack\r\n`C++23` `Java`\r\n# End\r\n`no`') };
    const index = projectTechnologyIndex([first, second]);
    assert.deepEqual(index.get('c++').map(({ labels }) => labels), [['C++20'], ['C++23']]);
    assert.equal(index.get('java')[0].project, second);
    assert.equal(index.get('javascript')[0].project, first);
    assert.equal(index.has('no'), false);
});

test('a case study with metadata alone retains its summary', () => {
    assert.equal(renderCaseStudy({ description: 'A & B' }, { esc: escapeHtml, webLink: () => '' }),
        '<p class="codex-lead">A &amp; B</p>');
});
