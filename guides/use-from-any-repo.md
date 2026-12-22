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

Both install the `jstack` skill, the `/setup-jstack` command, and the
`@jstack` reference. Project installs win over global on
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
lives in the repo, never in jstack. Legacy flat state (`SPEC.md`, `EVIDENCE.md`
at root) migrates with `jstack migrate`; `jstack explainer promote` moves
obvious explainer HTML into the shared notebook. The `/` vs `@` difference is
just how each harness invokes skills.

## Rule

The agent reads jstack, never writes it. Framework changes promote through
`.jstack/archive/deltas/` plus morning review only.

## Browser proof by harness

A backend or SQL change that moves plan dates or more than 1% of queue output
needs live browser verification even with no UI code change: check the primary
view plus adjacent action dialogs, and record screenshots with measured
asserts (overflow px, dates/tooltips, console status, commit under test) in
EVIDENCE.md. "No UI code touched" is not by itself a reason for
`no-ui-proof: true`.

Harness order for browser tools:
- T3 Code: `preview_status` -> `preview_open` (use `target:
  { kind: "environment-port", port: <dev-port>, path: "/login" }` for a local
  dev server) -> `preview_snapshot`, `preview_act`, `preview_evaluate`,
  `preview_wait_for` -> `t3_preview_close`. Prefer snapshot locators over
  coordinates; hand login to the human in that tab, never read credentials
  from the DOM. Switch to the `browse` MCP Chrome extension only when
  `preview_*` is unavailable, unsupported or fails twice on one step,
  quoting the error first. The OpenCode `browser` skill
  (`tools.browser.*`) needs the OpenCode desktop app and returns
  `[browser.not_attached]` in T3 Code, so do not start there.
- OpenCode desktop app: load the `browser` skill, then `tools.browser.*`.

In `proof/results.json`, set each shot's `strategy` to a value from
`REAL_BROWSER_STRATEGIES` (`playwright`, `browser`, `chrome-devtools`,
`puppeteer`, `webdriver`, `cdp`, `selenium`); name the harness tool in prose,
not as the `strategy` value.
