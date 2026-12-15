# jstack core

Language agnostic delivery workflow. Replaces bstack.

## Task state layout

Per task, under `<project>/.jstack/tasks/<id>/`: TASK.md (metadata, `## Deliverables`, `## Tasks` map, `## Progress` cycles), RESEARCH.md, SPEC.md, EVIDENCE.md, proof/, plus `subtasks/<D.n>/` archives for closed cycles. PLAN.md and PROGRESS.md were merged into TASK.md; legacy copies fold on `jstack migrate`. The task directory name is the id (date plus slug derived from the ask), so file names stay simple.
Project-level, under `<project>/.jstack/`: STATUS.md (active task table), DECISIONS.md (shared memory), METRICS.md (optional metric contract), explainers/ (shared notebook), archive/tasks/ (closed bundles, never edited), archive/deltas/ (curator output).
Explainers is one shared notebook. A main task writes it directly. A side task stages under `.jstack/tasks/<id>/explainers/` and promotes only at close with `task close <id> --promote-explainer`. Changed shared files refuse promotion unless `--force`, which records the supersession.
Prototype rounds live under `.jstack/tasks/<id>/prototypes/<component>/DESIGN.md`, with numbered generation directories beside it. A confirmed generation is frozen: later work opens a new numbered directory instead of editing it. The component DESIGN.md holds `## Locked` and `## Rejected` descriptor IDs; `jstack prototype select --prototype <component>` lists IDs from generations, and `jstack prototype next --component <name>` carries locked IDs forward and refuses to start a component that omits them. Prototypes carry no proof; proof is only for the final task result.
Brownfield explainer HTML promotes with `jstack explainer promote <project> [--task <id>] [--apply]`; obvious `*explainer*` names move automatically, other human-facing HTML is only a candidate until named explicitly. `migrate` reports the same candidates on dry run.
Parallel tasks are separate task dirs. Same working tree only with disjoint `Owns:` globs in TASK.md. Side tasks use a git worktree for code, or state isolation for `.jstack`, explainers and curation work.
Legacy flat projects (root SPEC.md, EVIDENCE.md, proof/, flat .jstack files) resolve as task `legacy` until `node scripts/jstack.mjs migrate <projectDir> --apply`.

## Deliverables and sub-tasks

A deliverable is an acceptance unit recorded in TASK.md: id `D1`, `D2a`, one of four statuses (`OPEN`, `IN_PROGRESS`, `PARTIAL`, `DONE`), one-line outcome, spec pointer. A sub-task is one bounded work cycle toward exactly one deliverable, id `<deliverable>.<n>` (`D2c.1`). A unit is a finer work unit under one sub-task, id `<sub-task>.<n>` (`D2c.1.1`). One deliverable has many sub-tasks; one sub-task never serves two; one unit never serves two.

Parent status is derived from children on every sub-task start/close: all children DONE gives DONE, any IN_PROGRESS child gives IN_PROGRESS, a mix of DONE with OPEN/PARTIAL gives PARTIAL, otherwise OPEN. A childless node keeps its own explicit status. A DONE parent can take new work: adding a started child downgrades it from DONE to IN_PROGRESS.

- `jstack subtask start <project> --task <id> --deliverable <D> --from-prompt "<ask>"` derives the slug and next id, appends a named cycle to TASK.md and a section to EVIDENCE.md, marks the new child IN_PROGRESS and derives its parents. A DONE deliverable accepts new work and drops to IN_PROGRESS. Add `--unit <D.n>` to open a third-level unit under an existing sub-task.
- `jstack subtask show <project> --task <id> [--deliverable <D>] [--subtask <D.n>] [--unit <D.n.n>]` prints deliverable state, nested units, plus proof tags.
- `jstack subtask close <project> --task <id> --deliverable <D> [--subtask <D.n>] [--unit <D.n.n>]` needs proof/results.json tagged `deliverable: <D>`, `<D.n>`, or `<D.n.n>` with shot metadata and the before/after visual gate (or a valid UI proof lane: evidence-only EVIDENCE fields, or `no-ui-proof` when there is no UI) and refuses while any step `- [ ]` in its cycle is open. It archives that cycle and its EVIDENCE section under `subtasks/<id>/`, and EVIDENCE.md keeps a per-deliverable index. Closing a sub-task requires its units DONE.
- A deliverable is DONE only when its required sub-tasks and units are DONE and acceptance is proven. The full gate is red while any explicit deliverable is not DONE and names its actual status. `task close` refuses until every deliverable is DONE, unless `--partial --reason "<why>"` records the partial close in DECISIONS.md.
- A task without a `## Deliverables` section behaves as one implicit deliverable and passes exactly as before. `migrate --deliverables` can synthesize the section for a legacy project.
- The `## Deliverables` section is template-locked: each entry has only its heading, `Status:` and `Spec:`. `gate` fails on any other field line (`Why DONE:`, `Why OPEN:`, `Commit:`, ...). Only the human can authorize another deliverable, in chat; agents then run `jstack subtask add-deliverable <project> --task <id> --deliverable <D2a> --from-prompt "<explicit request>"`. That command extends the `Authorized deliverables:` metadata line (written as `D1` at task start) and appends the deliverable block. `gate` fails on any deliverable outside that allowlist, so editing TASK.md by hand cannot add scope. Sub-tasks and units still come from `jstack subtask start`.

## Cite shorthand

`.../path/file.sql:36` resolves from the project root. Other cites resolve from the task workdir first, then the project root. spec rejects an unresolved cite before approval and prints the full expected path.

## Metrics contract

`METRICS.md` lives at the project root or under `.jstack/`. It records tab, label, tooltip, formula, unit and owner (SQL, BE or FE). `jstack metrics <project>` fails a metric without a formula, with more than one owner, or a tab metric missing from the table.

## Gates, 4 default
- SPEC intent locked: problem, users, non goals, criteria testable.
- BUILD green: boot, type, lint, unit pass.
- PROOF passed: E2E journeys, contract diff, screenshots pass.
- DONE closed: report plus risks plus unverified list. Requires 2 consecutive green proof runs recorded with run IDs and timestamps, plus the before/after visual gate at the user's working width (`design/ui-proof.md` A3). No screenshot, no DONE.
- High risk adds DESIGN approval, SECURE sign off.
- SECURE blocks any shared URL or pilot: no public link until threat model, secret handling, auth, and rollback path pass and are recorded.

## Evidence schema, fail closed
- Scope, out of scope.
- Commands plus outputs, machine JSON with command, exit, time, SHA.
- Tests plus journeys, no placeholder tests.
- Screenshots per state and viewport, each with state, viewport, strategy, proves and shot hash, plus the before/after visual gate at the working width.
- Objective UI asserts JSON: overflow, per-viewport document/dialog/worst inner-control overflow numbers with the offending edge, type, contrast, touch boxes, console, network, plus geometry invariance (element boxes identical across at least three states) and per-state value asserts.
- Rubric verdict per screenshot, 4 axes, top 1 to 3 polish items.
- Contract diff result, exact method plus path plus fields both ways.
- Perf numbers vs budget, p95 of 20 runs, bundle delta.
- Findings plus disposition.
- Risks plus unverified list.
- Supersession record: when a fix moves a hand-checked fixture or baseline number, EVIDENCE plus DECISIONS carry the old value, the new value, and the reason.
- Missing EVIDENCE.md fails gate, untrue claim fails gate.
