# VISION.md

Goal: become a near-the-loop engineer now, grow into an out-of-the-loop engineer later.

## Where I am

I review high-leverage artifacts: research and plans. I do not line-review every generated file. I approve gates, then let builders and checkers run.

## Near-the-loop (now)

- Research first: `evals/fixtures/<app>/research.md` approved before `spec.md` locks.
- Plan as code: spec, contracts, testable acceptance stay versioned.
- Back pressure: contract diff, proof lint, UI asserts, 2 green runs.
- Human leverage: catch bad research early, avoid hundreds of bad lines later.

Inspired by Dex Horthy: own context window, own control flow, small focused agents, frequent intentional compaction, RPI (Research, Plan, Implement).

## Out-of-the-loop (later)

- Same gates, automated: research gate script, proof lint, evals pass without me.
- I audit EVIDENCE.md after the fact: run IDs, timestamps, SHAs, risks.
- Factory handles intake (forward pressure) and review (back pressure).
- I intervene only on exceptions and policy changes.

## Rule

No spec lock without approved research. No done without evidence. Near now, out later.
