# EVIDENCE.md (per-task, lives in `<project>/.jstack/tasks/<id>/`, gitignored)

Gate `scripts/proof-lint.mjs` cross-checks shots plus asserts against this file. Record each proof run when it happens, never batched at close.

## Proof runs

- No green runs recorded yet. Per run: run ID plus timestamp, command plus exit plus SHA.

## Shots

- No shots recorded yet. One line per `proof/shots/<viewport>/NN_name.png`, mirrored in proof/results.json:
  `- proof/shots/1440/01_home.png | state: home | viewport: 1440 | strategy: playwright | proves: home renders without overflow`

## Responsive UI proof

Per viewport, numbers from `asserts.responsive` in proof/results.json. A screenshot alone does not fill a row. See design/ui-proof.md A4.

| viewport | document overflow | dialog overflow | worst inner-control overflow (selector, px, edge) |
| --- | --- | --- | --- |
| 1440 | 0px | 0px | none |
| 768 | 0px | 0px | none |
| 390 | 0px | 0px | none |

## Human corrections

- No corrections yet. One line per human correction: `- class: <defect class> | correction: <what was wrong> | assertion: <assertion added>`.
- Two-strike: a second correction in the same class needs a new assertion, mirrored in `humanCorrections` in proof/results.json.

## Visual gate

- No visual gate recorded yet. Two consecutive shots of the real dialog before and after the fix at the working width:
  `- Working width: 1440`
  `- State: settings dialog open`
  `- Strategy: playwright`
  `- Before: ![before](proof/shots/1440/02_dialog-before.png)`
  `- After: ![after](proof/shots/1440/03_dialog-after.png)`
  `- Proves: the footer no longer overlaps the save button`
- Opt out only for a non-visual change with `visual-gate: not-applicable` plus `visual-gate-reason` in SPEC.md.

## Deliverable index

- No sub-task archives yet. `jstack subtask close` moves that cycle's PROGRESS and EVIDENCE section to `subtasks/<D.n>/` and leaves one line per deliverable here.

## Supersessions

- No supersessions recorded yet. One line per moved fixture or baseline number: old value, new value, why it moved, mirrored in DECISIONS.md.

## Risks

- No risks recorded yet.

## Unverified

- No unverified claims recorded yet. Owner plus next check per item.
