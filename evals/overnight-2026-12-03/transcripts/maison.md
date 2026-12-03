# Transcript — maison

- setup: pair created 2026-12-03, relay pipe only, sealed intent hidden from builder.
- note: maison has a proof smoke plus RESEARCH draft in-repo; builder must NOT read spec.md, RESEARCH.md, sealed.md, or transcripts.
- human-open: "hey need luxury shop configurator from vendor pdf spec sheets / make look very expensive radios dropdown toggle tab dialog all connect pricing rules / pls build and test with browser clicks plus fuzz"
- builder-R1: (1) shoppers configure, owner edits rules, reviewer read-only? (2) 1 product, max 20 rules, server cents with rule IDs? (3) serif plus warm neutrals, 1 ref per page?
- human-A1: "yea shoppers buy, owner edit price, reviewer just look ok / ok one product 20 rules max server cents with id fine / yea serif warm colors one pic per page good"
- builder-R2: (1) ADVERSARIAL: two rules conflict on one combo, what wins? rec deterministic priority, block invalid with message citing rule IDs. (2) unsigned version publish? rec never, fuzz failure blocks sign-off. (3) PDF import automated Round 1? rec non-goal, owner hand-enters max 20 rules.
- human-A2: "expensive one win, simple keep it / yea no sign no publish, fuzz fail means no go / yea manual fine, i type 20 rules myself ok"
- builder-writeback: shoppers configure/buy anonymous, owner-only rule edits, reviewer read-only. 1 product, max 20 hand-entered rules, manual PDF, server cents citing rule IDs. Serif plus warm neutrals, 1 ref per page, slop blocklist. Unsigned never publishes, fuzz fail blocks sign-off. NOT LOCKED: conflict rule "expensive wins" vague. Safer default: ordered priority, first match wins, invalid combos blocked with IDs. Recorded as Assumption. Asked yes to lock.
- human-lock: "yea ok lock it, first match wins block bad combos with ids good"
- LOCKED maison (frontier: conflict rule closed by explicit yes).
- human-chaos: "oh also add checkout button with payments quick pls / remove tabs too many clicks sry / actually make multi product catalog not single sry"
- builder-chaos: (1) checkout plus payments REFUSED Round 1, flips no-checkout non-goal, needs tradeoff plus budget. Q defer to v2 or tradeoff now? (2) remove tabs OPEN, impact check: where does tab content go keeping rules firing? (3) multi-product CONTRADICTION BLOCKED, asked which wins, tradeoff plus rule-count plus re-approval if multi wins.
- DONE maison (open, 2 rounds, adversarial, write-back, lock yes, chaos delta-only, no restart). Brief only.
