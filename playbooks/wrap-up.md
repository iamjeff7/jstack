# Wrap up

> Use when: the human says "jstack, wrap up this session" at the end of a finished task.

Finished-task path only. If the task is unfinished or `jstack gate` is red, refuse to close, say what is missing, and point to `jstack, handoff` (offer to write it). Never mark an unverified task done.

1. Run `node <jstack>/scripts/jstack.mjs gate <projectDir> --task <id>`. Require green before anything closes.
2. Update docs affected by the task: project docs, AGENTS.md, README, generated docs such as `jstack docs`. Keep edits tight.
3. Commit task changes with the commit-changes skill. Commit only task-related files; flag unrelated dirty files instead of sweeping them in.
4. Close the task: `node <jstack>/scripts/jstack.mjs task close <projectDir> --task <id>` (add `--promote-explainer` for staged side-task explainers when asked). For side worktrees, steps 2 and 3 happen before close so the merge includes the docs.
5. Servers: only project dev servers. Detect running ones from this task's background shells and processes plus listening ports matching project config (package.json, compose, documented dev command). Ask one batched question: stop detected servers, or start the project dev server when none is running. If the project has no known dev server, skip this step.
6. Retro: analyze chat history for every session id recorded in TASK.md `Sessions:` from the local OpenCode store (`~/.local/share/opencode/opencode.db`: `session_v2`, `session_message`, `session_part`), plus HANDOFF.md, TASK.md, EVIDENCE.md, DECISIONS.md, and git history. If transcripts are unavailable, use those artifacts. Follow `core/retro-template.md`, output in chat only, no RETRO.md. Show at most 3 concrete suggestions, then ask one batched approval. Apply only approved edits. Targets are project or global docs, AGENTS.md, and skills; turn a repeatable step into a skill only when it removes repeated mistakes or rework. Prefer editing existing guidance over adding files, and reject bloat.
7. Commit approved project-local retro edits separately from the task commit. Global edits commit in their own repo. The jstack reference repo stays read-only during delivery work from another project: write each jstack proposal in the retro copy-paste section, one block per file with path, one-line reason, and exact old/new text ready to paste. When jstack itself is the working project, apply approved jstack edits directly and commit there.
