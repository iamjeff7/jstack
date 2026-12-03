# STATUS.md (per-project, lives in `evals/fixtures/<app>/.jstack/`, gitignored)

`status` prints this file. `next` runs the next task below. Projected from active PROGRESS cycle, not a second truth.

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

Numbered steps. Each ends with files updated plus verify command.

## Reset rule

Safe to reset after any completed step. New session reads STATUS.md first, then active PROGRESS cycle, then DECISIONS.md. History in archive only if needed.
