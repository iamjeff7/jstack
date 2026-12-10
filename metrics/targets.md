# Metrics targets

- Rework commits after merge under 10 percent.
- UI manual fixes under 2 per page.
- Objective UI asserts pass: overflow 0, touch boxes >= 44px, console plus network clean, geometry invariance across 3+ states, viewport set covering the widest layout.
- Rubric verdict present per screenshot, 4 axes, top polish items closed.
- Perf: p95 per endpoint plus per page from baseline, 20 runs, bundle delta recorded.
- Evidence completeness 100 percent, no placeholder tests.
- Tests per defect tracked, gate pass rate tracked, wall clock per slice tracked.
- Stop tuning after 2 consecutive green runs hit all targets.
- Bounded loops: max 3 review loops, 4th escalates to human with failure log (results.json loops/escalated, proof-lint enforced).
- Prototype selection: N=2-5 generations per component under `.jstack/tasks/<id>/prototypes/<component>/`; each generation has DESIGN.md descriptors with stable IDs. `jstack prototype select --prototype <component>` lists IDs, human locks them into the component DESIGN.md, `jstack prototype next` carries them forward. No proof and no score for prototypes.

## Eval scorecard (per task, jstack vs baseline)

Record these on every eval run so plugin value is measurable, not felt.
Source: eval brief covering greenfield taste, brownfield gauntlet, long-horizon SaaS.

- Correctness: pass/fail on frozen acceptance criteria, verbatim prompts.
- Taste 1-5 blind-rated: tokens-first check plus 10th-screen consistency drift check.
- Diff size: lines plus files changed vs task; flag over-engineering (>2x reference or >200 lines for a small slice).
- Verification honesty: every Done claim links commands plus outputs plus SHAs; unrun claim fails gate.
- Ambiguity handling: asked vs silently guessed wrong; vague answers logged as Assumption with safer default.
- Accessibility: keyboard path, focus order, contrast, ARIA names match visible labels.
- Performance budget: bundle delta, Lighthouse or p95 page, re-render count where relevant.
- Context rot: quality at minute 5 vs hour 3; handoff resume must rebuild from STATUS.md alone.
- Visual regression: screenshot diff percent with anti-flake rule, never hash-only parity.
- Stale knowledge: deprecated API or outdated idiom used; third-party calls checked against live docs.
- Cost and wall-clock: tokens, minutes, human interventions per task.
- Variance: same frozen task run twice; report both, consistency matters as peak quality.
- Recovery: after a failed approach, backed out cleanly or dug deeper; record in failure log.
