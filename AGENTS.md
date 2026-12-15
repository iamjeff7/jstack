# AGENTS.md — jstack

Router for agents. Framework source plus docs. Human overview stays in VISION.md and TECHNIQUES.md.

## Commands

All checks run through one dispatcher. Prefer it over calling scripts directly.

- `node scripts/jstack.mjs gate <projectDir>` — full gate: research, spec, proof.
- `node scripts/jstack.mjs task start <projectDir> --from-prompt "<ask>" [--side]` — create an auto-named task; `--side` runs in its own git worktree.
- `node scripts/jstack.mjs subtask start|show|close <projectDir> --task <id> --deliverable <D> [--from-prompt "<ask>"]` — one bounded cycle toward one deliverable; close needs proof and archives the cycle under the task.
- `node scripts/jstack.mjs metrics <projectDir>` — lint METRICS.md: formula, one owner, every tab metric displayed.
- `node scripts/jstack.mjs sha <projectDir> [--sync]` — print bound hashes; `--sync` rewrites the bind lines and spec research hash in dependency order.
- `node --test tests` — unit tests for the framework scripts.
- `node scripts/jstack.mjs next [--run]` — the one next command; `--run` executes only read-only steps.
- `node scripts/jstack.mjs eval <projectDir> --loops <N> | --until <time> [--apply]` — loop SPEC-BUILD-PROOF-DONE plus mine plus curate until count or deadline. See playbooks/eval-loop.md.
- `node scripts/jstack.mjs spec <projectDir>` — SPEC only: research plus spec.
- `node scripts/jstack.mjs proof <projectDir>` — proof lint, needs proof/results.json.
- `node scripts/jstack.mjs contract --contract <f> --src <d>` — exact contract diff.
- `node scripts/jstack.mjs docs [--check]` — regenerate or verify TECHNIQUES.md.

## Gates

SPEC research approved before spec locks. BUILD boot plus type plus lint plus unit. PROOF journeys plus contract plus shots. DONE evidence plus risks. See core/README.md.

## State files

Per task in `<project>/.jstack/tasks/<id>/`: TASK.md (identity, `## Deliverables` with D1 / D1.1 / D1.1.1, `## Tasks` map, `## Progress` cycles, append-only), RESEARCH.md (gate input), SPEC.md, EVIDENCE.md, proof/, subtasks/<D.n>/ (closed cycle archives), staged explainers/, prototypes/<component>/DESIGN.md with numbered generation dirs. PLAN.md and PROGRESS.md are merged into TASK.md; `jstack migrate` folds legacy copies. Project-level in `<project>/.jstack/`: STATUS.md (active task table, read first), DECISIONS.md, METRICS.md (optional metric contract), explainers/ (shared notebook), archive/tasks/, archive/deltas/, plus per-task eval-runs/. Templates in core/. Never edit archive cycles.
Task ids are derived from the ask (`jstack task start <dir> --from-prompt "<ask>"`), never asked of the human. Legacy flat projects resolve as task `legacy`; run `jstack migrate <dir> --apply`. Every command prints a `next:` suggestion; relay it.

## Docs map

- playbooks/slice-loop.md — master loop, start here for build work.
- playbooks/visual-explainer.md: explainer notebook pages under `.jstack/explainers/`.
- playbooks/contract-diff.md — contract checks.
- playbooks/messy-validation.md, messy-human-test.md — chaos testing only.
- design/ui-proof.md — screenshot and assert rules.
- builders/, stacks/ — role slices, load only yours.
- metrics/targets.md — pass thresholds.
- references/skill-map.md — public skills per phase, pin rule, install list.
- references/visuals.md — canvas, diagram, axis, overlay rules.
- TECHNIQUES.md — generated index, do not hand edit.

## Rules

Research first. Small slices. Enforce with exit codes, not prose.

TASK.md `## Deliverables` is template-locked: each entry has only its heading, `Status:` and `Spec:`. Status is `OPEN`, `IN_PROGRESS`, `PARTIAL` or `DONE`; a parent's status derives from its children on `subtask start`/`close`. Never add `Why DONE:`, `Why OPEN:`, `Commit:` or any other field; the gate fails on them. Never add a `### D<n>` deliverable unless the human explicitly asks in chat ("add a new deliverable", "add deliverable D2a"). The only legal path is `jstack subtask add-deliverable <project> --task <id> --deliverable <D2a> --from-prompt "<explicit request>"`, which extends the `Authorized deliverables:` line in TASK.md metadata. The gate fails on any deliverable outside that allowlist. Sub-tasks and units still come from `jstack subtask start`.
Push policy: this repository allows pushing `main` directly. Feature branches are optional, not required.
