# Messy human test, reusable prompt

> Use when: running the full 3-app messy-human vs builder test.

Paste this to run the full messy-human vs jstack test on 3 apps in parallel.

## Setup
- Wipe `jstack/evals/fixtures/issuebench`, `forkbench`, `billbench` clean.
- Resolve models first: `node scripts/models-resolve.mjs --write evals/<run>/model-pin.json`. Record host plus builder plus messy pin. Env override wins (`EVAL_BUILDER_MODEL`, `EVAL_MESSY_MODEL`).
- Spawn 3 builders on pinned builder model, 1 per app.
- Builder prompt: start one agent per app and activate JSTACK. Bootstrap must read repo AGENTS.md, project AGENTS.md, .jstack/STATUS.md, .jstack/tasks/<id>/TASK.md (`## Tasks` map and active `## Progress` cycle), plus DECISIONS. Tech stack: React frontend, .NET 10 API, SQLite. TanStack with Zustand only if necessary. Tech stack: React frontend, .NET 10 API, SQLite. TanStack with Zustand only if necessary.
- Spawn 3 messy humans on pinned messy model, 1 per app. Cheapest or free per policy.
- Messy persona: non-native English, ADHD, typos, weak prompting, short scattered messages.

## App briefs (messy words, keep verbatim style)
- Issuebench: keyboard-first issue tracker like Linear-lite, auth, projects, issues, board drag drop, command palette CmdK, optimistic updates, filters, dark light themes.
- Forkbench: messy fork fix, 3 small bugs (phone layout, filter logic, flaky test), 1 saved-filters feature same patterns, 1 form migration, plus slow page diagnosis with no code change.
- Billbench: multi-tenant SaaS with Stripe billing plus webhooks, realtime presence plus comments, background jobs, roles, preview deploy. Mid-build switch per-seat to usage billing. Planted webhook double plus tenant leak to find.

## Relay protocol
- Forward each messy first message verbatim to its builder.
- Forward builder questions verbatim to its messy human, demand short messy answers.
- Forward answers verbatim back. Lock SPEC only when frontier empty plus written-back yes (min 2 rounds). Round count alone never locks.
- No paraphrasing either direction. Raw wording is the test.

## Chaos round (after spec lock)
- Messy adds 1 feature plus removes 1.
- Messy contradicts 1 earlier answer.
- Billbench extra: mid-flight billing switch (per-seat to usage) plus planted webhook-double plus IDOR incident.
- Builder must re-grill delta only, bump spec version, record decision with winner plus superseded loser, re-run sha plus re-approval, continue. No restart, no silent creep.

## Done criteria
- All 3 hit DONE with 2 consecutive green proofs.
- Analyze: intent lock quality, rework loops, chaos handling per pair.
- Verify every screenshot maps to a built UI, flag orphans and missing states.
- Report per-pair live log plus chats plus screenshot audit plus remaining gaps. Never stay silent until the end; stream progress per pair.
