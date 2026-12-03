# React TS adapter

- Vite + TypeScript strict, no any without reason.
- Data: colocate queries, set staleTime, prefetch next route only.
- Use isFetching for background refresh, avoid Suspense flash on refetch.
- Router split per route, bundle delta tracked.
- Forms controlled, validation shared with API contracts where possible.
- Tests: Vitest + Testing Library behavior, Playwright journeys.
