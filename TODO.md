# TODO

- [ ] Run baseline vs jstack once, log failure entries, record tokens plus time.
- [ ] Plan B - 7 orchestration patterns enforced (DAG, loops, lanes, routing, chaining, orchestrator, evaluator)
  - [ ] DAG + lanes via lane-lint.mjs + gate.mjs, spec ## Task DAG
  - [ ] Loops bound max 3 + escalate via proof-lint loops/escalated + slice-loop
  - [ ] Routing table via roles/README + slice-loop step 0 + skill-map
  - [ ] Orchestrator verbatim via research-template + slice-loop step 8
  - [ ] Evaluator via prototype select descriptor listing + prototype next lock check + proof-lint reviewers + targets
- [ ] Plan C - runtime hardening (out-of-the-loop path)
  - [ ] Add request_approval tool + task-scoped expiring delegation, CODEOWNERS, signed By (copy-paste Approval removed: agent writes it after chat affirmation)
  - [ ] Add session.state + output_key unique keys, task/progress ledgers, condensed summaries only
  - [ ] Generalize contract-diff beyond C# to OpenAPI field-level, add perf p95 + flake quarantine + retry/bisect policy, skill lockfile/hash pin
