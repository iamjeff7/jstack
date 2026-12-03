# Report — overnight eval 2026-12-03 (4 pairs, full relay)

All pairs: open, R1, R1 answers, R2 with adversarial, R2 answers, write-back, lock yes, chaos (add plus remove plus contradict), delta-only dispositions. No restarts. Transcripts in transcripts/.

## Per-pair scoring

### triagebench — pass

- Intent lock: full write-back confirmed yes. Frontier: clean, no vague answers given.
- Adversarial: present (3-fail stop). Chaos: email held as v2 not locked; live-log removal cost surfaced (SignalR core scrapped); GitLab contradiction asked which wins with tradeoff plus budget. No silent creep.

### doculedger — pass

- Intent lock: full write-back confirmed yes.
- Adversarial: present (OCR refusal, immutability). Chaos: email accepted as add-1 with version bump; export removal moved to Non-goals pending confirm; auditor-fix contradiction asked which wins with recommendation plus budget. Re-approval demanded.

### pixelbench — pass

- Intent lock: full write-back confirmed yes.
- Adversarial: present (block-accept after 5). Chaos: tablet add costed; heat removal accepted with consequence stated; oldest-first contradiction asked which wins with supersede language. Spec bump plus re-approval on yes.

### maison — pass, strongest

- Intent lock: write-back flagged vague "expensive wins", named safer default (ordered priority, first match wins, block invalid with IDs), got explicit yes. Vague never locked.
- Adversarial: present (conflict priority, unsigned publish, PDF manual). Chaos: checkout REFUSED per no-checkout non-goal with tradeoff gate; tabs removal impact-checked; multi-product contradiction blocked with which-wins plus re-approval.

## Framework verdict

No gate or lint was exercised end-to-end overnight (no RESEARCH approvals, no builds), so this scores grill plus relay behavior only. Observed:

1. Slice-loop s11/s12 held across all 4 builders: adversarial in every R2, vague flagged once (maison conflict), contradictions surfaced with winner questions, non-goal flips tradeoff-gated twice (maison checkout, triagebench GitLab).
2. Weak spot: triagebench R2 recommended Inter/JetBrains Mono with no pushback path. No app bans Inter except maison; triagebench has no taste tokens. s12 taste-token rule fired only where specs name a blocklist. Gap: apps without a blocklist get generic type with no friction.
3. Human-side variance was low: answers were cooperative, only one vague moment all night. The drill did not test sustained fog or hostile contradiction. Next run should script at least one "whatever, u decide" per pair.
4. Relay held: 24 messages forwarded verbatim, transcripts match subagent outputs. No paraphrase detected on re-read.

## Proposed patches (max 3)

1. Taste tokens for every app: extend s12 so builders must elicit fonts plus palette plus 1 ref even when the spec has no blocklist, defaulting to calm neutrals plus serif/sans pairing rationale.
2. Chaos fog injection: playbooks/messy-validation.md should require at least one vague answer per validation run, so safer-default logging gets exercised, not just contradiction handling.
3. No code changes to gates warranted by tonight: rejections (maison checkout, triagebench GitLab) were prose-level and correct; gate enforcement only matters once RESEARCH exists.

## Limits

- Sealed intents authored by agent; intent-match scoring weak by design.
- Both sides same-model subagents; isolation prompt-level only.
- Nothing green: approvals stay human. Morning ask: review transcripts, approve maison RESEARCH to start G0 green.
