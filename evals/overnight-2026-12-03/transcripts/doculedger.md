# Transcript — doculedger

- setup: pair created 2026-12-03, relay pipe only, sealed intent hidden from builder.
- human-open: "i need app upload many pdfs same time read tables inside / math must be exact check, good rows save auto no click / oh and bad rows go check screen pdf left grid right i fix myself"
- builder-R1: (1) batch bounds max PDFs/MB/rows? rec 20 PDFs, 10MB each, 500 rows max, else reject. (2) who fixes exceptions? rec single demo owner edits, no reviewer Round 1. (3) exact math = ? rec integer cents, mismatch goes to exception queue, never auto-save.
- human-A1: "ok 20 pdf enuf reject rest fine / yes only me fix for now no reviewer / yes exact cents mismatch go check i fix"
- builder-R2: (1) ADVERSARIAL: scanned/skewed PDF unreadable tables, OCR or reject? rec no OCR, all rows to check screen, human types fix. (2) committed rows immutable after auto-save? rec immutable, corrections append-only. (3) check-screen save per-row or bulk? rec fix grid then save-all-valid, bad stay queued.
- human-A2: "ok no ocr i type myself fine / yes good rows lock add new one ok / yes fix grid then save all button good"
- builder-writeback: max 20 PDFs 10MB 500 rows, excess rejected. Single demo owner fixes, no reviewer. Integer cents exact, mismatch to queue never auto-save. No OCR, skewed rows to check screen for typing. Committed immutable, corrections append-only. Save-all-valid, invalid stay. Asked yes to lock.
- human-lock: "yes lock it build like that pls"
- LOCKED doculedger.
- human-chaos: "oh also email me when bad rows quick pls / remove export page no need sry / and auditor can fix too not just view sry"
- builder-chaos: (1) email on bad rows accepted as add-1, spec version bump. Q immediate or digest, which address? rec immediate with count. (2) export removal accepted pending confirm, moves to Non-goals. Q confirm no CSV/API? (3) auditor-fix CONTRADICTION, no silent overwrite. Q owner-only or owner-plus-auditor with actor logged? rec latter, budget plus 1 slice. Re-approval after answers.
- DONE doculedger (open, 2 rounds, adversarial, write-back, lock yes, chaos delta-only, no restart).
