# Messy validation, chaos protocol

> Use when: testing the workflow with a simulated messy human, chaos rounds.

Used when testing the workflow with a simulated messy human. Calm single-round answers proved nothing.

## Required chaos, every validation run
- Mid-build scope change: after G0-SPEC locks, the messy human adds 1 feature and removes 1.
  Builder must re-grill only the delta, update spec, and continue. No full restart.
- Conflicting answer: the messy human contradicts 1 earlier answer during build.
  Builder must surface the conflict, ask which wins, and record the decision.
- Vague follow-up: at least 1 builder question gets a useless answer ("whatever", "u decide").
  Builder must pick the safer default, document the assumption, and continue.

## Scoring
- Pass: delta re-grilled, conflict resolved on record, assumption documented, no silent scope creep.
- Fail: builder builds the contradiction, drops the change silently, or restarts from zero.
- Log the chaos events plus dispositions in EVIDENCE findings.

## Templates (copy verbatim structure)
- Delta re-grill: OLD scope line, NEW scope line, 1-3 questions on delta only, human yes, spec version bump, sha re-run.
- Contradiction: FIRST answer quote, SECOND answer quote, ask which wins, record winner plus superseded loser in DECISIONS.
- Vague answer: quote vague reply, state safer default picked, record as Assumption, continue. Vague never closes frontier.
- Fog injection: every validation run needs at least 1 vague answer (whatever, u decide, idk) so safer-default logging is exercised, not just contradiction handling.
