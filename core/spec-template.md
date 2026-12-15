# SPEC <id>

Based on .jstack/RESEARCH.md <12hex>

## Problem

What is wrong or missing, in one paragraph. No solution yet.

## Users

Who hits it, and what they do today.

## Scope

In scope, bounded with numbers and units where a limit exists.

## Non-goals

- At least one thing this task will not do.

## Acceptance

- Testable criterion, one per line, each with its proof method.

## Proof lane

- Default: scripted UI proof. Record `working-width: <px>` (the width the user works at) when it is known. The proof carries the before/after `visualGate` at that width; see `design/ui-proof.md` A2 and A3.
- Login wall: record `ui-proof: evidence-only` plus `ui-proof-reason: <why>`, then put `Viewport`, `Measured asserts`, `Console status`, `Commit under test` and the `## Visual gate` section in EVIDENCE.md.
- Use `no-ui-proof: true` plus a reason only when there is no UI. Use `visual-gate: not-applicable` plus `visual-gate-reason: <why>` only when the change does not affect a rendered interface.

## Amendment rule

SPEC is amendable. Ask the human for an explicit yes or terms first, then edit this file and re-run `node scripts/jstack.mjs sha <projectDir> --sync`. Never amend silently.
