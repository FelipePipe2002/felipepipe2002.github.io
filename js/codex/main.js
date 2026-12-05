import { createProjectArchive } from './projects.js';
import { createSpellbook } from './skills.js';
import { enablePalette } from './palette.js';
import { enableNexus } from './nexus.js';
import { createJourney } from './journey.js';

const main = document.getElementById('content');
const menu = document.getElementById('codex-sections');
const tabs = document.getElementById('codex-tabs');
const tabLinks = [...tabs.querySelectorAll('[data-codex-section]')];
const sectionLinks = [...document.querySelectorAll('[data-codex-section]')];
const views = new Map([...main.querySelectorAll('[data-codex-view]')].map(view => [view.id, view]));
const anchors = new Map([...main.querySelectorAll('[data-codex-anchor]')].map(anchor => [anchor.id, anchor]));
const anchorLinks = main.querySelectorAll('[data-codex-anchor-link]');
const overview = views.get('nexus');
const archive = createProjectArchive(views.get('projects').querySelector('[data-quest-log]'));
const prepareSpellbook = createSpellbook(views.get('skills').querySelector('[data-spellbook]'), () => {
    if (!activeFragment?.startsWith('skill-')) return;
    activeFragment = 'skills';
    history.replaceState(history.state, '', '#skills');
});
const missingProject = document.getElementById('missing-project');
const prepareJourney = createJourney(views.get('journey').querySelector('[data-journey]'));
const notePages = [...views.get('notes').querySelectorAll('[data-note]')];
const noteLinks = [...views.get('notes').querySelectorAll('.notes-index a')];
let activeNote = notePages[0];
const pageTitle = 'The Adventurer’s Codex';
let activeView;
let activeFragment;

function restoreGrimoireLinks() {
    try {
        const saved = sessionStorage.getItem('grimoire-cv-return');
        if (!saved) return;
        const home = new URL('./', location.href);
        const returnTo = new URL(saved, home);
        const paths = ['', 'index.html', 'prototype/', 'prototype/index.html'].map(path => home.pathname + path);
        if (returnTo.origin !== home.origin || !paths.includes(returnTo.pathname)) return;
        document.querySelectorAll('[data-grimoire-link]').forEach(link => { link.href = returnTo.href; });
    } catch { /* Storage is optional. The links already point to the cover. */ }
}

function enableEmailCopy() {
    const email = document.querySelector('[data-contact-email]');
    const copy = document.querySelector('[data-contact-copy]');
    if (!email || !copy || !navigator.clipboard?.writeText) return;

    const button = copy.querySelector('button');
    const status = copy.querySelector('[role=status]');
    const envelope = copy.closest('.codex-correspondence');
    button.addEventListener('click', async () => {
        if (button.hasAttribute('aria-disabled')) return;
        button.setAttribute('aria-disabled', 'true');
        status.textContent = '';
        envelope.removeAttribute('data-email-copied');
        try {
            await navigator.clipboard.writeText(email.textContent.trim());
            status.textContent = 'Email address copied.';
            envelope.setAttribute('data-email-copied', '');
        } catch {
            status.textContent = 'Copy unavailable. Select the email address to copy it manually.';
        } finally {
            button.removeAttribute('aria-disabled');
        }
    });
    copy.hidden = false;
}

function enableRavenSeal() {
    const seal = document.querySelector('[data-raven-seal]');
    seal.addEventListener('click', () => {
        seal.setAttribute('aria-pressed', String(seal.getAttribute('aria-pressed') !== 'true'));
    });
    seal.hidden = false;
}

function showNote(anchor) {
    activeNote = anchor?.closest('[data-note]') || activeNote;
    for (const note of notePages) note.hidden = note !== activeNote;
    const heading = activeNote?.querySelector('h2');
    for (const link of noteLinks) link.toggleAttribute('data-picked', readFragment(link.hash) === heading?.id);
}

function readFragment(hash) {
    const fragment = hash.slice(1);
    try {
        return decodeURIComponent(fragment);
    } catch {
        return fragment;
    }
}

function showView(focus, repeat = false) {
    const fragment = readFragment(location.hash);
    const anchor = anchors.get(fragment);
    const view = views.get(fragment) || anchor?.closest('[data-codex-view]')
        || (fragment.startsWith('project-') ? missingProject : overview);
    if (view === activeView && fragment === activeFragment && !repeat) return;

    const previousView = activeView;
    const previousProject = previousView?.hasAttribute('data-project-view');
    const isProject = view.hasAttribute('data-project-view');
    const returningToArchive = view.id === 'projects' && previousProject;
    if (previousView?.id === 'projects' && view !== previousView) archive.leave();

    if (!previousView) {
        for (const routeView of views.values()) routeView.hidden = routeView !== view;
    } else if (previousView !== view) {
        previousView.hidden = true;
    }
    view.hidden = false;
    if (view.id === 'skills') prepareSpellbook(anchor);
    if (view.id === 'journey') prepareJourney(anchor);
    if (view.id === 'notes') showNote(anchor);
    for (const image of view.querySelectorAll('img[data-codex-art]')) {
        if (image.closest('[hidden]')) continue;
        if (image.dataset.srcset) image.srcset = image.dataset.srcset;
        image.src = image.dataset.codexArt;
        image.removeAttribute('data-codex-art');
    }
    activeView = view;
    activeFragment = fragment;
    menu.open = false;

    const section = isProject || view === missingProject ? 'projects' : view.id;
    tabs.style.setProperty('--current-tab', tabLinks.findIndex(link => link.dataset.codexSection === section));
    for (const link of sectionLinks) {
        if (link.dataset.codexSection === section) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    }
    for (const link of anchorLinks) {
        if (view.contains(link) && (link.hasAttribute('data-picked') || (anchor && readFragment(link.hash) === fragment))) {
            link.setAttribute('aria-current', 'location');
        }
        else link.removeAttribute('aria-current');
    }
    const heading = view.querySelector('h1');
    document.title = `${heading.textContent} · ${pageTitle}`;
    const scroll = view.id === 'projects' && previousView !== view ? archive.enter() : 0;
    if (anchor) {
        const keepContext = view.id === 'skills' || (view.id === 'journey' && previousView === view);
        anchor.scrollIntoView({ block: keepContext ? 'nearest' : 'start' });
    }
    else window.scrollTo(0, scroll);

    if (focus) {
        const archiveLink = returningToArchive && archive.projectLink(previousView.id);
        (archiveLink || anchor || heading).focus({ preventScroll: true });
        if (archiveLink) archiveLink.scrollIntoView({ block: 'nearest' });
    }
}

document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href^="#"]');
    if (menu.open && !menu.contains(event.target)) menu.open = false;
    const href = link?.getAttribute('href');
    const fragment = readFragment(href || '');
    if (href === '#content') {
        event.preventDefault();
        main.focus({ preventScroll: true });
        main.scrollIntoView({ block: 'start' });
    } else if (views.has(fragment) || anchors.has(fragment)) {
        event.preventDefault();
        if (link.hasAttribute('data-back-to-archive') && history.state?.codexProjectOrigin) {
            history.go(-(history.state.codexArchiveDistance || 1));
            return;
        }
        if (location.hash !== href) {
            if (activeView?.id === 'projects' && fragment !== 'projects') archive.leave();
            const fromArchive = activeView?.id === 'projects' && views.get(fragment)?.hasAttribute('data-project-view');
            const withinDossier = anchors.get(fragment)?.closest('[data-project-view]') === activeView;
            const origin = fromArchive ? archive.entryKey() : withinDossier ? history.state?.codexProjectOrigin : null;
            const distance = fromArchive ? 1 : (history.state?.codexArchiveDistance || 1) + 1;
            history.pushState(origin ? { codexProjectOrigin: origin, codexArchiveDistance: distance } : null, '', href);
        }
        showView(true, true);
    }
});

menu.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !menu.open) return;
    event.preventDefault();
    menu.open = false;
    menu.querySelector('summary').focus();
});

menu.addEventListener('focusout', event => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
});

restoreGrimoireLinks();
enableEmailCopy();
enableRavenSeal();
enablePalette();
enableNexus(overview);
history.scrollRestoration = 'manual';
showView(false);
document.documentElement.classList.add('codex-enhanced');
window.addEventListener('popstate', () => showView(true));
window.addEventListener('hashchange', () => showView(true));
