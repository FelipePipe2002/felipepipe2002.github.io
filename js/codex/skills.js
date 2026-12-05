function enhanceSpellbook(root, onSelection) {
    const toolbar = root.querySelector('[data-skill-categories]');
    const stage = root.querySelector('[data-skill-stage]');
    const atlasSummary = stage.querySelector('[data-atlas-summary]');
    const atlas = root.querySelector('[data-spell-atlas]');
    const back = root.querySelector('[data-spell-back]');
    const jump = root.querySelector('[data-skill-jump]');
    const status = root.querySelector('[data-skill-status]');
    const modeButtons = [...root.querySelectorAll('[data-skill-mode]')];
    const atlasButtons = [...atlas.querySelectorAll('[data-select-group]')];
    const routes = new Map();
    const groups = new Map();
    let focusedGroup;
    let active;
    let primarySelection;
    let presentation = 'chart';

    function selectSkill(skill, announce = true) {
        if (active !== skill) {
            if (active) {
                active.button.setAttribute('aria-pressed', 'false');
                active.evidence.hidden = true;
                active.row.append(active.evidence);
            }
            active = skill;
            if (skill) {
                skill.button.setAttribute('aria-pressed', 'true');
                stage.append(skill.evidence);
                skill.evidence.hidden = false;
                skill.group.selected = skill;
                if (!skill.group.index) primarySelection = skill;
            }
        }
        const showSummary = !skill && presentation === 'chart' && !focusedGroup;
        atlasSummary.hidden = !showSummary;
        stage.hidden = !skill && !showSummary;
        jump.hidden = !skill;
        for (const button of atlasButtons) button.toggleAttribute('data-previewed', button.dataset.selectGroup === skill?.group.section.id);
        if (announce && skill) {
            const projects = skill.count === 1 ? 'project' : 'projects';
            status.textContent = skill.label + ', ' + skill.count + ' related ' + projects +
                (skill.milestones ? ', ' + skill.milestones + ' related experience entries' : '') + '.';
        }
    }

    for (const section of root.querySelectorAll('[data-skill-group]')) {
        const group = { section, index: section.hasAttribute('data-technical-index') };
        group.records = [...section.querySelectorAll('[data-skill-record]')].map(details => {
            const row = details.parentElement;
            const label = details.querySelector('[data-skill-name]').textContent;
            const evidence = details.querySelector('[data-skill-evidence]');
            const anchor = evidence.querySelector('[data-skill-anchor]');
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'codex-skill-control';
            button.setAttribute('aria-pressed', 'false');
            button.setAttribute('aria-controls', evidence.id);
            button.textContent = label;
            evidence.hidden = true;
            row.replaceChildren(button, evidence);
            const skill = { button, row, label, evidence, group, count: Number(details.dataset.projectCount), milestones: Number(details.dataset.milestoneCount) };
            if (anchor) routes.set(anchor, skill);
            button.addEventListener('click', () => {
                onSelection();
                selectSkill(skill);
            });
            return skill;
        });
        group.selected = group.records[0];
        groups.set(section.id, group);
    }

    const index = groups.get('codex-technical-index');
    const search = index?.section.querySelector('[data-technology-filter]');
    const results = index?.section.querySelector('[data-index-results]');
    const indexList = index?.section.querySelector('.codex-skill-list');
    const firstPrimary = [...groups.values()].find(group => !group.index)?.selected;
    if (!firstPrimary) presentation = 'index';

    function show() {
        const chart = presentation === 'chart';
        const focusing = chart && Boolean(focusedGroup);
        root.dataset.skillPresentation = presentation;
        atlas.hidden = !chart || focusing;
        back.hidden = !focusing;
        for (const button of modeButtons) {
            button.setAttribute('aria-pressed', String(button.dataset.skillMode === presentation));
            button.hidden = !firstPrimary && button.dataset.skillMode !== 'index';
        }
        for (const group of groups.values()) {
            group.section.hidden = group.index ? presentation !== 'index'
                : chart ? focusedGroup !== group : presentation !== 'list';
        }
    }

    function filterIndex(preferred = index.selected, announce = false) {
        const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const visible = index.records.filter(skill => {
            const matches = words.every(word => skill.label.toLowerCase().includes(word));
            skill.row.hidden = !matches;
            return matches;
        });
        const count = visible.length;
        results.textContent = count ? count + (count === 1 ? ' technology' : ' technologies') : 'No technologies match your search.';
        selectSkill(visible.includes(preferred) ? preferred : visible[0], false);
        if (announce) status.textContent = results.textContent;
    }

    for (const button of atlasButtons) button.addEventListener('click', () => {
        onSelection();
        focusedGroup = groups.get(button.dataset.selectGroup);
        show();
        selectSkill(focusedGroup.selected);
        back.focus({ preventScroll: true });
    });
    back.addEventListener('click', () => {
        onSelection();
        const origin = atlasButtons.find(button => button.dataset.selectGroup === focusedGroup.section.id);
        focusedGroup = null;
        show();
        origin.focus({ preventScroll: true });
    });
    for (const button of modeButtons) button.addEventListener('click', () => {
        onSelection();
        presentation = button.dataset.skillMode;
        if (presentation === 'chart') focusedGroup = null;
        show();
        if (presentation === 'index') filterIndex();
        else selectSkill(primarySelection || (presentation === 'list' ? firstPrimary : undefined), false);
    });
    if (search) {
        search.parentElement.hidden = false;
        results.hidden = false;
        search.addEventListener('input', () => {
            onSelection();
            filterIndex(index.selected, true);
            indexList.scrollTop = 0;
        });
    }
    jump.addEventListener('click', () => active?.evidence.querySelector('h3').focus());
    root.classList.add('codex-spellbook-enhanced');
    toolbar.hidden = false;
    show();
    if (firstPrimary) selectSkill(undefined, false);
    else filterIndex();
    return anchor => {
        const skill = routes.get(anchor);
        if (!skill) return;
        if (skill.group.index) {
            presentation = 'index';
            if (skill.row.hidden) search.value = '';
            show();
            filterIndex(skill);
            if (indexList.scrollHeight > indexList.clientHeight) {
                const listBounds = indexList.getBoundingClientRect();
                const rowBounds = skill.row.getBoundingClientRect();
                indexList.scrollTop += rowBounds.top - listBounds.top - (listBounds.height - rowBounds.height) / 2;
            }
        } else {
            if (presentation !== 'list') presentation = 'chart';
            focusedGroup = skill.group;
            show();
            selectSkill(skill, false);
        }
    };
}

export function createSpellbook(root, onSelection) {
    let reveal;
    return anchor => {
        if (!root) return;
        reveal ||= enhanceSpellbook(root, onSelection);
        if (anchor) reveal(anchor);
    };
}
