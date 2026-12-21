# jstack core

Language agnostic delivery workflow. Replaces bstack.

## Task state layout

Per task, under `<project>/.jstack/tasks/<id>/`: TASK.md (metadata, `## Intent`, `## Tasks`), RESEARCH.md, SPEC.md, EVIDENCE.md, proof/, optional HANDOFF.md, staged explainers/, and prototypes. PLAN.md and PROGRESS.md were merged into TASK.md; legacy copies fold on `jstack migrate`. The task directory name is the id (date plus slug derived from the ask), so file names stay simple. The task itself is the single acceptance unit: done means the existing spec, proof, evidence, and gate checks pass and the task closes.
Project-level, under `<project>/.jstack/`: STATUS.md (active task table), DECISIONS.md (shared memory), METRICS.md (optional metric contract), explainers/ (shared notebook), archive/tasks/ (closed bundles, never edited), archive/deltas/ (curator output).
Explainers is one shared notebook. A main task writes it directly. A side task stages under `.jstack/tasks/<id>/explainers/` and promotes only at close with `task close <id> --promote-explainer`. Changed shared files refuse promotion unless `--force`, which records the supersession.
Prototype rounds live under `.jstack/tasks/<id>/prototypes/<component>/DESIGN.md`, with numbered generation directories beside it. A confirmed generation is frozen: later work opens a new numbered directory instead of editing it. The component DESIGN.md holds `## Locked` and `## Rejected` descriptor IDs; `jstack prototype select --prototype <component>` lists IDs from generations, and `jstack prototype next --component <name>` carries locked IDs forward and refuses to start a component that omits them. Prototypes carry no proof; proof is only for the final task result.
Brownfield explainer HTML promotes with `jstack explainer promote <project> [--task <id>] [--apply]`; obvious `*explainer*` names move automatically, other human-facing HTML is only a candidate until named explicitly. `migrate` reports the same candidates on dry run.
Parallel tasks are separate task dirs. Same working tree only with disjoint `Owns:` globs in TASK.md. Side tasks use a git worktree for code, or state isolation for `.jstack`, explainers and curation work.
Legacy flat projects (root SPEC.md, EVIDENCE.md, proof/, flat .jstack files) resolve as task `legacy` until `node scripts/jstack.mjs migrate <projectDir> --apply`.

## Handoff

Most tasks finish in one session. When work must stop before green, write HANDOFF.md into the task dir from `core/handoff-template.md`. It is a short current-state brief, not a log: fixed sections (Task, Goal, State, Stopping point, Next actions, Open questions and blockers, Key files, Verify, Read first), whole file overwritten on every write, timestamp only in TASK.md `Handoff:` metadata. `jstack handoff write <project> --task <id>` creates the skeleton when absent, stamps `Handoff`, and appends the agent session id to `Sessions:` in TASK.md. `jstack handoff resume <project>` picks the active task with the newest `Handoff` timestamp, validates the sections, appends the current session id, and returns the file content. Closed tasks keep HANDOFF.md frozen in the archive and are skipped; resume refuses when no active handoff exists or the last task is closed.

## Wrap up

`jstack, wrap up this session` runs `playbooks/wrap-up.md` for finished tasks only: require a green gate, update docs, commit task changes, close the task, ask one project-dev-server question, then run a chat-only retro from `core/retro-template.md` over every session id in TASK.md `Sessions:`. Suggestions are capped at 3 and need one batched approval. Jstack repo proposals are written for copy and paste; project/global edits apply only after approval, with project retro edits in a separate commit. Unfinished work routes to `jstack, handoff` instead.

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
