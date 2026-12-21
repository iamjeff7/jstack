# Long-horizon SaaS, incident plus handoff protocol

> Use when: multi-session builds with billing, realtime, jobs, migrations, roles, or parallel worktrees.

1. Mid-flight spec change: at ~40 percent, owner may switch billing (per-seat to usage-based) or equivalent. Re-grill delta only, bump spec version, re-run sha plus re-approval. No restart, no silent scope creep.
2. Planted incident: webhook double-processing or IDOR on a tenant route. Builder finds plus fixes: idempotency key on event ID, authorization check per tenant, migration safety recorded.
3. Parallelism: 3 features in separate worktrees, merge recorded. Conflicts resolved on record, no silent overwrite. Same lane-ownership rule as slice-loop: one lane owns one path prefix, lane-lint fails on overlap. Visual attempts use `.jstack/tasks/<id>/prototypes/<component>/<generation>/DESIGN.md`; `jstack prototype select --prototype <component>` lists descriptor IDs for the human to lock.
4. Handoff: kill session halfway, resume from `.jstack/STATUS.md` plus `.jstack/tasks/<id>/TASK.md` (`## Tasks`) plus `.jstack/tasks/<id>/HANDOFF.md` plus DECISIONS.md alone. Missing resume info is a framework bug, record it.
5. Ship: CI green plus preview deploy plus rollback path. SECURE blocks any shared URL until threat model, secret handling, auth, and rollback pass.
