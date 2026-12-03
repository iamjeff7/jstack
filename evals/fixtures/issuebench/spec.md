# Issuebench — Spec (G0-SPEC NOT locked)

Keyboard-first issue tracker (Linear-lite). Auth, projects, issues, board drag-and-drop, command palette, optimistic updates, filters, dark/light themes.

## Problem

Issue tracking feels heavy: mouse-only boards, no fast keyboard flow, filters slow, empty plus loading plus error states inconsistent. Bad outcome: team avoids the tracker, work lives in chat.

## Users

- Member: creates projects plus issues, drags cards, runs command palette, snoozes issues, filters.
- Viewer (read-only): views boards, filters, issues. No create, move, or snooze rights.

## Scope

- Auth: session login plus logout, member vs viewer roles enforced server-side.
- Projects plus issues: CRUD, statuses (todo, doing, done), priority, labels, assignee. Seed realistic fixtures: long titles, long emails, 200-char titles, empty projects.
- Board: drag-and-drop across columns with keyboard move alternative (arrow keys), optimistic update with rollback on failure.
- Command palette (CmdK/CtrlK): fuzzy search issues plus actions, full keyboard operation, focus trap plus visible focus ring.
- Snooze popover: defers an issue to a date, reuses existing popover primitives plus tokens, records reuse reason.
- Filters: status plus label plus assignee plus text query, shareable query string.
- Themes: dark plus light via tokens, no hardcoded colors.
- Taste tokens (G0-locked): fonts (body plus mono pairing with rationale), palette (bg, surface, text, muted, primary, danger), radius, 1 ref per page.
- Responsive 1440/768/390, no horizontal overflow, touch targets >=44px, console plus network clean.

## Non-goals

- No realtime collaboration. No billing or subscriptions. No email notifications. No production SSO.

## Contracts (v1, versioned in `contract.json`)

- `POST /api/auth/login` → `{ token, role }` member or viewer.
- `GET /api/projects` → `{ data: [{ id, name }] }` paged.
- `POST /api/projects` → `{ id, name }` member only.
- `GET /api/issues?project={id}&status={s}` → `{ data: [{ id, title, status, labels }] }` paged.
- `POST /api/issues` → `{ id, title, status }` member only.
- `PATCH /api/issues/{id}` → `{ id, status }` member only, move plus edit.
- `POST /api/issues/{id}/snooze` → `{ id, snoozedUntil }` member only.
- Errors: RFC7807 problem details. Dates ISO-8601 UTC.

## Testable acceptance

1. Token change: switch primary color plus radius token once, rebuild, recapture. Every component updates; hardcoded values fail.
2. 10th screen: settings area built after the first 9 screens reuses existing primitives; reviewer confirms it looks like the 1st screen.
3. 360px: board at 390 has zero horizontal overflow, columns scroll inside their container, touch boxes >=44px.
4. Snooze: popover matches existing patterns, keyboard reachable, escape closes, focus returns to trigger.
5. Palette: CmdK opens, fuzzy query finds an issue by substring, enter navigates, all keyboard with visible focus.
6. Optimistic: drag card to done, UI updates instantly, failed save rolls back with error banner.
7. UI: all states screenshotted (empty, loading, error, partial, offline, disabled, hover, focus-visible, open dialog), rubric verdict per shot.
8. Contract diff exact both ways green. Perf smoke p95 recorded.

## Stacks + budgets

- Web: Vite plus React TS strict, route-split, bundle <250KB js gzip target.
- API: .NET 10 minimal vertical slices, SQLite via versioned SQL (`schema_version` journal), FK on, WAL on, busy timeout plus retry. DB gitignored, seed separate, tests use separate file.
- Budgets: issue list p95 <500ms local, palette open <100ms local, bundle delta recorded.

## Risks accepted

- Demo-grade auth (session token, no SSO). Documented. Production needs real identity plus secret scoping.

## Gates

- G0-SPEC: RESEARCH.md approved plus this file. G1-BUILD: dotnet test plus tsc plus vite build green. G2-PROOF: journeys plus asserts plus shots plus contract plus perf. G3-DONE: EVIDENCE.md plus risks plus unverified.

Based on .jstack/RESEARCH.md TBD
