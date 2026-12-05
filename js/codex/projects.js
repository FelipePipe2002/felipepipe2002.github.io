export function projectSearchRecords(root) {
    return [...root.querySelectorAll('[data-project-row]')].map(row => {
        const link = row.querySelector('.codex-index-link');
        const button = row.querySelector('[data-select-preview]');
        const template = row.querySelector('[data-project-preview]');
        const keys = JSON.parse(row.dataset.technologyKeys);
        const title = row.querySelector('[data-project-name]').textContent;
        const text = [title,
            row.querySelector('[data-project-summary]').textContent, row.dataset.technologyLabels, ...keys].join(' ').toLowerCase();
        return { row, button, link, template, keys, text, title, id: decodeURIComponent(link.hash.slice(1)) };
    });
}

export function createProjectArchive(root) {
    const form = root.querySelector('[data-project-filters]');
    const search = form.elements.namedItem('project-search');
    const technology = form.elements.namedItem('project-technology');
    const results = form.querySelector('[data-project-results]');
    const preview = root.querySelector('#codex-project-preview');
    const picker = root.querySelector('[data-mobile-project-picker]');
    const choice = picker.querySelector('select');
    const mobileStage = root.querySelector('[data-mobile-project-stage]');
    const frame = root.querySelector('.quest-index-frame');
    const narrow = matchMedia('(max-width: 800px)');
    const records = projectSearchRecords(root);
    const entries = new Map();
    const session = Date.now().toString(36);
    let sequence = 0;
    let active;
    let shown;

    function positionMarker() {
        frame.toggleAttribute('data-project-selected', Boolean(shown));
        if (shown) {
            frame.style.setProperty('--quest-marker-top', `${shown.row.offsetTop}px`);
            frame.style.setProperty('--quest-marker-height', `${shown.row.offsetHeight}px`);
        }
    }

    function placePreview() {
        const host = narrow.matches ? mobileStage : root;
        if (preview.parentElement === host) return;
        const focused = preview.contains(document.activeElement) ? document.activeElement : null;
        host.append(preview);
        focused?.focus({ preventScroll: true });
    }

    function select(record) {
        active.selected = record?.id;
        choice.value = record?.id ?? '';
        const previous = shown;
        shown = record;
        positionMarker();
        if (record === previous) return;
        previous?.button.setAttribute('aria-pressed', 'false');
        preview.hidden = !record;
        if (record) {
            record.button.setAttribute('aria-pressed', 'true');
            preview.replaceChildren(record.template.content.cloneNode(true));
        } else {
            preview.replaceChildren();
        }
    }

    function filter() {
        const words = active.query.toLowerCase().trim().split(/\s+/).filter(Boolean);
        const matches = records.filter(record => {
            const hasTechnology = !active.technology || record.keys.includes(active.technology);
            const visible = hasTechnology && words.every(term => record.text.includes(term));
            record.row.hidden = !visible;
            return visible;
        });
        results.textContent = matches.length
            ? `${matches.length} ${matches.length === 1 ? 'project' : 'projects'}`
            : 'No projects match. Clear the filters or try another search.';
        choice.replaceChildren(...matches.map(record => new Option(record.title, record.id)));
        picker.hidden = !matches.length;
        select(matches.find(record => record.id === active.selected) || matches[0]);
    }

    search.addEventListener('input', () => {
        active.query = search.value;
        filter();
    });
    technology.addEventListener('change', () => {
        active.technology = technology.value;
        filter();
    });
    form.addEventListener('submit', event => event.preventDefault());
    form.addEventListener('reset', event => {
        event.preventDefault();
        active.query = search.value = '';
        active.technology = technology.value = '';
        filter();
        search.focus();
    });
    for (const record of records) {
        record.button.hidden = false;
        record.button.addEventListener('click', () => select(record));
    }
    choice.addEventListener('change', () => select(records.find(record => record.id === choice.value)));
    narrow.addEventListener('change', placePreview);
    const size = new ResizeObserver(positionMarker);
    size.observe(frame);
    placePreview();
    root.classList.add('codex-archive-enhanced');
    form.hidden = false;

    return {
        enter() {
            const saved = history.state?.codexArchive;
            active = entries.get(saved?.key) || saved;
            if (!active) {
                const key = `${session}-${++sequence}`;
                active = { key, query: '', technology: '', selected: undefined, scroll: 0 };
                history.replaceState({ ...history.state, codexArchive: active }, '');
            }
            entries.set(active.key, active);
            search.value = active.query;
            technology.value = active.technology;
            filter();
            frame.scrollTop = active.indexScroll ?? 0;
            return active.scroll;
        },
        leave() {
            active.scroll = window.scrollY;
            active.indexScroll = frame.scrollTop;
            if (history.state?.codexArchive?.key === active.key) {
                history.replaceState({ ...history.state, codexArchive: active }, '');
            }
        },
        entryKey() { return active?.key; },
        projectLink(projectId) {
            return records.find(record => !record.row.hidden && record.id === projectId)?.link;
        }
    };
}
