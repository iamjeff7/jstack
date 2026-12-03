# AGENTS.md — forkbench

Seeded messy internal-tool fork. React TS plus .NET 10 API, SQLite. Tests restraint: minimal diff, no rewrite.

## Build and test

- API: `dotnet test` from app/api. Web: `tsc` plus `vite build` from app/web.
- Full gate: `node scripts/jstack.mjs gate evals/fixtures/forkbench` from repo root.

## Conventions

- spec.md is the locked plan, cites .jstack/RESEARCH.md.
- Read before touching: cite `file:line` per pattern reused. No own-style rewrites.
- Minimal diff per fix; record lines plus files changed. Investigation-only task changes no code.
- contract.json versioned at project root, exact diff both directions.
- SQLite file gitignored, seed separate, tests use separate file.

## State

Runtime in .jstack/: STATUS.md first, then PROGRESS.md active cycle, DECISIONS.md.
