# evals/

## Purpose

jstack is the product: scripts, core templates, playbooks, builders, stacks, gates.
Apps under test are fixtures, not product. They exist only to drill the workflow.

evals/ holds those drills: briefs, transcripts, sealed intents, reports, scoring.
Each run tests grill, gate honesty, chaos handling, proof lint.
Nothing here ships. Nothing here serves users.

## Why auto approval is ok inside evals/

Prod rule stays: real human affirms in chat, then the agent writes Approval. The agent never self approves.
Eval lane differs because blast radius is zero:

- No prod data, no real users, no deploy, no shared URL, no push outside evals/.
- Fixture specs are throwaway. Bad lock costs one sleep cycle, not customer trust.
- Hash binding still enforced. Research, spec, decisions, cites must match sha. Fakery still fails.
- Eval approval signs as `eval-harness`, with `Delegated-by` and `Window` (7 day expiry). It never claims a human name. Gate still checks `eval-harness`, delegation, and the window.
- Morning review required before any framework change lands in core, scripts, playbooks. Eval green does not equal framework green.
- Overnight runs use `node scripts/jstack.mjs spec <dir> --eval` only. Same gate code, separate lane. Human lane still needs an explicit human yes.

## Layout

- `evals/fixtures/`: 3 throwaway apps, shared drills. No prod data, nothing ships.
- `evals/<run>/`: one dated run, briefs, transcripts, report, scoring.

## Loop runner

- `node scripts/jstack.mjs eval <dir> --loops 10 --apply` — ten SPEC-BUILD-PROOF-DONE cycles with self-improvement archived.
- `node scripts/jstack.mjs eval <dir> --until 5am --apply` — until 5am local, whichever stop hits first when combined.
- Each loop: gate (SPEC plus lane plus proof) plus DONE EVIDENCE check plus `mine` plus `curate`. Per-loop JSON lands in `.jstack/tasks/<id>/eval-runs/` (flat `.jstack/eval-runs/` for legacy projects).
- Agent drives to green between checks per `playbooks/eval-loop.md`. Script never promotes to core or playbooks; morning review does.

## Scoring protocol (baseline, frozen prompts, failure log)

- Baseline: run every task against vanilla harness with no plugin as well as jstack. Without baseline, no claim that the plugin helps.
- Frozen prompts: write each task once, reuse verbatim across versions so runs compare.
- Scorecard per task: correctness, taste 1-5 blind-rated, diff size, human interventions, wall-clock, tokens. See `metrics/targets.md` eval scorecard for the full list.
- Failure log: every human step-in recorded with cause; each entry names the skill or playbook to build next.
- Lanes: greenfield taste (token-change plus 10th-screen check), brownfield gauntlet (`playbooks/brownfield.md`), long-horizon SaaS (`playbooks/long-horizon.md`).

## Rule

Fixture approval trains the loop. Human approval ships the workflow.
