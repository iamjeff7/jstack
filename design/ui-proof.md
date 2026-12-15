# UI proof, mandatory

Long form for the canvas, diagram, axis, and overlay rules: `references/visuals.md`. Read it before building a canvas or chart.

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
- Shots and journeys may carry `deliverable: <ID>` matching `## Deliverables` in TASK.md: `D1`, `D1.1`, or `D1.1.1`. proof-lint and gate map sub-task and unit IDs to their parent deliverable, fail unknown IDs, require shot coverage for every tagged deliverable, and report a per-deliverable summary. A DONE deliverable needs at least one tagged proof entry.

## A. Objective DOM and style assertions, Playwright, no guesswork
- Assert `document.scrollingElement.scrollWidth <= window.innerWidth` at 1440, 768, 390.
- Record it per viewport as `asserts.overflow: {"1440": true, "768": true, "390": true}` in `proof/results.json`; the old global `overflowOk` boolean no longer passes proof-lint. The boolean is a summary only: A4 requires the numbers behind it.
- Assert each scroll container too, not only document, and assert every in-scope control inside its nearest clipping ancestor (A4).
- Assert computed `fontFamily`, `fontSize`, `lineHeight` on body, headings, inputs, buttons.
- Assert contrast plus surface separation on muted labels, badges, inputs.
- Assert touch target boxes `>= 44px` via bounding box, hard floor.
- Assert console errors empty plus failed requests empty.
- Assert canvas and diagram geometry is fixed: every node, slot, card, or label has a fixed px size and a fixed position, and values are clipped (nowrap plus ellipsis plus tabular numerals) instead of wrapped.
- Assert the bounding boxes of every canvas element are identical across at least three states. Record per element per state under `asserts.geometry`; long form in `references/visuals.md`.
- Assert every state carries a text label (badge, status word, status column), not only color, opacity, or border. A dimmed or recolored state that carries no text label fails proof.
- Assert rendered text, not only layout: grep rendered text for leftover units and stale labels, check computed style for state tokens, assert expected values per state.
- Assert the chart domain comes from the full dataset, not from what is revealed so far. A domain that grows with progress rescales the chart and moves existing marks.
- Assert dense axes get a label policy: label step chosen from the span, edge labels anchored, measured bounding-box pass hides colliding labels. No two labels may intersect.
- Assert interactive overlays follow one convention: one shared guide, not per-row copies, snapped to the data granularity, positioned absolutely, `pointer-events: none` where it must not block, hidden on leave, listeners bound exactly once.
- Seed realistic fixtures: long names, long emails, 200 char titles, empty lists, error banners.
- Cover states: loading, empty, error, success, disabled, hover, `:focus-visible`, open dialog.
- Capture 1440, 768, 390 in normal data plus dense data. The viewport set must cover the widest layout the design can produce: the fixed triple is insufficient for wide canvases, wide tables, and dashboards, so add a wide tier (1920) when content can exceed the 1440 column and a narrow tier (360) when the layout collapses.
- Extra tiers are measured, not new shot folders: assert overflow at each tier (extra widths are extra keys in `asserts.overflow`) plus geometry, and record each tier in `results.json` under `asserts.viewports` with its capture path and hash. The canonical 1440/768/390 shot folders stay as they are, so proof-lint keeps its floor.
- Enforcement is mechanical: proof-lint fails a proof missing any of the three viewports, and gate fails a project with no `proof/results.json` unless the spec records a lane. Login wall: `ui-proof: evidence-only` plus `ui-proof-reason`, with the EVIDENCE fields in A1. No UI at all: `no-ui-proof: true` plus `no-ui-proof-reason`. Every shot also carries the A2 fields and the A3 before/after pair fails closed.
- Main page views capture full page. State shots (dialog, focus, hover, loading, error, empty) stay viewport.
- Forms capture full page plus one scrolled shot showing below-fold fields.
- Script each state open, assert element visible, then capture.

## A1. Evidence-only UI lane, login wall
- Use only when a scripted Playwright run cannot authenticate. `SPEC.md` records `ui-proof: evidence-only` plus `ui-proof-reason: <why the script cannot log in>`.
- `EVIDENCE.md` carries the measured fields: `Viewport:` with 1440, 768, 390 (or the measured tiers), `Measured asserts:` with the DOM numbers, `Console status:` clean, `Commit under test:` a 7 to 40 char hex SHA, plus the `## Visual gate` section from A3.
- This is a task-level lane, not a silent skip. Missing or vague fields fail the gate. Chrome screenshots stay in EVIDENCE next to the measured asserts.
- The evidence-only lane carries the same `## Visual gate` section as A3 unless the spec records `visual-gate: not-applicable` plus `visual-gate-reason`.

## A2. Visual proof honesty
- A shot is a real browser screenshot captured by a real browser tool. A hand-written mockup, a static HTML render, or a path-only claim is not proof.
- Every entry in `proof/results.json` `shots` carries `state`, `viewport`, `strategy`, and `proves`. `strategy` names the capture tool: playwright, browser, chrome-devtools, puppeteer, webdriver, cdp, or selenium.
- `state` says what is on screen, `viewport` is the pixel width, `proves` says what the shot demonstrates. A shot with a vague `proves` such as "screenshot" fails.
- `EVIDENCE.md` mirrors every shot on one line: `- <path> | state: ... | viewport: ... | strategy: ... | proves: ...`.
- The shot file lives under the task proof folder and is referenced from `EVIDENCE.md`.
- If the app cannot render or the server cannot run, stop and report the blocker in the conversation and in `EVIDENCE.md` Unverified. A blocker is not an opt-out: do not claim visual proof, and the gate stays red.

## A3. DONE visual gate, before and after
- Any change that affects a rendered interface needs two consecutive screenshots of the real dialog, before and after the fix, at the user's working width.
- Record it in `proof/results.json` as `visualGate: {workingWidth, state, strategy, before, after, pass}`. `pass` is true only when the pair exists.
- `before` and `after` are entries in `shots`, in the same `shots/<workingWidth>/` folder, numbered `NN_...` then the next `NN`. Each shot state says before or after.
- Both files are PNGs whose pixel width equals `workingWidth`. A mockup or a differently sized image fails.
- `EVIDENCE.md` has a `## Visual gate` section: `Working width`, `State`, `Strategy`, `Before` embedded as an image, `After` embedded as an image, and `Proves`. A path without the image embed fails.
- `SPEC.md` records `working-width: <px>` when the working width is known. When present, proof-lint cross-checks it against `visualGate.workingWidth`.
- Opt out only when the change does not affect a rendered interface: `visual-gate: not-applicable` plus `visual-gate-reason` in `SPEC.md`. The `no-ui-proof` lane skips it.
- No screenshot, no DONE: proof-lint fails a missing pair, and `jstack subtask close` refuses to mark a deliverable DONE without it.

## A4. Box-level responsive proof, two-strike
- One overflow boolean is not proof. For every in-scope control record: the nearest clipping ancestor rect, the control rect, `scrollWidth`/`clientWidth` and `scrollHeight`/`clientHeight`, and the overflow delta with the offending edge (`left`, `right`, `top`, `bottom`, or `none`).
- Fail when a control rect falls outside its clipping ancestor, or when either scroll axis exceeds its client box, even if the document does not overflow. The offending edge is the edge with the largest positive delta.
- Record per viewport under `asserts.responsive` in `proof/results.json`:
  ```json
  "390": {
    "document": {"scrollWidth": 390, "clientWidth": 390},
    "dialog": {"scrollWidth": 280.8, "clientWidth": 280.8},
    "controls": [{
      "selector": ".focus-row",
      "ancestor": {"selector": ".focus-field", "rect": {"left": 55, "right": 335.8, "top": 200, "bottom": 240}},
      "control": {"rect": {"left": 55, "right": 335.8, "top": 204, "bottom": 236}, "scrollWidth": 280.8, "clientWidth": 280.8, "scrollHeight": 32, "clientHeight": 32},
      "edge": "none",
      "overflowPx": 0
    }],
    "worstControl": {"selector": ".focus-row", "overflowPx": 0, "edge": "none"}
  }
  ```
- `document` and `dialog` carry numeric `scrollWidth` and `clientWidth`. When no dialog is in scope, write `"dialog": "n/a"` plus `dialogReason`.
- `worstControl` is the maximum measured control overflow for that viewport: selector, px, edge. proof-lint recomputes it and fails a summary that understates the boxes.
- `asserts.overflow[vp]` stays the quick boolean, but it cannot be `true` when `asserts.responsive[vp]` measures overflow.
- Screenshots alone never satisfy this. A wrapped label, a clipped value, or a shortened label is a finding, not a fix.
- Two-strike rule: when a human corrects the same class of defect again, add a new assertion that would have caught it. Record `humanCorrections: [{class, correction, assertion}]` in `proof/results.json`. Repeating the previous assertion for the same class fails proof-lint.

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
  - One color, one meaning, decided at spec time, with the vocabulary rendered in the page as a legend. A color that means "not a special case" instead of "inactive/active" fails review.
  - Long form in `references/visuals.md`.

## C. Strict review output, no rubber stamp
- Ban vague approvals such as looks clean and readable.
- Per screenshot require viewport plus region per observation.
- Require pass or fail per rubric axis, 4 axes total.
- Require top 1 to 3 concrete polish items before sign off.
- Each item names element, viewport, fix, recapture image.
- No done without linked images plus green rerun.
- A viewport pass is not evidence on its own. The reviewer measures what the screenshot cannot show (element boxes, computed styles, rendered text) and records the numbers. A verdict without numbers is a rubber stamp.
- Tokens locked before code, component inventory with reuse reason, one ref per page.

## D. Comparison canvas plus fuzz (where applicable)
- Canvas states are routes: slider 0/50/100, onion opacity on/off, heat toggle on/off, dense data. Each needs a shot; orphan canvas state fails like orphan route.
- Canvas, chart, and diagram work follows `references/visuals.md`: fixed geometry, real structure shown, constraints drawn, labeled axes, one overlay convention.
- Diff tolerance recorded per run: pixel-diff percent, anti-flake rule (fonts, animation freeze), fail-chip threshold. Hash alone never proves parity.
- results.json shots carry {file, route}: every shot names its route, every route has at least 1 shot, orphans fail. proof-lint enforces this shape.
- Fuzz oracle fixed at SPEC: seed, valid/invalid split, stop rule (crash vs wrong cents vs missing ruleId), results path in proof/results.json. Fuzz failures block sign-off. Sweep the generator across seeds, not one lucky case.
- Generated or synthetic data satisfies the invariants of the system it stands in for: a generated deadline is reachable by the work it bounds. Proof asserts the invariant, not one sample.
- Numeric bounds required in spec criteria: units plus min/max (dx/dy px cap, file MB, rule count, timeout secs). Bounded without numbers fails SPEC.

## E. Taste drift plus screenshot honesty (greenfield eval lane)

- Token-change test: change primary color plus radius token once, rebuild, recapture. Everything updates or the token is not a token. Hardcoded values fail review.
- 10th-screen check: the 10th screen must look like the 1st. New popover, dialog, or settings area reuses existing primitives plus patterns, with reuse reason recorded. Consistency drift fails review.
- State honesty: every claimed state (empty, loading, error, partial, offline, disabled, hover, focus-visible, open dialog) needs a scripted open plus visible assert plus shot. Claimed-but-unshot states fail proof.
- Screenshot honesty: reviewer opens the image files, never trusts hashes alone. A viewport pass alone is not evidence, per section C. Vague approvals such as looks clean stay banned.
