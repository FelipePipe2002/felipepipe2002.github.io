export function createJourney(root) {
    if (!root?.dataset.journeyDefault) return () => {};
    const stage = root.querySelector('[data-journey-stage]');
    const timeline = root.querySelector('[data-journey-timeline]');
    const controls = root.querySelector('[data-journey-controls]');
    const slot = stage.querySelector('[data-journey-entry]');
    const buttons = [...controls.querySelectorAll('[data-journey-mode]')];
    const links = [...stage.querySelectorAll('[data-codex-anchor-link]')];
    const segments = [...stage.querySelectorAll('[data-journey-segment]')];
    const studyRoute = stage.querySelector('[data-journey-branch]');
    let active = document.getElementById(root.dataset.journeyDefault);
    let originalPlace;
    let mode = 'map';

    function placeEntry() {
        if (mode === 'map') {
            if (active.parentElement !== slot) {
                originalPlace = document.createComment('Selected milestone');
                active.before(originalPlace);
                slot.append(active);
            }
        } else if (originalPlace) {
            originalPlace.replaceWith(active);
            originalPlace = null;
        }
        stage.hidden = mode !== 'map';
        timeline.hidden = mode === 'map';
    }

    function markSelection() {
        const matching = links.find(link => link.hash.slice(1) === active.id);
        const studying = matching?.hasAttribute('data-journey-study') ?? false;
        const index = studying ? Math.floor((segments.length + 1) / 2) : Number(matching?.dataset.journeyPoint ?? 0);
        for (const link of links) link.toggleAttribute('data-picked', link === matching);
        for (const segment of segments) segment.toggleAttribute('data-lit', Number(segment.dataset.journeySegment) < index);
        studyRoute?.toggleAttribute('data-lit', studying);
    }

    for (const button of buttons) button.addEventListener('click', () => {
        mode = button.dataset.journeyMode;
        for (const control of buttons) control.setAttribute('aria-pressed', String(control === button));
        placeEntry();
    });
    controls.hidden = false;
    placeEntry();
    markSelection();
    return anchor => {
        if (!anchor || anchor === active) return;
        if (originalPlace) {
            originalPlace.replaceWith(active);
            originalPlace = null;
        }
        active = anchor;
        placeEntry();
        markSelection();
    };
}
