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

0. Bootstrap state first. On attach to any project (real repos at project
    root, not only eval fixtures): check `<projectDir>/.jstack/` for
    STATUS.md, DECISIONS.md, RESEARCH.md, PLAN.md plus `<projectDir>/EVIDENCE.md`.
    Create any absent dir/file from `core/` templates immediately
    (`status`, `decisions`, `research`, `plan`, `evidence`), then continue.
1. Resolve the `jstack` reference path. If none is registered, ask the user for the repo path.
2. Read `AGENTS.md` there first, then the routing step below.
3. Route the task (slice-loop step 0): bug goes single slice, separable work
   goes lanes with `## Task DAG`, no automatic eval goes council of models,
   large change goes super team loop. Record the route in DECISIONS.md.
   Brownfield repos add `playbooks/brownfield.md` restraint: minimal diff,
   existing patterns with `file:line` cites, blast-radius check.
4. Grill intent (slice-loop 1/11/12): max 3 short questions per round with a
   recommended answer each, minimum 2 rounds, round 2 challenges round 1.
   Facts come from subagents, decisions belong to the human. Lock G0 only on
   explicit human yes with an empty frontier. Agent never writes Approval lines.
5. One-page spec with testable criteria, slices under 200 lines or 5 files,
   TDD, fast checks, E2E journeys plus asserts, contract diff, reviewer plus
   critic, close with EVIDENCE.md: 2 consecutive green proof runs, risks,
   unverified list.
6. Gate before done: `node <jstack>/scripts/jstack.mjs gate <projectDir>`.
   On failure open `references/gate-errors.md`, load the named doc, fix, rerun.

## Skills

Pin rule per `references/skill-map.md`: vendor-official skills free to use,
community skills need SKILL.md plus scripts read first with verdict in
DECISIONS.md. Never load more than two taste skills per task.
