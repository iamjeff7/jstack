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
- Authorized deliverables: D1
- Created: <date>

## Intent

<intent>

## Deliverables

Acceptance units. One deliverable per outcome: D1 by default; further deliverables only after an explicit human request. A sub-task is one bounded work cycle toward exactly one deliverable, id `<deliverable>.<n>` (D2a.1). A unit is a finer work unit under one sub-task, id `<sub-task>.<n>` (D2a.1.1). Status is one of OPEN, IN_PROGRESS, PARTIAL, DONE. A parent's status is derived from its children on start/close: all DONE gives DONE, any IN_PROGRESS gives IN_PROGRESS, a mix of DONE with OPEN/PARTIAL gives PARTIAL, otherwise OPEN. A deliverable is DONE only when its required sub-tasks and units are DONE and acceptance is proven; the task closes only when every deliverable is DONE.

<!-- Template contract. Do not break it: each entry has exactly Heading, Status:, Spec:.
     Never add other fields (Why DONE:, Why OPEN:, Commit:, ...): gate fails.
     Never add a ### deliverable unless the human explicitly asked for it in chat;
     the only legal path is `jstack subtask add-deliverable PROJECT --task TASKID
     --deliverable D2a --from-prompt "explicit request"`, which also extends the
     Authorized deliverables line. Sub-tasks and units come from `jstack subtask start`. -->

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
