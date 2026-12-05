const aliases = new Map([['c++20', 'c++'], ['c++23', 'c++']]);

function readTechnologyLabels(readme) {
    const section = readme.split(/^#{1,2}[ \t]+/m).find(part => /^Technolog(?:ies|y Stack)\b/i.test(part)) || '';
    return [...new Set([...section.matchAll(/`([^`]+)`/g)].map(match => match[1]))];
}

function technologyKey(label) {
    const key = label.trim().toLowerCase().replace(/\s+/g, ' ');
    return aliases.get(key) || key;
}

function profileSkillKey(label) {
    const learning = label.trim().match(/^learning\s+(.+?)(?:\s+with\s+.+)?$/i);
    return technologyKey(learning ? learning[1] : label);
}

function skillFragment(key) {
    return `skill-${key.replaceAll('~', '~~').replaceAll(' ', '~s')}`;
}

// Group evidence by technology and project while preserving the labels in each README.
function projectTechnologyIndex(projects) {
    const index = new Map();
    for (const project of projects) {
        const labelsByKey = new Map();
        for (const label of new Set(project.technologies)) {
            const key = technologyKey(label);
            if (!key) continue;
            if (!labelsByKey.has(key)) labelsByKey.set(key, []);
            labelsByKey.get(key).push(label);
        }
        for (const [key, labels] of labelsByKey) {
            if (!index.has(key)) index.set(key, []);
            index.get(key).push({ project, labels });
        }
    }
    return index;
}

module.exports = { readTechnologyLabels, technologyKey, profileSkillKey, skillFragment, projectTechnologyIndex };
