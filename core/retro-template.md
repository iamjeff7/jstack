# Retro template

Use at `jstack, wrap up this session` in chat only. Do not write RETRO.md. Analyze every session recorded in TASK.md `Sessions:` plus HANDOFF.md, TASK.md, EVIDENCE.md, DECISIONS.md, and git history. Propose at most 3 concrete changes. Prefer editing existing docs, AGENTS.md, or skills over adding new files. Ask one batched approval before editing anything, and reject bloat.

## Outcome

One short paragraph on what shipped and what verification passed.

## Mistakes and wrong assumptions

- What happened -> what would have prevented it.

## Speed and accuracy opportunities

- What cost time or rework -> the lean change that speeds up or sharpens the next run.

## Proposed changes

| Target | Change | Why it stays lean |
| --- | --- | --- |
| `path` | One-line concrete edit | Why it removes a failure or duplicate instead of adding weight |

- Mark each suggestion approved or rejected after the human answers.

## Jstack repo copy-paste

Leave empty when the working project is jstack itself; apply approved edits directly and commit there.

For a jstack reference repo proposal, the jstack repo stays read-only from other projects. Provide one block per target file that begins with `Apply this approved retro edit directly in this repo, no task and no proof run:`, then the path, one-line reason, and exact old/new replacement text ready to paste. Bare old/new text is not enough: the receiving session reads it as new work. Use full-file content only when a file is effectively rewritten.

### `path/in/jstack`

Reason: one line.

Old:

```text
exact existing text
```

New:

```text
exact replacement text
```
