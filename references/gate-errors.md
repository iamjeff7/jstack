# Gate errors

Map from gate failure text to the doc that fixes it. Load the doc, fix, rerun.

- `missing RESEARCH.md` → core/research-template.md, then write the file (or `jstack task template <dir> --template research`).
- `spec.md must cite research` → add `Based on RESEARCH.md <sha>` line to spec.md, sha from `jstack sha`.
- `spec.md omits:` → spec.md lacks a required heading, see evals/fixtures/issuebench/spec.md shape.
- `missing DECISIONS.md` → core/decisions-template.md, then write the file.
- `missing PLAN.md` → core/plan-template.md, then write the file.
- `multiple active tasks` → `jstack task list <dir>`, then add `--task <id>` to the command.
- `owns overlap` or `declares no Owns` → set non-overlapping `Owns:` globs in each TASK.md, or run one in a `--side` worktree.
- `task worktree has uncommitted changes` → commit in the worktree, or pass `--force` when abandoning.
- `explainer promote blocked` → shared `.jstack/explainers/` changed since task start. Compare both, then rerun with `--force` to overwrite (recorded in DECISIONS.md).
- `plan-task-missing-done` → give the named PLAN.md task a Done line with testable criteria plus Proof, then rerun.
- `step-zero-state-missing` → SKILL.md Step 0, create the named file from its core/ template, then rerun.
- `Approval omits` → run `node scripts/jstack.mjs sha <projectDir>`, paste hashes into Approval.
- `hash stale` → file changed after approval. Re-run sha, re-approve, record in DECISIONS.md.
- `By: must name a real human` → agent self-approval attempt or placeholder. Human pastes the Approval block.
- `yes-eval needs --eval flag` → eval Approval used without flag. Rerun `gate0 <dir> --eval` under evals/.
- `needs Approval: yes-eval` → --eval run with human Approval. Switch to yes-eval signed by eval-harness.
- `By: must be eval-harness` → --eval run claimed a human name. Harness must sign as itself, never as you.
- `needs Delegated-by` → --eval Approval lacks delegating human. Add Delegated-by first plus last name.
- `Window expired` → delegation older than 7 days. Re-delegate with fresh Window date.
- `cite resolves nowhere` → invented path. Point at a real file:line in the repo.
- `Approval omits CITE` → paste the CITE line from `jstack sha` output for that cited file.
- `research stale:` → cited file changed since approval. Re-research the delta, re-run sha, re-approve.
- `section empty` → heading with no content. Write the section or cut the scope.
- `spec research hash differs` → spec cites a different RESEARCH than the file. Re-run sha, fix the cite line.
- `missing results.json` → run the proof script first, then proof lint.
- `missing file:` or `gap in` → proof shots incomplete, see design/ui-proof.md layout rules.
- `EVIDENCE.md omits` → add the listed shot to EVIDENCE.md tables.
- `onlyInContract` or `onlyInCode` → playbooks/contract-diff.md, fix routes both ways.
- messy vague lock -> playbooks/slice-loop.md section 11.
- messy contradiction delta -> playbooks/messy-validation.md Templates.
- authz over-permissive (auditor fix vs view) -> slice-loop s12, fix before G0, breaks at G5 otherwise.
- non-goal flip without tradeoff -> slice-loop s12 override bar, re-estimate required.
- reversal without chaos keywords still triggers chaos checks (first said / going with / instead count).
- bare bounded without digits fails: add units plus min/max on the same line.
- non-goal flip needs tradeoff plus budget re-estimate recorded.
- proof with zero shots fails; shotCoverage needs non-empty routes array.
