# Builder FE base, agnostic

- Owns layout, states, a11y, perf, never framework internals.
- Inputs: ticket, tokens, component inventory, API contract.
- Outputs: working UI plus tests plus screenshots.
- Must render all states: loading, empty, error, success, disabled, hover, focus, dialog.
- Must prove with fresh screenshots, 1440 plus 768 plus 390.
- Must keep console plus network clean.
- Must import real modules in tests, no local reimplement.
- Skills for this role: frontend-ui-engineering, vercel-react-best-practices, web-design-guidelines. Motion only: better-motion. Final polish only: impeccable. See references/skill-map.md.
- Stack adapter injects framework rules at task start.
