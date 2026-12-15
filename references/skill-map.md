# Skill map (public skills in jstack work)

Parent prompts name skills verbatim. Subagents start blank otherwise.

## Pin rule

Vendor-official skills are free to use. Community skills require reading SKILL.md plus scripts first, verdict recorded in DECISIONS.md before use.

## Use now (available here)

| Phase | Skill | Install source |
| --- | --- | --- |
| SPEC grill | grilling (frontier rounds), domain-modeling (terms inline), stolen concepts not dependencies | built-in |
| UI build | frontend-ui-engineering, vercel-react-best-practices, web-design-guidelines | built-in |
| UI states polish | better-accessibility | built-in |
| Motion, only if animating | better-motion | built-in |
| API design | api-and-interface-design | built-in |
| Debug | systematic-debugging | built-in |
| Review | code-review, verification-before-completion | built-in |
| Route | task type -> lane (bug single, separable lanes, no-eval council, large super-loop) | built-in |
| Ship | shipping-and-launch | built-in |

## Consider installing (vendor, skills.sh)

| Skill | Why | Install |
| --- | --- | --- |
| find-skills | discover skills per task instead of guessing | `npx skills add vercel-labs/skills --skill find-skills` |
| before-and-after | screenshot comparison for UI polish passes, fits ui-proof | `npx skills add vercel-labs/before-and-after --skill before-and-after` |
| agent-browser | browser debugging when Playwright scripts are not enough | `npx skills add vercel-labs/agent-browser` |

Not run by me: installs write outside the repo and fetch third-party code. Run yourself, then tell me and I map them above.

## Do not install (wrong stack)

Vercel AI SDK, commerce, turborepo, Next.js-only (next-dev-loop, cache-components), React Native. jstack is Vite plus .NET. Skip all.

## Prune (overlap, context cost)

Taste skills overlap: design-taste-frontend, frontend-ui-engineering, impeccable, ui-ux-pro-max. Never load more than two per task. Default frontend-ui-engineering. Add impeccable for final polish only. Drop the rest from prompts.
