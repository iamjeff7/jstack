# Contract diff, exact

> Use when: API routes or contract.json changed, or gate reports drift.

- Generate OpenAPI from API or parse routes: MapGet, MapPost, controllers.
- Diff exact method plus path plus required fields, both directions.
- Assert concrete payloads against shared schema, no substring checks.
- Prefix match banned, `startsWith` slice banned.
- Require `contract.json` per repo, versioned.
- Run the shared script, no dialects: `node jstack/scripts/contract-diff.mjs --contract <contract.json> --src <apiDir> [--out <result.json>]`.
- It parses MapGet/MapPost/MapPut/MapDelete/MapPatch plus Http* attributes, diffs both ways, exits 1 on drift.
- Project runners call it instead of inline matching. Live payload probes stay project-specific and are recorded separately.
- Run in CI, fail on drift, record result JSON in evidence.
