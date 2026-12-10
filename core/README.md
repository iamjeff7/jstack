# jstack core

Language agnostic delivery workflow. Replaces bstack.

## Task state layout

Per task, under `<project>/.jstack/tasks/<id>/`: TASK.md, RESEARCH.md, PLAN.md, PROGRESS.md, spec.md, EVIDENCE.md, proof/. The task directory name is the id (date plus slug derived from the ask), so file names stay simple.
Project-level, under `<project>/.jstack/`: STATUS.md (active task table), DECISIONS.md (shared memory), explainers/ (shared notebook), archive/tasks/ (closed bundles, never edited), archive/deltas/ (curator output).
Explainers is one shared notebook. A main task writes it directly. A side task stages under `.jstack/tasks/<id>/explainers/` and promotes only at close with `task close <id> --promote-explainer`. Changed shared files refuse promotion unless `--force`, which records the supersession.
Prototype rounds live under `.jstack/tasks/<id>/prototypes/<component>/DESIGN.md`, with numbered generation directories beside it. The component DESIGN.md holds `## Locked` and `## Rejected` descriptor IDs; `jstack prototype select --prototype <component>` lists IDs from generations, and `jstack prototype next --component <name>` carries locked IDs forward and refuses to start a component that omits them. Prototypes carry no proof; proof is only for the final task result.
Brownfield explainer HTML promotes with `jstack explainer promote <project> [--task <id>] [--apply]`; obvious `*explainer*` names move automatically, other human-facing HTML is only a candidate until named explicitly. `migrate` reports the same candidates on dry run.
Parallel tasks are separate task dirs. Same working tree only with disjoint `Owns:` globs in TASK.md. Side tasks use a git worktree for code, or state isolation for `.jstack`, explainers and curation work.
Legacy flat projects (root spec.md, EVIDENCE.md, proof/, flat .jstack files) resolve as task `legacy` until `node scripts/jstack.mjs migrate <projectDir> --apply`.

## Gates, 4 default
- G0-SPEC intent locked: problem, users, non goals, criteria testable.
- G1-BUILD green: boot, type, lint, unit pass.
- G2-PROOF passed: E2E journeys, contract diff, screenshots pass.
- G3-DONE closed: report plus risks plus unverified list. Requires 2 consecutive green proof runs recorded with run IDs and timestamps.
- High risk adds G4-DESIGN approval, G5-SECURE sign off.
- G5-SECURE blocks any shared URL or pilot: no public link until threat model, secret handling, auth, and rollback path pass and are recorded.

## Evidence schema, fail closed
- Scope, out of scope.
- Commands plus outputs, machine JSON with command, exit, time, SHA.
- Tests plus journeys, no placeholder tests.
- Screenshots per state and viewport, each with shot hash.
- Objective UI asserts JSON: overflow, type, contrast, touch boxes, console, network, plus geometry invariance (element boxes identical across at least three states) and per-state value asserts.
- Rubric verdict per screenshot, 4 axes, top 1 to 3 polish items.
- Contract diff result, exact method plus path plus fields both ways.
- Perf numbers vs budget, p95 of 20 runs, bundle delta.
- Findings plus disposition.
- Risks plus unverified list.
- Supersession record: when a fix moves a hand-checked fixture or baseline number, EVIDENCE plus DECISIONS carry the old value, the new value, and the reason.
- Missing EVIDENCE.md fails gate, untrue claim fails gate.
