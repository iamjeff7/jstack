# AGENTS.md — billbench

Multi-tenant SaaS with Stripe billing plus realtime. React TS plus .NET 10 API, SQLite, SignalR presence, background jobs.

## Build and test

- API: `dotnet test` from app/api. Web: `tsc` plus `vite build` from app/web.
- Full gate: `node scripts/jstack.mjs gate evals/fixtures/billbench` from repo root.

## Conventions

- spec.md is the locked plan, cites .jstack/RESEARCH.md.
- Stripe webhooks HMAC verified, event IDs idempotent. Tenant isolation checked per request.
- Mid-flight billing switch re-grills delta only, spec version bumped, sha plus re-approval.
- contract.json versioned at project root, exact diff both directions.
- SQLite file gitignored, seed separate, tests use separate file.
- G5-SECURE blocks any shared URL until threat model, secret handling, auth, rollback pass.

## State

Runtime in .jstack/: STATUS.md first, then PROGRESS.md active cycle, DECISIONS.md.
