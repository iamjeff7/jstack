# TASK <id>

- Id: <id>
- Mode: <mode>
- Isolation: <isolation>
- Explainer: <explainer>
- Status: active
- Branch: <branch>
- Workdir: <workdir>
- Base: <base>
- Owns: <owns>
- Proof: proof
- Created: <date>

## Intent

<intent>

## Deliverables

Acceptance units. One deliverable per outcome: D1, D2a. A sub-task is one bounded work cycle toward exactly one deliverable, id `<deliverable>.<n>` (D2a.1). A unit is a finer work unit under one sub-task, id `<sub-task>.<n>` (D2a.1.1). A deliverable is DONE only when its required sub-tasks and units are DONE and acceptance is proven; the task closes only when every deliverable is DONE.

### D1: <intent>
Status: OPEN
Spec: SPEC.md

<!-- Sub-tasks and units nest under their deliverable with the same fields:
#### D1.1: one-line outcome
Status: OPEN
Spec: SPEC.md#section

##### D1.1.1: one-line outcome
Status: OPEN
Spec: SPEC.md#section
-->

## Tasks

### 1. First slice
- Done: <testable criteria>
- Check: <command, assertion, or check>

## Progress

- No cycles yet. `jstack subtask start` appends a dated cycle block below; `jstack subtask close` archives it.
