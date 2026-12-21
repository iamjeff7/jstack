# AGENTS.md — jstack

Router for agents. Framework source plus docs. Human overview stays in VISION.md and TECHNIQUES.md.

## Commands

All checks run through one dispatcher. Prefer it over calling scripts directly.

- `node scripts/jstack.mjs gate <projectDir>` — full gate: research, spec, proof.
- `node scripts/jstack.mjs task start <projectDir> --from-prompt "<ask>" [--side]` — create an auto-named task; `--side` runs in its own git worktree.
- `node scripts/jstack.mjs handoff <write|resume> <projectDir> [--task <id>]` — write stamps TASK.md `Handoff` and records the session; resume loads the newest active `HANDOFF.md`.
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

Per task in `<project>/.jstack/tasks/<id>/`: TASK.md (identity with optional `Handoff` timestamp and `Sessions` ids, `## Intent`, `## Tasks`), RESEARCH.md (gate input), SPEC.md, EVIDENCE.md, proof/, optional HANDOFF.md (fixed-section current-state brief), staged explainers/, prototypes/<component>/DESIGN.md with numbered generation dirs. PLAN.md and PROGRESS.md are merged into TASK.md; `jstack migrate` folds legacy copies and strips old deliverable bookkeeping from active tasks. Project-level in `<project>/.jstack/`: STATUS.md (active task table, read first), DECISIONS.md, METRICS.md (optional metric contract), explainers/ (shared notebook), archive/tasks/, archive/deltas/, plus per-task eval-runs/. Templates in core/. Never edit archived tasks.
Task ids are derived from the ask (`jstack task start <dir> --from-prompt "<ask>"`), never asked of the human. Legacy flat projects resolve as task `legacy`; run `jstack migrate <dir> --apply`. Every command prints a `next:` suggestion; relay it.

## Docs map

- playbooks/slice-loop.md — master loop, start here for build work.
- playbooks/wrap-up.md — finished-task close: gate, docs, commit, close, server question, retro from core/retro-template.md.
- core/handoff-template.md — HANDOFF.md fixed sections, current-state brief, never a log.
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

There is no deliverable or sub-task bookkeeping. One task is one outcome in one session by default; done means the existing gates pass and the task closes.

Session phrases are natural language, no slash commands. `jstack, handoff` in a thread with an active task writes the full current-state brief to `.jstack/tasks/<id>/HANDOFF.md` (overwrite, never append, never a log) and runs `jstack handoff write`. In a fresh thread it runs `jstack handoff resume`, picks the active task with the newest `Handoff` timestamp, and refuses if no active handoff exists or the last task is closed. `jstack, wrap up this session` follows `playbooks/wrap-up.md` for finished tasks only; unfinished or red-gate work routes to handoff instead. Retro suggestions are capped at 3, approved in one batch, and the jstack repo stays read-only from other projects (proposals written for copy and paste).
Push policy: this repository allows pushing `main` directly. Feature branches are optional, not required.
