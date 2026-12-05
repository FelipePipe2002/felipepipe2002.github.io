import { projectSearchRecords } from './projects.js';

function destinations() {
    const sections = [...document.querySelectorAll('#codex-tabs [data-codex-section]')].map(link => {
        const { sectionTitle: title, sectionDescription: context } = link.dataset;
        return { title, context, href: link.hash, text: `${title} ${context}`.toLowerCase() };
    });
    const projects = projectSearchRecords(document.querySelector('[data-quest-log]')).map(project => ({
        title: project.title, context: 'Case study', href: project.link.hash, text: project.text
    }));
    const skills = [...document.querySelectorAll('[data-skill-anchor]')].map(heading => ({
        title: heading.textContent, context: 'Spellbook', href: `#${encodeURIComponent(heading.id)}`, text: heading.textContent.toLowerCase()
    }));
    const grimoire = document.querySelector('[data-grimoire-link]');
    const profiles = [...document.querySelectorAll('#contact .codex-professional-links a')].map(link => {
        const title = link.textContent.trim();
        return { title, context: 'Professional profile', href: link.href, text: title.toLowerCase() };
    });
    const email = document.querySelector('[data-contact-email]');
    if (email) profiles.push({ title: 'Email', context: 'Contact', href: email.href, text: 'email mail address' });
    return [...sections, { title: grimoire.textContent.trim(), context: '', href: grimoire.href, text: 'grimoire book' }, ...profiles, ...projects, ...skills];
}

export function enablePalette() {
    const dialog = document.getElementById('codex-palette');
    if (!dialog?.showModal) return;
    const input = dialog.querySelector('input');
    const list = dialog.querySelector('[data-palette-results]');
    const status = dialog.querySelector('[data-palette-status]');
    let entries;
    let opener;

    function render() {
        const terms = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
        const exact = input.value.trim().toLowerCase();
        const matches = entries.filter(entry => terms.every(term => entry.text.includes(term)))
            .sort((a, b) => Number(b.title.toLowerCase() === exact) - Number(a.title.toLowerCase() === exact));
        const visible = matches.slice(0, 9);
        list.replaceChildren(...visible.map(({ title, context, href }) => {
            const item = document.createElement('li');
            const link = document.createElement('a');
            const label = document.createElement('span');
            const detail = document.createElement('small');
            label.textContent = title;
            detail.textContent = context;
            link.href = href;
            link.append(label, detail);
            item.append(link);
            return item;
        }));
        if (!matches.length) status.textContent = 'No results. Try a different search.';
        else if (terms.length && matches.length > visible.length) status.textContent = `Showing ${visible.length} of ${matches.length} results. Keep typing to narrow the search.`;
        else if (terms.length) status.textContent = `${matches.length} ${matches.length === 1 ? 'result' : 'results'}.`;
        else status.textContent = '';
    }

    function open(button = document.activeElement) {
        if (dialog.open) return;
        opener = button;
        entries ||= destinations();
        input.value = '';
        render();
        dialog.showModal();
        input.focus();
    }

    for (const button of document.querySelectorAll('[data-open-palette]')) {
        button.hidden = false;
        button.addEventListener('click', () => open(button));
    }
    input.addEventListener('input', render);
    dialog.querySelector('[data-close-palette]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
        if (!opener || dialog.open) return;
        const focus = opener.getClientRects().length ? opener : opener.closest('details')?.querySelector('summary');
        focus?.focus({ preventScroll: true });
    });
    list.addEventListener('click', event => {
        if (!event.target.closest('a') || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        opener = null;
        dialog.close();
    });
    dialog.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !event.isComposing) {
            event.preventDefault();
            dialog.close();
            return;
        }
        const links = [...list.querySelectorAll('a')];
        const index = links.indexOf(document.activeElement);
        if (event.key === 'ArrowDown' && (index >= 0 || event.target === input)) {
            event.preventDefault();
            links[Math.min(index + 1, links.length - 1)]?.focus();
        } else if (event.key === 'ArrowUp' && index >= 0) {
            event.preventDefault();
            (links[index - 1] || input).focus();
        } else if (event.key === 'Enter' && event.target === input && !event.isComposing) {
            event.preventDefault();
            links[0]?.click();
        }
    });
    document.addEventListener('keydown', event => {
        if (event.defaultPrevented || event.repeat || event.isComposing || event.key.toLowerCase() !== 'k'
            || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey
            || event.target.closest?.('input, textarea, select, [contenteditable], dialog')) return;
        event.preventDefault();
        open();
    });
}
