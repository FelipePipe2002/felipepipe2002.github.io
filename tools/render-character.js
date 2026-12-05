module.exports = function renderCharacter(profile, { esc, icon, skillHref }) {
    const education = profile.education[0];
    const facts = [
        ['Role', profile.role],
        ['Location', profile.location],
        education && ['Education', education.title, education.period]
    ].filter(Boolean);
    const focus = ['C++', 'Java', 'Spring Boot'].filter(label =>
        profile.skills.some(group => group.items.includes(label))
    );
    const aspects = [
        {
            title: 'Technical focus', icon: 'M14 2v24M2 14h24M14 4l4 6 6 4-6 4-4 6-4-6-6-4 6-4Z',
            content: `<p>${esc(profile.currentFocus)}</p>
                <p class="character-crosslinks">${focus.map(label => `<a href="${skillHref(label)}">${esc(label)}</a>`).join('')}</p>`
        },
        {
            title: 'Interests', icon: 'M14 4c3 0 8 5 8 10s-5 10-8 10-8-5-8-10S11 4 14 4Zm0 1v18M8 10h12M8 18h12',
            content: `<ul>${profile.interests.map(interest => `<li>${esc(interest)}</li>`).join('')}</ul>`
        }
    ];
    return `<div class="character-stage">
        <div class="character-ledger">
            <h2>${esc(profile.name)}</h2>
            <p class="character-summary">${esc(profile.summary)}</p>
            <dl class="character-facts">
                ${facts.map(([label, value, detail]) => `<div><dt>${label}</dt><dd>${esc(value)}${detail ? `<small>${esc(detail)}</small>` : ''}</dd></div>`).join('')}
            </dl>
            <h3>Languages</h3>
            <dl class="character-languages">${profile.languages.map(language =>
                `<div><dt>${esc(language.name)}</dt><dd>${esc(language.level)}</dd></div>`
            ).join('')}</dl>
        </div>
        <div class="character-armorial">
            <figure class="character-crest">
                <img data-codex-art="assets/codex/architect-crest.webp"
                    data-srcset="assets/codex/architect-crest-compact.webp 368w, assets/codex/architect-crest.webp 688w"
                    sizes="(max-width: 640px) 64vw, min(32vw, 20rem)" width="688" height="860"
                    alt="The Architect’s Crest, a blue enamel shield engraved with a brass compass and drafting lines" decoding="async">
            </figure>
            <section class="character-attributes" aria-labelledby="character-attributes-title">
                <h2 id="character-attributes-title" class="codex-visually-hidden">Focus and interests</h2>
                ${aspects.map(aspect => `<section class="character-attribute">
                    <h3>${icon({ path: aspect.icon })}<span>${aspect.title}</span></h3>
                    <div class="character-attribute-copy">${aspect.content}</div>
                </section>`).join('')}
                ${profile.notes.some(note => note.id === 'work-preferences') ? '<a class="codex-text-link character-work-link" href="#work-preferences">Work preferences</a>' : ''}
            </section>
        </div>
    </div>`;
};
