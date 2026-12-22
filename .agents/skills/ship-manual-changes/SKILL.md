---
name: ship-manual-changes
description: Commit all manual changes in the current repo and push to the current branch immediately.
disable-model-invocation: true
---

# Ship manual changes

Invoke only when the user asks to commit and push their manual changes right away. This overrides the default commit-only rule in `commit-changes`: commit and push, no confirmation round, no branch creation, no selective staging.

1. Run `git status --short`, `git diff`, and `git log --oneline -10`. If there are no changes, stop and report that.
2. Check the diff for secrets, key files, or private data. If any appear, stop and list them instead of committing.
3. Write one commit message in the repo's style from `git log` (here: `type(scope): summary`, imperative, why over what; no AI attribution or co-author lines).
4. Stage everything with `git add -A`, then `git commit -m "<message>"`.
5. Push the current branch with `git push`. Report the branch and commit SHA.

Done when `git status --short` is clean and the commit is on the remote branch.
