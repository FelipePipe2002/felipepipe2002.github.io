# The Adventurer’s Codex design specification

## Purpose and audience

Help a recruiter or engineering peer find the developer’s skills, experience, projects and contact details quickly. Give an interested visitor a more atmospheric route through the same evidence. The professional information lives in `data/` and the existing route model. The Codex is the alternative to the Grimoire. Its styles, art and interactions are scoped to `cv.html`.

## Personality and approved artwork

A late-night study with midnight-blue surfaces, aged brass and a few objects brought close to the light. Clear prose, restrained diagrams and artifact-specific interactions establish character. The detailed Overview astrolabe, the Journey landscape and its original landmarks, the engraved raven, and the subjects of Author’s Notes are approved anchors. The Character Sheet uses the Architect’s Crest, an original blue-enamel heraldic artifact with no human imagery. The Home Finance icon is a genuine project asset. Project plates use accurate captions to identify concept artwork and architecture illustrations.

## Palette and typography

- Use the shared tokens in `css/codex.css`. Obsidian `#0a0d12` grounds the midnight environment, slate `#171e28` is an interactive surface, ivory `#f1ece1` is primary text, and silver `#a3abb7` and muted `#a9afba` are readable secondary text. Use brass `#967746` for edge detail, gold `#c6a365` for markers and champagne `#e2c895` for controls and selected text.
- Let artwork carry its own light. A cool local wash behind the astrolabe, enamel crest or atlas is purposeful. Keep the room consistent between tabs. A guide path or selected star may have its own functional accent. Keep contrast controls in CSS and measure rendered text where it sits over artwork.
- Cinzel is the display face for the chapter title, developer’s name and occasional artifact labels. System sans is the reading and interaction face, normally 15–17 px with about 1.6 line height. EB Garamond is reserved for the Overview lead and selected Notes statements. Use the existing local assets. Scale headings with `rem` or clamps and allow titles to reflow at larger text settings.
- Use 13–14 px sentence-case metadata for dates, subjects, locations and captions. Use the mono token for C++, Vulkan version labels, code and compact stacks. Use semantic headings in sequence. The first visible chapter heading should usually be the actual chapter name.

## Composition and rhythm

- Keep the masthead as the common alignment edge. Align headers, controls and reading columns with the shared responsive gutter. Use about 8–12 px inside a small group, 16–24 px between related groups, and 32–56 px for separating distinct reading areas at desktop sizes.
- Overview is an introduction, instrument and one context preview. Its large shape has breathing space without pushing the recruiter’s first actions below it. On phones the name, role and project action come first.
- A Character Sheet is a dossier. Group identity, biography and recorded facts together, and let focus and interests share a region with the crest. Image and attributes have one composition.
- The Spellbook reads as a chart, while the Technical Index reads as a compact reference. Category marks convey meaningful groups. Interactive stars are individual controls. Decorative connect-the-dot art carries no dependency or proficiency claims.
- The Quest Log is a browsing workspace with a stable index and preview. A landscape plate gets a wide crop. A small genuine app icon belongs beside the application’s own title. Dossier prose is a long-form reading area around 60–75ch. Diagrams can extend beyond it. The section rail stays compact.
- The Journey’s roads and labels locate dated events. Undated education appears on its own marked spur. Chronology also has a text layout. Author’s Notes are a quieter book spread, with imagery tied to the actual subject. Contact information and the raven are the two strong points of the contact page.

## Components and interaction

- Use the existing `codex-button`, `codex-field`, section controls and active states. Reserve an ivory or warm brass button for the clearest primary action on the current surface. Ordinary navigation can use a labelled link. Use a right or left direction mark where travel or return is helpful. An external arrow means the destination leaves the Codex.
- Keep one stable row geometry in lists. Use a visible text change plus a shaped or filled state for selection. Use a rail rule only where it separates a genuine column. A 1 px rule can define a table, map edge or control boundary. Simple paragraph spacing is sufficient inside a reading section.
- Use line icons for small navigation and control functions. Use actual illustrations or verified project media for focal art. Represent the developer with heraldry only. Captions state the image’s relationship to the work when important. Never suggest a real software screenshot with illustrative art.
- Keep current location, focus, hover, press and disabled states distinct. A circular focus ring around a medallion suits the target, and the label remains readable. Group controls and underlying anchors keep their accessible names. Preserve usable keyboard, pointer, and touch paths through the same actions.
- Motion explains the action. A lit path, brief ring movement or seal highlight belongs when it identifies a selection. A text slide on every content switch and an ambient loop beside prose are out of scope. Use mostly 150–300 ms state transitions and a slightly longer chart draw only where the result stays legible. Use transforms and opacity and respect `prefers-reduced-motion`.

## Responsive and verification

Use natural page flow at smaller widths and increased text sizes. Keep at least 44 px hit areas for compact mobile controls where practical, visible focus, logical keyboard order and the conventional lists. Avoid cutting text or requiring hover. Keep the five visual review sizes in [DESIGN_AUDIT.md](DESIGN_AUDIT.md). Confirm 200% text, forced colors, direct links, history, reduced motion and the Grimoire handoff. Load only relevant route art and reuse existing fonts.

## Project-specific AI design habits

Omit kickers that translate the active tab into another word above its title. Keep metadata only when it answers a useful question. Leave open reading space beside long prose. Avoid repeating the same colored wash, corner bracket, illustration banner, border and reveal on unrelated surfaces. Do not style publish dates and prose as code. An attractive image earns its place through a relationship to nearby content. Assess every revision against the recruiter’s task and the actual rendered screen.
