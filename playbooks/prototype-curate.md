# Prototype curate, converge step

> Use when: a human picked descriptors across generations and variants come next. Between approval and next-round briefs.

1. One task holds many component rounds: `.jstack/tasks/<id>/prototypes/<component>/DESIGN.md`. Generations are numbered directories under that component, each with its own `DESIGN.md` holding `- [ID] text` descriptors.
2. Every screenshot comes from the running prototype, never mocked. One screenshot per descriptor worth judging.
3. Mix across generations: pick descriptor A from generation 1 and descriptor B from generation 2, by ID. Write picked IDs under `## Locked` and unwanted IDs under `## Rejected` in the component `DESIGN.md`. Keep the descriptor text next to each ID.
4. DECISIONS.md gets a pointer to the component `DESIGN.md`, not a duplicate FROZEN/FREE list. One contract, one place.
5. `jstack prototype next <project> --task <id> --component <next>` seeds the next component with all locked IDs and refuses to proceed if an existing component omits any. Builder briefs paste the Locked list verbatim. A variant changing a locked item fails review regardless of quality.
6. A confirmed generation is frozen: never edit its DESIGN.md, descriptors or screenshots. Later work opens a new numbered generation directory and carries `## Locked` IDs forward.
