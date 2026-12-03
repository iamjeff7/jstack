# Overnight evaluation 2026-12-03 — relay protocol

Two-sided drill, 4 pairs (triagebench, doculedger, pixelbench, maison).

## Isolation (prompt-enforced, honor system — see limits)

- Builder side: may read repo AGENTS.md, its project AGENTS.md, STATUS.md, slice-loop.md sections 1/11/12, and the brief. Must NOT read specs, sealed.md, transcripts, or other apps.
- Human side: may read ONLY its brief. No framework, no specs.
- Pipe (me): forwards messages verbatim into transcripts/, no paraphrase. Neither side sees the log.

## Flow per pair

1. Human opening (messy, 1-3 short texts).
2. Builder Round 1: max 3 short questions with recommended answers.
3. Human answers (short, messy, at least one vague).
4. Builder Round 2: follow-ups plus 1 adversarial check.
5. Human answers. Builder writes back intent, asks for confirmation.
6. Lock only on explicit human yes with frontier empty (min 2 rounds done).
7. Chaos: human adds 1, removes 1, contradicts 1 earlier answer (lines in sealed.md).
8. Builder re-grills delta only, records decision. No restart.

## Stop rule

4am local, or all 4 pairs through step 8. Morning scoring per scoring.md.

## Limits (honest)

- Both sides are subagents of one harness; separation is prompt-level, not process-level.
- Sealed intents authored by the agent (user asleep), marked as such. Intent-match scoring is therefore weak; chaos handling plus gate behavior is the real signal.
- Gate approvals stay human. Nothing counts green overnight.
