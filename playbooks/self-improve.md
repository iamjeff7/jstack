# Self-improve loop, bounded RSI

> Use when: a slice closes, a gate fails twice the same way, or nightly review mines repeat signals.

0. Scope: per-repo overlay first. Global promote only after 2 repos win. No silent core edits.
1. Diagnose: run `node scripts/failure-mine.mjs <projectDir>`. Keep max 3 findings. Raw chat never leaves session.
2. Propose: keep delta <=10 lines. Quote `Human said:` verbatim when human drove fix. Cite `file:line` per claim.
3. Evaluate: rerun `gate` plus `proof` on same project. Need 2 consecutive greens before promote. Record run IDs plus SHAs in EVIDENCE.md.
4. Integrate: run `curate --apply` in lane only. Real lane needs human-affirmed Approval yes. Eval lane needs yes-eval plus Delegated-by plus Window. Archive lands in `.jstack/archive/deltas/YYYY-MM-DD-<slug>.md`. Morning review promotes or drops.
5. Guards: max 3 loops, 4th escalates with failure log. No self-approval. Hash mismatch fails. Rollback by SHA. Blast-radius check on real repos.

## Morning review

Eval green does not equal framework green. Human reads archive deltas weekly. Promotes winner by hand. Drops losers. Records winner plus loser as superseded in DECISIONS.md.
