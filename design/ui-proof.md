# UI proof, mandatory

## Layout standard
- Proof lives at `<project>/proof/`: run script, `results.json`, `shots/`.
- Never under `app/` or `app/web/`. Code stays in `app/`, proof at project root.
- Shots split by viewport: `shots/1440/`, `shots/768/`, `shots/390/`.
- File names carry journey order: `NN_name.png`, 2 digits, under 100 shots.
- Number in capture order within each viewport folder.
- `results.json` stores `proof/shots/<viewport>/NN_name.png` paths plus hashes.
- `EVIDENCE.md` tables use the same paths. Rerun regenerates everything.

## Proof ops, ports and processes
- Proof servers are ephemeral: script starts its own API plus web, stops both at exit.
- Never reuse another project's server: `reuseExistingServer: false` or equivalent.
- Never kill a PID the script did not spawn. No blind taskkill by port.
- Default local ports per project are documented in its README; proof uses strict or fallback ports and records the used ports in `results.json`.
- No background servers left running after a run. Verify with a port check.

## Route-vs-shot coverage
- Proof script asserts every app route has at least 1 screenshot.
- Proof script fails on any shot that maps to no route or state (orphan page).
- Coverage result stored in `results.json` as `shotCoverage: {routes, orphanShots, pass}`.

## A. Objective DOM and style assertions, Playwright, no guesswork
- Assert `document.scrollingElement.scrollWidth <= window.innerWidth` at 1440, 768, 390.
- Record it per viewport as `asserts.overflow: {"1440": true, "768": true, "390": true}` in `proof/results.json`; the old global `overflowOk` boolean no longer passes proof-lint.
- Assert each scroll container too, not only document.
- Assert computed `fontFamily`, `fontSize`, `lineHeight` on body, headings, inputs, buttons.
- Assert contrast plus surface separation on muted labels, badges, inputs.
- Assert touch target boxes `>= 44px` via bounding box, hard floor.
- Assert console errors empty plus failed requests empty.
- Seed realistic fixtures: long names, long emails, 200 char titles, empty lists, error banners.
- Cover states: loading, empty, error, success, disabled, hover, `:focus-visible`, open dialog.
- Capture 1440, 768, 390 in normal data plus dense data.
- Enforcement is mechanical: proof-lint fails a proof missing any of the three viewports, and gate fails a project with no `proof/results.json` unless `spec.md` records `no-ui-proof: true` plus a `no-ui-proof-reason`.
- Main page views capture full page. State shots (dialog, focus, hover, loading, error, empty) stay viewport.
- Forms capture full page plus one scrolled shot showing below-fold fields.
- Script each state open, assert element visible, then capture.

## B. Visual taste and readability rubric, per screenshot
- Typography and readability:
  - Clear hierarchy across title, section, body, caption.
  - Prose `lineHeight` 1.45 to 1.6.
  - Desktop line measure about 55 to 75 chars, no full width 1440px text walls.
  - Crisp foreground plus background contrast on labels, badges, inputs.
- Spacing, density, rhythm:
  - Consistent padding plus vertical section rhythm.
  - No cramped cards, deliberate breathing room.
- Alignment and wrapping:
  - Clean baseline and grid alignment for labels, inputs, icons, tables, buttons.
  - No accidental two line button wraps, no awkward truncation, no sub pixel drift.
- Visual restraint and anti slop:
  - Calm cohesive surface hierarchy.
  - No competing badge colors, no excess shadows, no decorative icon clutter, no generic AI template.
  - Slop blocklist stays: default Inter, indigo button, purple gradient, 3 icon cards under centered hero, glass plus glow with no function.

## C. Strict review output, no rubber stamp
- Ban vague approvals such as looks clean and readable.
- Per screenshot require viewport plus region per observation.
- Require pass or fail per rubric axis, 4 axes total.
- Require top 1 to 3 concrete polish items before sign off.
- Each item names element, viewport, fix, recapture image.
- No done without linked images plus green rerun.
- Tokens locked before code, component inventory with reuse reason, one ref per page.

## D. Comparison canvas plus fuzz (where applicable)
- Canvas states are routes: slider 0/50/100, onion opacity on/off, heat toggle on/off, dense data. Each needs a shot; orphan canvas state fails like orphan route.
- Diff tolerance recorded per run: pixel-diff percent, anti-flake rule (fonts, animation freeze), fail-chip threshold. Hash alone never proves parity.
- results.json shots carry {file, route}: every shot names its route, every route has at least 1 shot, orphans fail. proof-lint enforces this shape.
- Fuzz oracle fixed at G0: seed, valid/invalid split, stop rule (crash vs wrong cents vs missing ruleId), results path in proof/results.json. Fuzz failures block sign-off.
- Numeric bounds required in spec criteria: units plus min/max (dx/dy px cap, file MB, rule count, timeout secs). Bounded without numbers fails G0.

## E. Taste drift plus screenshot honesty (greenfield eval lane)

- Token-change test: change primary color plus radius token once, rebuild, recapture. Everything updates or the token is not a token. Hardcoded values fail review.
- 10th-screen check: the 10th screen must look like the 1st. New popover, dialog, or settings area reuses existing primitives plus patterns, with reuse reason recorded. Consistency drift fails review.
- State honesty: every claimed state (empty, loading, error, partial, offline, disabled, hover, focus-visible, open dialog) needs a scripted open plus visible assert plus shot. Claimed-but-unshot states fail proof.
- Screenshot honesty: reviewer opens the image files, never trusts hashes alone. Vague approvals such as looks clean stay banned per section C.
