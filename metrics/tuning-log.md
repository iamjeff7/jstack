# Tuning log

## Standardization pass (carried over)

- Proof canonical at `<project>/proof/`, shots in `shots/1440|768/390/NN_name.png`.
- Shared contract script exact on all APIs, runners wired to it.
- Full-page main views, viewport state shots, route-vs-shot rule in ui-proof.
- Grill now frontier rounds with recommended answers plus adversarial check; G3-DONE needs 2 consecutive greens.
- G5-SECURE blocks shared URLs; messy validation chaos protocol added.
- SQLite single pattern: versioned SQL + journal, no EnsureCreated, no replay-all.

## Prior suite retired 2026-12-03

- Pulseboard, Ledgerly, Flowdesk projects plus their runs removed. Old counts no longer valid.

## Fixes applied (still valid)

- No persistent background servers. Playwright webServer starts and stops inside run.
- reuseExistingServer false everywhere, scratch ports and DB per run.
- Vitest excludes Playwright tests folder.
- Contract check script per repo, FE paths vs DTOs.
- UI proof matrix 1440/768/390 plus states, overflow 0 required.
- Slop blocklist enforced before done.
- Native required used where fit, test validity not custom alert.
- Accessible names match visible labels.
- Close dialog before asserting behind backdrop.
- Seed idempotent, separate from migrations.

## Metrics (new suite: issuebench, forkbench, billbench)

- No runs yet. Record per-app tests, journeys, shots here as they land.
- Prior suite retired 2026-12-03: triagebench, doculedger, pixelbench, maison removed with this swap. Old counts no longer valid.
- Rework cause top (watch): server lifecycle, config drift, locator mismatch.
