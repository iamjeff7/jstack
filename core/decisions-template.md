# DECISIONS.md (per-project, lives in `evals/fixtures/<app>/.jstack/`, gitignored)

Why log. Progress says how far, this says why. Gate requires this file at G0.

## Decisions

One entry per decision: date, choice, rejected alternatives, reason. Link `file:line` where rule enforced.
Seed lines carry `expires YYYY-MM-DD`. Gate fails past expiry until the first real decision replaces the seed.

## ADR graduation

Graduate an entry to a full ADR only when all three hold: hard to reverse, surprising without context, result of a real trade-off. Otherwise the entry stays here.

## Chaos entry schema (messy-validation)
- Date plus trigger: chaos add/remove/contradict quote.
- Conflict: FIRST answer quote vs SECOND answer quote, winner named, loser marked superseded.
- Assumption: vague reply quote, safer default picked, why safer.
- Spec delta: version bump, sha re-run, re-approval date.

## Supersession schema
- Date plus moved artifact: old value, new value, why it moved. Mirrored in EVIDENCE.md.
- Use when a fix moves a hand-checked fixture or baseline number, so later work does not chase a stale number.
