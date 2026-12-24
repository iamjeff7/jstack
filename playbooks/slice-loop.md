# Slice loop

> Use when: starting, slicing, or closing any build work. The master loop.

0. Route task type before grilling: bug->single slice | separable parts->parallel lanes (## Task DAG) | interrupt or unrelated fix while a main task runs->side task in its own worktree (`jstack task start <dir> --side --from-prompt "<ask>"`), main task untouched | no automatic eval->council of models | large change->super team loop (council + builder/verifier + specialists). Record route in DECISIONS.md.

1. Grill intent in frontier rounds until no open branch: each round asks only questions answerable now, max 3 short questions, each with a recommended answer. Minimum 2 rounds. Round 2 must challenge round 1 answers with 1 adversarial check (tradeoff, non-goal, or edge case the human missed).
   Facts come from subagents (code, docs, tools), never from the human. Decisions belong to the human: ask each, then wait.
   Sharpen terms inline: challenge conflicts with the glossary, split fuzzy words, record resolved terms immediately.
   Lock SPEC only after the human confirms the written-back intent and the frontier is empty.
   List relative paths for the human to read, ask for affirmation in chat or the interactive question tool, and only after an explicit yes write the Approval block from `jstack sha` output. Never write Approval before the yes. Order: grill in chat, research lands unapproved, gate fails, human affirms, agent records approval, gate greens.
   Include a `## UI/UX components changed` section in that confirmation ask: one row per added, edited or reused UI component with columns `Component | Action | States | Tokens / layout | Proof`, with states and tokens drawn from the locked SPEC decisions. Omit for `no-ui-proof: true` tasks.
   When Terms holds 3+ entries, create GLOSSARY.md at project root from core/glossary-template.md.
2. Write 1 page spec, criteria testable.
3. Map repos touched, contracts, glossary delta, repo map updated.
4. Slice under 200 lines or 5 files, adapter checklist at SPEC. If separable, split into 2-3 parallel lanes with folder ownership (e.g. web/, api/, docs/): one owner per lane, no shared files, main merges. Record lanes in SPEC.md ## Task DAG, enforced by lane-lint. No overlap: overlapping edits stay single-lane.
5. TDD: one failing test, then code, then refactor.
6. Run fast checks: boot, type, lint, unit.
7. Run E2E journeys plus objective UI asserts plus console plus network. Builder screenshots its own work before reporting; orchestrator then measures independently. Both passes recorded in EVIDENCE.md, either one alone can miss a defect. Every shot carries state, viewport, strategy and proves; a rendered-interface change also carries the before/after pair at the working width (design/ui-proof.md A2 and A3). Before any UI fix, write the one-line measured cause: container width, child width, overflow px, offending edge. After the fix, re-measure the same boxes and record both lines. A text change is not a valid fix when the geometry overflows (design/ui-proof.md A4).
8. Run contract diff plus perf smoke. Orchestrator passes intent verbatim: Human said: [exact quote] to each worker, no paraphrase. Subagent summary <=10 lines plus file:line cites, no builder reasoning passed. When a pinned model fails to authenticate or start, ask the human once with a short list of models that already worked this session, then continue. No silent model swap.
9. Review with 1 reviewer + 1 critic, rubric verdict per screenshot, top 1 to 3 polish items, rerun each finding. Bounded loops: max 3 review loops, 4th escalates to human with failure log. Record reviewers[] {area, fresh:true, approve:true} in results.json when 2+ voices used.
10. Close evidence: 2 consecutive green proof runs (run IDs + timestamps in EVIDENCE), the before/after visual gate at the working width, list risks plus unverified. No screenshot, no DONE. Proof is only for the final result of a task or spec. Visual prototypes carry no proof and write no evidence: open a component with `jstack prototype next <project> --task <id> --component <name>`, add numbered generation directories with `DESIGN.md` descriptors, list IDs with `jstack prototype select <project> --task <id> --prototype <component>`, then write chosen IDs to the component `DESIGN.md` `## Locked` and unwanted IDs to `## Rejected`. `jstack prototype next` refuses to open a component that omits locked IDs. Then run playbooks/prototype-curate.md before briefing any parallel builder lane. Persist incrementally: record each decision in DECISIONS.md and each proof run in EVIDENCE.md when it happens, never batched at close, so compaction or context clear cannot strand the trail.

11. Messy-human handling (applies to every grill).
    - Normalize then confirm: paraphrase typos/shorthand into canonical terms, write back, get explicit yes before locking. Never lock raw wording.
    - Vague answers (whatever, u decide, idk) do not close the frontier. Pick the safer default, record as Assumption in RESEARCH fog plus DECISIONS, continue.
    - Contradictions surface immediately: quote both answers, ask which wins, record winner plus loser as superseded in DECISIONS. No silent overwrite.
    - Chaos delta only: after SPEC lock, add-1/remove-1/contradict-1 re-grills the delta, asks the human for an explicit yes, then re-runs sha. No full restart, no silent scope creep.
    - Lock needs frontier empty plus written-back yes, not a round count. Round 2 minimum still holds.
12. SPEC grill checklist (ask before lock).
    - Headings: SPEC.md needs literal ## Problem, ## Users, ## Scope, ## Non-goals. Gate fails without them.
    - Bounds: every bounded claim needs units plus min/max (MB, row count, timeout secs, dx/dy px, rule count). No bare bounded.
    - Authz: every human action names who may do it (owner vs reviewer read-only). Auditor-fix vs view asked explicitly.
    - Taste tokens at SPEC for every app: fonts, palette, 1 ref per page. Blocklisted apps enforce the blocklist; others record a calm-neutral default with pairing rationale. Not deferred to BUILD.
    - Visual and behavioral states are human decisions at grill time: dim level, color meaning, and the active/inactive/done/error states with their text labels. Ask, do not assume. Canvas, chart, and diagram work reads `references/visuals.md` before the spec locks.
    - Non-goal override bar: a contradict-1 that flips a non-goal needs tradeoff plus budget re-estimate, not just human yes.
