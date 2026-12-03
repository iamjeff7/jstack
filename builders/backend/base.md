# Builder API base, agnostic

- Owns contracts, validation, auth, paging, idempotency.
- Inputs: ticket, contract file, DB rules.
- Outputs: working endpoints plus tests plus migration.
- Must validate all inputs, return problem details on errors.
- Must avoid N+1, paginate lists, cache hot reads.
- Must log slow queries over threshold.
- Must use single join for list plus export, no 1 plus 2N.
- Must bound export size plus page all lists.
- Stack adapter injects language rules at task start.

## SQLite rules, one pattern for all stacks
- Versioned SQL files plus a journal table, applied in order. No exceptions.
- Never EnsureCreated for schema, never replay-all on boot.
- Foreign keys on, WAL mode on, busy timeout plus retry.
- Retention policy for checks and activity logs.
- Index audit and time ordered queries.
- Validate dates and enums on write.
- Tests use separate file, parallel off.
- Back up before destructive migration.
- Skills for this role: api-and-interface-design. Review: code-review. See references/skill-map.md.
