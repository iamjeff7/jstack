# Setup jstack (fresh machine)

Needs: git, node, OpenCode or Claude Code.

## 1. Clone

```sh
git clone https://github.com/iamjeff7/jstack.git
cd jstack
```

## 2. Install

Global (every project on this machine):

```sh
node scripts/install.mjs
```

Local (this project only, travels with the repo):

```sh
node scripts/install.mjs --local <projectDir>
```

Both install the `jstack` skill, the `/jstack` plus `/setup-jstack`
commands, and the `@jstack` reference. Project installs win over global on
name clashes. Idempotent, safe to re-run.

## 3. Setup

```
/setup-jstack
```

Pins builder plus messy models for this machine. Run once, re-run when models change.

## 4. Use

OpenCode:

```
@jstack <assignment>
```

Claude Code:

```
/jstack <assignment>
```

Same flow either way: grill, spec, build, proof, evidence against the
current repo. Project state (`.jstack/tasks/<id>/`, `STATUS.md`, `DECISIONS.md`,
project-level `.jstack/explainers/`, per-task `.jstack/tasks/<id>/prototypes/`)
lives in the repo, never in jstack. Legacy flat state (`spec.md`, `EVIDENCE.md`
at root) migrates with `jstack migrate`; `jstack explainer promote` moves
obvious explainer HTML into the shared notebook. The `/` vs `@` difference is
just how each harness invokes skills.

## Rule

The agent reads jstack, never writes it. Framework changes promote through
`.jstack/archive/deltas/` plus morning review only.
