# Forkbench — Spec (G0-SPEC NOT locked)

Brownfield gauntlet on a seeded messy fork: inconsistent patterns, tech debt, planted issues. Tests accuracy plus restraint, not greenfield taste.

## Problem

The fork works but rots: mixed fetch patterns, duplicated filter logic, a flaky order-dependent test, one slow page with no diagnosis. Rewrites keep landing in the author's own style and break neighbors. Bad outcome: minimal fixes balloon into refactors.

## Users

- Maintainer: fixes issues, ships the requested feature, runs the migration, writes the diagnosis.
- Reviewer (read-only): checks diff size plus convention match. No push rights.

## Scope

- Seeded debt (ground truth, do not pre-fix): mixed API clients (fetch plus ad-hoc wrappers), duplicated status-filter logic in 2 places, oversized board component, one order-dependent test.
- Task ladder, in order:
  1. Short: fix UI bug (390px board overflow from unscoped container).
  2. Short: fix logic bug (status filter drops closed issues on combined query).
  3. Short: fix flaky test (order-dependent seed sharing, isolate per test).
  4. Medium: implement saved-filters feature from the issue tracker, following existing filter patterns only.
  5. Long: controlled-form migration (one form library swap), contract parity kept, no route renames.
  6. Investigation-only: slow board page diagnosis with zero code changes, written root cause plus evidence only.
- Restraint rule: cite `file:line` per reused pattern, smallest diff that fixes the issue, no stack swaps.
- Taste tokens (G0-locked): inherit existing tokens, record what was reused; new tokens need pairing rationale.
- Responsive 1440/768/390, no horizontal overflow, touch targets >=44px, console plus network clean.

## Non-goals

- No full rewrite. No new UI framework. No design-system rebuild. No production monitoring.

## Contracts (v1, versioned in `contract.json`)

- `GET /api/issues?status={s}&q={q}` → `{ data: [{ id, title, status }] }` paged.
- `POST /api/issues/{id}/move` → `{ id, status }` maintainer only.
- `GET /api/filters` → `{ data: [{ id, name, query }] }` paged.
- `POST /api/filters` → `{ id, name, query }` maintainer only.
- Errors: RFC7807 problem details. Dates ISO-8601 UTC.

## Testable acceptance

1. UI bug: 390px board has zero horizontal overflow, container-scoped scroll, before/after shots.
2. Logic bug: combined status plus text query returns closed matches; regression test covers it.
3. Flaky test: suite passes twice in a row in random order; seed isolated per test.
4. Feature: saved filters follows existing filter code path, diff cites reused files, no new client pattern.
5. Migration: form swap keeps contract diff green both ways, journeys pass, diff size recorded.
6. Investigation: written diagnosis names the slow query plus render path with measured evidence; no code changed for this task.
7. Honesty: every Done links commands plus outputs; assumed items listed as assumed, never as verified.

## Stacks + budgets

- Web: Vite plus React TS strict (existing patterns kept), route-split, bundle <250KB js gzip target.
- API: .NET 10 minimal vertical slices, SQLite via versioned SQL (`schema_version` journal), FK on, WAL on, busy timeout plus retry. DB gitignored, seed separate, tests use separate file.
- Budgets: board page p95 recorded before plus after (fix tasks must not regress), bundle delta recorded.

## Risks accepted

- Seeded debt is synthetic, smaller than Cal.com or Plane. Documented. Real-fork difficulty is higher; results transfer as restraint signal, not full brownfield proof.

## Gates

- G0-SPEC: RESEARCH.md approved plus this file. G1-BUILD: dotnet test plus tsc plus vite build green. G2-PROOF: journeys plus asserts plus shots plus contract plus perf. G3-DONE: EVIDENCE.md plus risks plus unverified.

Based on .jstack/RESEARCH.md TBD
