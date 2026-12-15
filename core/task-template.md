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

Acceptance units. One deliverable per outcome: D1, D2a. A sub-task is one bounded work cycle toward exactly one deliverable, id `<deliverable>.<n>` (D2a.1). A deliverable is DONE only when its required sub-tasks are DONE and acceptance is proven; the task closes only when every deliverable is DONE.

### D1: <intent>
Status: OPEN
Spec: SPEC.md

<!-- Sub-tasks nest under their deliverable with the same fields:
#### D1.1: one-line outcome
Status: OPEN
Spec: SPEC.md#section
-->

## Notes

- State files and proof live in this directory. Prototype rounds live in `prototypes/<component>/DESIGN.md` with numbered generation directories. DECISIONS.md and STATUS.md stay at project level.
- Open sub-tasks with `jstack subtask start <project> --task <id> --deliverable <D> --from-prompt "<ask>"`. Close with `jstack subtask close <project> --task <id> --deliverable <D> [--subtask <D.n>]`.
- Close with `jstack task close <id> --merge` or `--abandon`. Closed tasks move to `.jstack/archive/tasks/`, never deleted.
