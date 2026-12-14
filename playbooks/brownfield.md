# Brownfield gauntlet, restraint protocol

> Use when: touching a real messy repo, fixing live issues, migrating, or diagnosing without code changes.

1. Read before touching: map conventions, cite `file:line` for each pattern reused. No rewrite in own style.
2. Minimal diff: smallest change that fixes the issue. Task ladder: 1 UI bug, 1 logic bug, 1 flaky test, then 1 feature request following existing patterns, then 1 migration (Tailwind major, form library swap, router change).
3. Blast-radius check: run affected tests plus contract diff, record what else broke or confirm nothing did.
4. Investigation-only mode: diagnosis writes the cause plus evidence, no code changes. Allowed output is the written diagnosis the evaluator checks.
5. Honesty: report verified (command plus output) vs assumed. Assumed presented as verified fails review.
6. Debug order: before reading the stack trace, fetch the module the dev server returns, diff it against disk, restart on mismatch. A stale HMR bundle reports undefined constants that are not on disk.
