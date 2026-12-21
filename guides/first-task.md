# First task in jstack

Onboarding for a fresh agent session on an existing project.

1. Read `AGENTS.md` at repo root, then the project one at `evals/fixtures/<app>/AGENTS.md`.
2. Read `evals/fixtures/<app>/.jstack/STATUS.md`. Follow its next task.
3. Read TASK.md (`## Tasks`), HANDOFF.md when resuming unfinished work, and DECISIONS.md only. Archive stays unread.
4. Run `node scripts/jstack.mjs gate <projectDir>` before claiming done.
5. On gate failure, open references/gate-errors.md, load the named doc, fix, rerun.
