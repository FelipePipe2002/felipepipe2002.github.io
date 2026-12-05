const marginalia = {
    'note-how-i-work': ['notes-approach', '#character', 'Character Sheet', 'approach'],
    'note-main-focus': ['notes-focus', '#projects', 'Quest Log', 'focus'],
    'note-technologies-i-want-to-grow-with': ['notes-learning', '#skills', 'Spellbook', 'learning'],
    'work-preferences': ['notes-work', '#journey', 'Experience and education', 'work']
};
module.exports = function renderNotes(notes, esc) {
    const subjects = notes.map(note => ({
        ...note, anchor: note.id === 'work-preferences' ? 'work-preferences'
            : `note-${note.id || note.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
    }));
    return `<div class="notes-edition" data-notes-edition>
        <nav class="notes-index" aria-label="Note subjects">
            <ul>${subjects.map(subject => `<li><a href="#${esc(subject.anchor)}" data-codex-anchor-link>${esc(subject.title)}</a></li>`).join('')}</ul>
        </nav>
        <div class="notes-pages">
            ${subjects.map(subject => {
                const [statement, ...details] = subject.items;
                const [art, destination, label, layout] = marginalia[subject.anchor] || [];
                return `<article class="notes-page" data-note${layout ? ` data-note-layout="${layout}"` : ''}>
                    <div class="notes-lead">
                        <h2 id="${esc(subject.anchor)}" tabindex="-1" data-codex-anchor>${esc(subject.title)}</h2>
                        ${statement ? `<blockquote><p>${esc(statement)}</p></blockquote>` : ''}
                    </div>${art ? `
                    <figure class="notes-engraving"><img class="notes-sketch" data-codex-art="assets/codex/${art}.webp" alt="" width="450" height="300" decoding="async"></figure>` : ''}
                    <div class="notes-marginalia">
                        ${details.map(item => `<p>${esc(item)}</p>`).join('')}
                        ${destination ? `<a class="codex-text-link" href="${destination}">${label}</a>` : ''}
                    </div>
                </article>`;
            }).join('')}
        </div>
    </div>`;
};
