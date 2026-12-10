---
description: Reinstall the jstack skill from the reference repo
---

Reinstall jstack:

1. Resolve the `jstack` reference path. If none is registered, ask the user for the repo path.
2. Copy `<jstack>/skills/jstack/SKILL.md` to `<global-config-dir>/skills/jstack/SKILL.md`, creating the folder if absent and overwriting the old file.
3. Compare the SHA-256 hash of both files and report match or mismatch with both hashes.
4. Do not write inside the reference repo. No dependency install is needed, the scripts run with plain `node`.
5. Report the installed skill path and finish.
