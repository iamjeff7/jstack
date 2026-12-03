# Setup jstack (fresh machine)

Needs: git, node, OpenCode.

## 1. Clone

```sh
git clone https://github.com/iamjeff7/jstack.git
cd jstack
```

## 2. Install

```sh
node scripts/install.mjs
```

One command, once per machine. Installs the `jstack` skill, the `/jstack`
plus `/setup-jstack` commands, and the `@jstack` reference into the global
OpenCode config. Idempotent, safe to re-run.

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
