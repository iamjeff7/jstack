# Setup jstack (fresh machine)

Needs: git, node, OpenCode for the full install. Node plus OpenCode only for
the no-clone path.

## No-clone path (use only)

Paste this into the global `~/.config/opencode/opencode.json`, new session,
then `@jstack The assignment is: <verbatim>`:

```json
{
  "references": {
    "jstack": {
      "repository": "iamjeff7/jstack",
      "description": "Delivery workflow: research-first gates, slice loop, proof lint. When attached or named, load jstack/AGENTS.md first and run the assignment through its gates and playbooks against the current project. Read-only, never write inside it."
    }
  }
}
```

OpenCode clones the repo into its own cache on first use and refreshes
daily. No local checkout. If `@jstack` looks empty on the very first try,
send one more message once the background clone lands.

## Full path (contributors)

```sh
git clone https://github.com/iamjeff7/jstack.git
cd jstack
node scripts/install.mjs
```

One command, once per machine. Installs the `jstack` skill, the `/jstack`
plus `/setup-jstack` commands, and a local-path `@jstack` reference into the
global OpenCode config. Idempotent, safe to re-run.

## 2. Setup

```
/setup-jstack
```

Pins builder plus messy models for this machine. Run once, re-run when models change.

## 3. Use

```
/jstack The assignment is: <verbatim>
```

or `@jstack The assignment is: <verbatim>`. Both boot the same flow:
grill, spec, build, proof, evidence against the current repo. Project state
(`.jstack/`, `spec.md`, `EVIDENCE.md`) lives in the repo, never in jstack.

## Rule

The agent reads jstack, never writes it. Framework changes promote through
`.jstack/archive/` plus morning review only.
