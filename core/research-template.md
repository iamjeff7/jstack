# RESEARCH.md (per-task, lives in `<project>/.jstack/tasks/<id>/`, gitignored)

Gate `scripts/gate-spec.mjs` checks required headings below.

## Destination

One or two lines: what reaching the end of this research looks like. The spec, decision, or change this effort is finding its way to. Settled first, fixes the scope.

## Goal

One paragraph: problem, user, outcome. No solution yet.

## Codebase map

Repos touched, key dirs, entry points. Cite `file:line` for each claim. Cites must resolve to real repo paths, 3 distinct minimum. Orchestrator handoff: condensed summary <=10 lines plus cites, no builder reasoning passed. Workers receive Human said: [verbatim quote].

## Source versions

Commit or date per cited area. Humans use this to judge staleness. Gate does not check it.

## Flow

How data moves today. Where the change lands. Sequence in 5 steps max. Prompt chaining: SPEC research -> SPEC.md -> BUILD -> PROOF -> DONE evidence, one gate at a time.

## Task DAG (only when parallel lanes)

Optional. Omit for single-slice work. When separable: 2-3 lanes as `- lane: <name> web/<dir>/ api/<dir>/`, one owner per lane, no shared files, plus `merge: <who checks parts work together>`. Enforced by lane-lint via gate.

## Files touched

List with `path:line` and why. Mark read-only vs edit.

## Terms

Candidate glossary entries sharpened during the grill: term, meaning, what it excludes. Conflicts with existing language called out with both sides.

## Alternatives rejected

At least 1 rejected approach. Why rejected: cost, risk, scope.

## Risks

Top 3. Test or check that kills each risk.

## Test plan

How to verify: commands, journeys, asserts. No placeholder tests.

## Not yet specified (fog)

In-scope questions too coarse to ask yet. Graduates into sharp questions as the frontier clears. Never pre-sliced.

## Out of scope

Work ruled beyond the destination. Closed, never graduates. Returns only if the destination is redrawn.


## Terms sharpening (messy input)
- Normalize typos/shorthand to canonical term, write back, get yes before use.
- Terms row format: Raw (messy quote) | Canonical (locked term) | Excludes. Single fuzzy word still enters Terms with meaning plus exclusions. Glossary at 3+ terms still applies.
- Vague thresholds never lock: record as fog plus Assumption, pick safer default in DECISIONS.

## Approval

The human never edits this section by hand. The agent records approval after an explicit yes in chat.

Human lane:
1. List the relative paths to review: RESEARCH.md, SPEC.md, TASK.md, DECISIONS.md. Add a `## UI/UX components changed` table to the confirmation ask, one row per added, edited or reused UI component: `| Component | Action | States | Tokens / layout | Proof |`. Take states and tokens from the locked SPEC decisions; omit for `no-ui-proof: true` tasks.
2. Encourage the human to read them, then ask for affirmation with a normal chat prompt or the host's interactive question tool.
3. Only after an explicit yes, write (use `git config user.name` for By, or ask):
Approved: yes
Date: YYYY-MM-DD
By: <human name>
4. Run `node scripts/jstack.mjs sha <projectDir>`. Add CITE lines first, then `node scripts/jstack.mjs sha <projectDir> --sync` rewrites RESEARCH, SPEC and DECISIONS in dependency order (RESEARCH is excluded from its own hash, the others are not). It preserves Approved, Date and By.
5. Cites are `path:line`. `.../path/file.sql:36` resolves from the project root; other paths resolve from the task workdir, then the project root. spec rejects an unresolved cite and prints the full expected path before the approval round.
6. Prefer citing stable files. A CITE line binds the cited file's current hash, so editing that source after approval requires refreshing the CITE hash from `jstack sha` and re-syncing; on a 2026-12-22 task this produced repeated post-approval `sha` warnings. Cite a reference or contract file instead when the approved implementation will edit the source. `sha --sync` does not rewrite CITE lines, and a git commit can normalize CRLF in a cited file, so update the stale `CITE <path:line> <hash>` line explicitly before running gate.

RESEARCH: <sha>
SPEC: <sha>
DECISIONS: <sha>
CITE <path:line> <sha>

Leave Approved: no before the yes. Writing Approved: yes without the human's explicit yes is gate fraud.

Eval lane (--eval under evals/ only, for overnight drills):
Approved: yes-eval
Date: YYYY-MM-DD
By: eval-harness
Delegated-by: human name
Window: YYYY-MM-DD
Harness signs as eval-harness under prior delegation. Never write a human name in By. Window expires after 7 days. Add the same hash plus CITE lines from `jstack sha`.
Gate recomputes over content minus the RESEARCH/SPEC/DECISIONS lines, and fails on mismatch. Re-run sha after any edit, then re-approve.
