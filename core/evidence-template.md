# EVIDENCE.md (per-task, lives in `<project>/.jstack/tasks/<id>/`, gitignored)

Gate `scripts/proof-lint.mjs` cross-checks shots plus asserts against this file. Record each proof run when it happens, never batched at close.

## Proof runs

- No green runs recorded yet. Per run: run ID plus timestamp, command plus exit plus SHA.

## Shots

- No shots recorded yet. One line per `proof/shots/<viewport>/NN_name.png`, mirrored in proof/results.json.

## Supersessions

- No supersessions recorded yet. One line per moved fixture or baseline number: old value, new value, why it moved, mirrored in DECISIONS.md.

## Risks

- No risks recorded yet.

## Unverified

- No unverified claims recorded yet. Owner plus next check per item.
