---
description: One-time jstack setup, pin eval models for this machine
---

1. Resolve the `jstack` reference path. If none is registered, ask the user for the repo path.
2. Run `node <jstack>/scripts/jstack.mjs models` there to resolve builder plus messy models for this host.
3. Re-run with `--write <global-config-dir>/jstack-models.json` so overnight eval runs reuse the pin, then report builder, messy, and source per role.
4. If resolution fails, tell the user the override: set `EVAL_BUILDER_MODEL` plus `EVAL_MESSY_MODEL` and re-run.
