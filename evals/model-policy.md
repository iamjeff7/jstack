# Model policy for evals

## Rule

No hardcoded model names in playbooks. Every overnight run resolves models fresh, records the pin, then spawns.

## Roles

- Builder: does grill, code, gates. Pick most cost effective: capable enough, cheapest per 1M tokens.
- Messy human: plays vague user. Pick cheapest or free that still writes short messy text. No code needed.

## Resolution order

1. Env override wins: `EVAL_BUILDER_MODEL`, `EVAL_MESSY_MODEL`. Still recorded.
2. Live host list: agent queries its own models tool at run start (OpenCode, Claude Code, or Codex), ranks by policy below.
3. Cache fallback: `evals/pricing-cache.json` when live query fails.
4. Hard fallback only to keep sleep runs alive: last known good for that host. Record source as fallback.

A pinned model that fails to authenticate or start is not a silent swap: the orchestrator asks the human once with a short list of models that already worked this session, then continues. See playbooks/slice-loop.md step 8.

## Ranking

- Builder: max Artificial Analysis Intelligence Index per OpenCode dollar. Value equals AA index divided by input plus output cost. Paid only. Top value wins. No AA score in pool falls back to cheapest paid.
- Messy: filter to active chat capable. Sort by cost ascending. Free wins.
- Same model for both roles allowed only when host offers one model. Log it in report.

## Host detection

- OpenCode: `OPENCODE=1` or `OPENCODE_SESSION_ID` set, or `opencode` CLI present.
- Claude Code: `CLAUDECODE=1` or `claude` CLI present.
- Codex: `CODEX_HOME` or `codex` CLI present.
- Unknown host: fail closed, print override instructions. Never guess a model ID.

## Scores

- Source: Artificial Analysis Intelligence Index v5.0.2, snapshot 2026-12-02.
- Cache: `evals/pricing-cache.json` stores AA index beside OpenCode cost plus value.
- Caveat: AA endpoint pricing differs from OpenCode pricing. Value uses OpenCode cost since sleep runs pay that.
- Refresh: re-snapshot when AA index version bumps or monthly. Unscored models rank by cost fallback, never above scored winners.

## Record

Each run writes `evals/<run>/model-pin.json`: host, builder id, messy id, cost at resolve time, source per role (live, cache, env, fallback), timestamp. Scoring reads it. No pin, no spawn.
