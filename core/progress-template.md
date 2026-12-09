# PROGRESS.md (per-project, lives in `evals/fixtures/<app>/.jstack/`, gitignored)

Reset-safe tracker. Fresh session reads active cycle plus STATUS.md plus PLAN.md map. History stays, never rewritten.

## Cycle format

One `## YYYY-MM-DD TASK-NAME` section per task. Append new cycles at bottom. Never edit done cycles except to move them to archive.

- DONE: finished steps with run ID plus timestamp.
- DECISION: pointer only, detail lives in DECISIONS.md.
- BLOCKED: what stops progress, owner if any.
- NEXT: exact next action with command and done-signal.

## Verify

Commands plus outputs proving each DONE item. No proof, no done.

## Archive rule

Past ~100 lines: move done cycles to `archive/YYYY-MM-DD-<task>.md`. Keep active cycle plus current STATUS short.

## Next

Pointer to STATUS.md next task.
