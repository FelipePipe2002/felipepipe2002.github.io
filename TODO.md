# Portfolio backlog

Current design guidance lives in [DESIGN.md](DESIGN.md). Baseline screenshots, findings, and verification are documented in [DESIGN_AUDIT.md](DESIGN_AUDIT.md).

## Verification and release

- [ ] **P0 · Native screen-reader check**. Verify navigation, palette focus, skill and milestone selection, and copy announcements in a foreground browser with NVDA. Record the browser and reader versions.
- [ ] **P0 · Production smoke test**. On the next release, check both experiences, the saved return path and representative deep links on the deployed URL. Record the deployed commit and rollback reference.
- [ ] **P1 · Medical Appointments link**. Confirm the university URL from a network where the service is reachable. Update the project record if the university supplies a replacement.

## Performance and project media

- [ ] **P1 · Mobile Overview transfer**. Bring the cold Overview closer to the 125 KiB compressed transfer target while retaining a readable astrolabe. The visual audit measured about 166 KiB at 1× and 196 KiB at 2×. Recheck 390 × 844 cold loads, LCP, and layout stability after changes.
- [ ] **P2 · Desk scroll animation**. Refine the parchment unfold and its color transition into the Codex. Exercise the existing handoff with normal and reduced motion after any visual changes.
- [ ] **P2 · Real project captures**. Add approved application or gameplay captures as they become available. Prioritize Medical Appointments, Campaign Manager and The First Fortress. Follow the [asset specifications](assets/codex/ART-DIRECTION.md).
