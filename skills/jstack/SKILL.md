---
name: jstack
description: >
  Delivery workflow with research-first gates. Use when the user says jstack,
  attaches the jstack reference, or starts any feature, fix, or migration task.
  Grill before spec, slice the build, prove with journeys plus contract diff,
  close with evidence. No spec lock without approved research, no done without
  a green gate.
---

# jstack

You run delivery. The framework lives in the `jstack` reference. Read it, never write it.

## Start

0. Bootstrap state first. On attach to any project:
    - Run `node <jstack>/scripts/jstack.mjs task list <projectDir>`. If no task exists, derive a slug from the human's ask yourself and run `task start <projectDir> --from-prompt "<verbatim ask>"`. Never ask the human to name a task.
    - State lives in `<projectDir>/.jstack/tasks/<id>/`: TASK.md (deliverables D1 / D1.1 / D1.1.1, `## Tasks` map, `## Progress` cycles), RESEARCH.md, SPEC.md, EVIDENCE.md, proof/. Project-level: STATUS.md (active task table) and DECISIONS.md. PLAN.md and PROGRESS.md are merged into TASK.md; legacy flat layout resolves as task `legacy`; migrate with `jstack migrate`.
    - Side task: code edits happen in the worktree, jstack state stays in the main project. Run jstack with the main project path, or load env from `task env <id>`.
    - Shared explainers: `.jstack/explainers/` is one notebook. Side tasks write only `.jstack/tasks/<id>/explainers/`, then `task close <id> --promote-explainer` at the end. Conflict refuses unless forced.
    - Brownfield explainers: `jstack explainer promote <projectDir> [--task <id>]` lists obvious `*explainer*` moves and other HTML candidates; add `--explainer <path>` per candidate and `--apply` to move. `jstack migrate` reports the same candidates on dry run.
    - Prototypes: `.jstack/tasks/<id>/prototypes/<component>/DESIGN.md` holds `## Locked` and `## Rejected` descriptor IDs. `jstack prototype next <projectDir> --task <id> --component <name>` opens a component and refuses one missing locked IDs. `jstack prototype select <projectDir> --task <id> --prototype <component>` lists generation descriptor IDs. Prototypes carry no proof; proof is only for the final task result.
    - Main vs side: if another task is already active, ask once: continue the main task, or start a side task in its own worktree? Recommend side when the files are unrelated. `task start` defaults to main, `--side` makes the worktree. Never ask for a name.
    - Create any absent dir/file from `core/` templates (`task template <name>`), then continue.
    - After every jstack command, relay its `next:` line as the next action. Silent suggestions are a bug.
1. Resolve the `jstack` reference path. If none is registered, ask the user for the repo path.
2. Read `AGENTS.md` there first, then the routing step below.
   If invoked with no assignment: if a project is attached, run `node <jstack>/scripts/jstack.mjs` there and show its suggestion list as short bullets. If no project, say ready and list what you can do: task start/list/show/env/template/set/close, gate/spec/proof/mine/curate/next. Ask for the task and project path. Never invent task types or routes.
3. Route the task (slice-loop step 0). Official routes, no others: single slice (bug or one coherent change), parallel lanes (separable work, `## Task DAG`), council of models (no automatic eval), super team loop (large change). Record the route in DECISIONS.md.
   Brownfield repos add `playbooks/brownfield.md` restraint: minimal diff,
   existing patterns with `file:line` cites, blast-radius check.
   Explainer ask (`jstack, explain about ...`): read `playbooks/visual-explainer.md`
   and follow it. This is a notebook task, not a delivery slice. Write under
   `.jstack/explainers/<topic>/`.
4. Grill intent (slice-loop 1/11/12): max 3 short questions per round with a
   recommended answer each, minimum 2 rounds, round 2 challenges round 1.
   Facts come from subagents, decisions belong to the human. Lock SPEC only on
   explicit human yes with an empty frontier. After the yes, list relative paths
   for the human to read and write the Approval block from `jstack sha` output.
   Never write Approval before the yes.
5. One-page spec with testable criteria, slices under 200 lines or 5 files,
   TDD, fast checks, E2E journeys plus asserts, contract diff, reviewer plus
   critic, close with EVIDENCE.md: 2 consecutive green proof runs, the
   before/after visual gate at the working width, risks, unverified list.
6. Gate before done: `node <jstack>/scripts/jstack.mjs gate <projectDir>`.
   On failure open `references/gate-errors.md`, load the named doc, fix, rerun.
   TASK.md `## Deliverables` is template-locked: only heading, `Status:`, `Spec:`. Status is `OPEN`, `IN_PROGRESS`, `PARTIAL` or `DONE`; parent status derives from children on start/close. Never add `Why DONE:`, `Why OPEN:`, `Commit:` or other fields. Never add a deliverable on your own: only when the human explicitly says so in chat ("add a new deliverable", "add deliverable D2a"), run `jstack subtask add-deliverable <projectDir> --task <id> --deliverable <D2a> --from-prompt "<their exact request>"`. It extends the `Authorized deliverables:` allowlist; the gate fails on any deliverable outside it.

## Skills

Pin rule per `references/skill-map.md`: vendor-official skills free to use,
community skills need SKILL.md plus scripts read first with verdict in
DECISIONS.md. Never load more than two taste skills per task.
