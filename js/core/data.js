// Loads portfolio content from data/. Both views read only from here.
//
//   data/profile.json                     profile, skills, experience, education, contact
//   data/projects/index.json              ordered list of project folders
//   data/projects/<folder>/project.json   { id, name, description, liveUrl?, repoUrl? }
//   data/projects/<folder>/README.md      project details (rendered with Portfolio.markdown)
(function () {
    'use strict';

    const DATA_ROOT = 'data';
    // Revalidate with the server on every load (cheap 304s) so a deploy is visible right away.
    const FETCH_OPTIONS = { cache: 'no-cache' };

    let profilePromise = null;
    let projectsPromise = null;
    const readmePromises = new Map();

    async function fetchFile(url, format) {
        const response = await fetch(url, FETCH_OPTIONS);
        if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
        return format === 'json' ? response.json() : response.text();
    }

    // Remembers a successful load, but forgets a failed one so it can be retried.
    function retryable(load, reset) {
        return load().catch(error => {
            reset();
            throw error;
        });
    }

    function loadProfile() {
        profilePromise = profilePromise || retryable(
            () => fetchFile(`${DATA_ROOT}/profile.json`, 'json'),
            () => { profilePromise = null; }
        );
        return profilePromise;
    }

    function normalizeProject(project, folder) {
        if (!project || !project.id || !project.name || !project.description) {
            throw new Error(`project.json in "${folder}" needs id, name and description`);
        }
        if (project.id !== project.id.toLowerCase()) {
            console.warn(`Project id "${project.id}" should be lowercase (terminal commands are lowercased).`);
        }
        return { ...project, folder, basePath: `${DATA_ROOT}/projects/${folder}/` };
    }

    async function fetchProjects() {
        const folders = await fetchFile(`${DATA_ROOT}/projects/index.json`, 'json');
        const results = await Promise.allSettled(folders.map(folder =>
            fetchFile(`${DATA_ROOT}/projects/${folder}/project.json`, 'json').then(project => normalizeProject(project, folder))
        ));

        return results.flatMap((result, index) => {
            if (result.status === 'fulfilled') return [result.value];
            console.warn(`Skipping project "${folders[index]}":`, result.reason);
            return [];
        });
    }

    function loadProjects() {
        projectsPromise = projectsPromise || retryable(fetchProjects, () => { projectsPromise = null; });
        return projectsPromise;
    }

    function loadProjectReadme(project) {
        if (!readmePromises.has(project.id)) {
            readmePromises.set(project.id, retryable(
                () => fetchFile(`${project.basePath}README.md`, 'text'),
                () => readmePromises.delete(project.id)
            ));
        }
        return readmePromises.get(project.id);
    }

    window.Portfolio.data = { loadProfile, loadProjects, loadProjectReadme };
})();
