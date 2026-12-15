# Eval loop

> Use when: user says "run jstack eval N loops" or "run jstack eval until 5am". The overnight driver.

## Command

- `node scripts/jstack.mjs eval <projectDir> --loops <N> --apply` — N full SPEC-BUILD-PROOF-DONE cycles.
- `node scripts/jstack.mjs eval <projectDir> --until <time> --apply` — until wall-clock deadline.
- No lane flag. Under `evals/` the harness may approve fixtures (yes-eval); elsewhere only humans approve.
- Time accepts `5am`, `5:30pm`, `05:00`, `2026-12-04T05:00`. Bare times roll to next day if past.
- Both flags combine: whichever hits first stops. `--until` alone loops until the deadline.
- Script is the checker: gate (SPEC plus lane plus proof) plus DONE (EVIDENCE) plus mine plus curate per loop.
- Records per-loop JSON under the task's `eval-runs/`. Curate archives small deltas with `--apply`.

## One loop (drive to green)

Each loop the agent does, in order:

1. Run the checker for one loop: `eval <dir> --loops 1 --eval` (no `--apply` yet) and read which gate fails.
2. Fix SPEC first: RESEARCH cites plus Approval (under evals/ the harness signs yes-eval; elsewhere the human affirms and the agent signs yes) plus spec hash binds, `jstack sha` to write hashes.
3. Fix BUILD: boot plus type plus lint plus unit green.
4. Fix PROOF: journeys plus asserts clean plus shots plus contract plus perf, `proof` green.
5. Close DONE: EVIDENCE.md with 2 consecutive green run IDs plus timestamps, risks, unverified list. Missing or placeholder EVIDENCE fails.
6. Re-run checker. Only when gate plus DONE pass, run `mine` and `curate --apply` to archive the delta (max 10 lines, max 3 findings).
7. Append loop line to the run report: loop N, gate ok/fail, finding signals, archived files.

## Stop rules

- `--loops N`: stop after N loops even if red. Report stays honest.
- `--until <time>`: stop at the deadline even mid-count. Current loop finishes, next loop does not start.
- Loops are bounded like review loops: 3 failed fixes on the same signal, 4th escalates with a failure-log entry, no silent overwrite.

## Self-improvement lane

- Script never edits core, scripts, or playbooks. It only archives to `.jstack/archive/deltas/`.
- Human promotes in the morning: green eval does not equal green framework.
- Eval lane signs as `eval-harness` only under `evals/`. Prod stays human-approved.
- Record cost honesty: tokens plus wall-clock per loop in the report, baseline vs jstack when claiming value.
