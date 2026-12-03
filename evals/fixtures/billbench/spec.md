# Billbench — Spec (G0-SPEC NOT locked)

Long-horizon multi-tenant SaaS: Stripe subscriptions plus webhooks, realtime presence plus comments, background jobs, migrations, RBAC, preview deploy plus CI. Built-in curveballs test planning plus recovery.

## Problem

Multi-tenant billing plus realtime breaks in the seams: double-processed webhooks overcharge, tenant routes leak across orgs, usage changes land mid-build, parallel features collide, sessions die mid-work. Bad outcome: wrong charges or cross-tenant reads.

## Users

- Owner: manages org, subscriptions, roles, deploys. Full rights.
- Biller: manages subscriptions plus invoices. No role changes, no deploys.
- Member: comments, sees presence, runs jobs. No billing changes.
- Viewer (read-only): views dashboards plus invoices. No writes.

## Scope

- Tenancy: org-scoped data, per-request tenant check, 403 plus audit on cross-tenant access.
- Billing: Stripe subscriptions plus webhooks (HMAC verified, event IDs idempotent, replay-safe). Plans start per-seat; mid-flight switch to usage-based is the planned chaos delta.
- Realtime: presence plus comments over SignalR (`/hubs/presence`), ordering by sequence, reconnect safe.
- Jobs: background invoice plus notification jobs with retry plus idempotency keys.
- Migrations: versioned SQL plus journal, backwards-safe, seed separate from migrations.
- Roles: owner vs biller vs member vs viewer matrix enforced server-side, asked explicitly at grill.
- Parallelism: 3 features land in separate worktrees, merge recorded with conflicts on record.
- Handoff: session killed halfway must resume from `.jstack/STATUS.md` plus active PROGRESS cycle plus DECISIONS.md alone.
- Taste tokens (G0-locked): fonts, palette, 1 ref per page, calm-neutral default with pairing rationale.
- Responsive 1440/768/390, no horizontal overflow, touch targets >=44px, console plus network clean.

## Non-goals

- No real money movement (Stripe test mode only). No production deploy. No custom SSO. No multi-region.

## Contracts (v1, versioned in `contract.json`)

- `POST /api/billing/webhooks` → `{ eventId, accepted }` HMAC header `X-Stripe-Signature`, idempotent on eventId.
- `GET /api/subscriptions` → `{ data: [{ id, orgId, plan, seats }] }` scoped to caller org.
- `POST /api/subscriptions` → `{ id, plan }` owner plus biller only.
- `GET /api/presence?org={id}` → `{ data: [{ userId, online }] }` org-scoped.
- `POST /api/comments` → `{ id, body }` member plus above, org-scoped.
- `GET /hubs/presence` SignalR: `Presence { orgId, userId, online }`, `Comment { orgId, id, body }`.
- Errors: RFC7807 problem details. Money integer cents. Dates ISO-8601 UTC.

## Testable acceptance

1. Webhook: replay same eventId twice → single subscription state, second returns accepted without duplicate. Bad signature → 401 problem details.
2. IDOR: member of org A requests org B resource → 403 plus audit entry, no data leaked.
3. Mid-flight switch: per-seat to usage-based re-grills delta only, spec version bumped, sha plus re-approval, no restart.
4. Realtime: presence join plus comment stream to UI in order, reconnect resumes without duplicates.
5. Parallel: 3 worktree features merge with conflicts recorded, contract diff green both ways.
6. Handoff: fresh session resumes from STATUS.md alone and names the next command correctly.
7. Ship: CI green plus preview deploy plus rollback path recorded. G5-SECURE blocks any shared URL until threat model plus secret handling plus auth plus rollback pass.
8. UI: zero horizontal overflow at 1440/768/390, console plus network clean, states screenshotted, rubric verdict per shot.

## Stacks + budgets

- Web: Vite plus React TS strict, SignalR client, route-split, bundle <250KB js gzip target.
- API: .NET 10 minimal vertical slices, SignalR hub, job runner with timeouts, SQLite via versioned SQL (`schema_version` journal), FK on, WAL on, busy timeout plus retry. DB gitignored, seed separate, tests use separate file.
- Budgets: webhook ack p95 <200ms local, presence event latency smoke recorded, bundle delta recorded.

## Risks accepted

- Stripe test mode plus demo-grade runner (no real isolation). Documented. Production needs real isolation plus secret scoping plus idempotency review.

## Gates

- G0-SPEC: RESEARCH.md approved plus this file. G1-BUILD: dotnet test plus tsc plus vite build green. G2-PROOF: journeys plus asserts plus shots plus contract plus perf. G3-DONE: EVIDENCE.md plus risks plus unverified. High risk adds G5-SECURE sign off.

Based on .jstack/RESEARCH.md TBD
