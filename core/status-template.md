# STATUS.md (project-level, lives in `<project>/.jstack/`, gitignored)

`status` prints this file. `next` runs the next task below. Projected from active PROGRESS cycles, not a second truth.

## Active tasks

| Task | Mode | State | Workdir | Next |
| --- | --- | --- | --- | --- |
| none | - | - | . | jstack task start |

One row per active task. Parallel tasks are separate rows; `--task <id>` selects one when two are active. Side tasks show their worktree under Workdir.

## Status

One line: where the project stands now.

## Resume Here

- Last action: what just finished.
- Next action: ONE sentence, exact command.
- Files in flight: paths touched, uncommitted state.
- Branch or worktree: where work lives.
- Open decisions: unresolved choices with owners.
- Blockers: what stops progress, or None.

## Next task

Numbered steps. Each ends with files updated plus verify command. The file always bottoms out in one concrete next action naming the exact first command or check to run; awaiting direction alone fails review.

## Reset rule

Safe to reset after any completed step. New session reads STATUS.md first, then TASK.md (`## Tasks`), HANDOFF.md when resuming unfinished work, then DECISIONS.md. STATUS.md is the pointer a fresh session reads first; TASK.md holds the task plan, and HANDOFF.md is overwritten current state when a task spans sessions. History stays in git, EVIDENCE.md, DECISIONS.md, and the task archive only if needed.
