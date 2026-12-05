export function enableNexus(root) {
    const destinations = [...root.querySelectorAll('[data-nexus-destination]')];
    const previews = [...root.querySelectorAll('[data-nexus-preview]')];
    const paths = [...root.querySelectorAll('[data-chart-route]')];
    const discovery = root.querySelector('.nexus-discovery');
    const selector = root.querySelector('[data-nexus-selector]');
    const select = selector.querySelector('select');
    let current = select.value;

    function preview(id) {
        if (id === current) return;
        current = id;
        select.value = id;
        for (const node of destinations) node.toggleAttribute('data-illuminated', node.dataset.nexusDestination === id);
        for (const path of paths) path.toggleAttribute('data-illuminated', path.dataset.chartRoute === id);
        for (const panel of previews) panel.hidden = panel.dataset.nexusPreview !== id;
    }

    for (const node of destinations) {
        node.addEventListener('focus', () => preview(node.dataset.nexusDestination));
        node.addEventListener('pointerenter', event => {
            if (event.pointerType !== 'touch' && !discovery.contains(document.activeElement)) {
                preview(node.dataset.nexusDestination);
            }
        });
    }
    select.addEventListener('change', () => preview(select.value));
    selector.hidden = false;
}
