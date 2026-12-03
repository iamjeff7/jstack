# AGENTS.md — issuebench

Keyboard-first issue tracker (Linear-lite). React TS plus .NET 10 API, SQLite, board drag-and-drop, command palette.

## Build and test

- API: `dotnet test` from app/api. Web: `tsc` plus `vite build` from app/web.
- Full gate: `node scripts/jstack.mjs gate evals/fixtures/issuebench` from repo root.

## Conventions

- spec.md is the locked plan, cites .jstack/RESEARCH.md.
- Taste tokens locked at G0, one ref per page. Token change must propagate everywhere.
- All states scripted plus shot: empty, loading, error, partial, offline, disabled, hover, focus-visible, open dialog.
- contract.json versioned at project root, exact diff both directions.
- SQLite file gitignored, seed separate, tests use separate file.

## State

Runtime in .jstack/: STATUS.md first, then PROGRESS.md active cycle, DECISIONS.md.
