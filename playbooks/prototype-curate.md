# Prototype curate, converge step

> Use when: human approved a prototype and variants come next. Between approval and next-round briefs.

1. Break the approved prototype into components before writing any next-round brief. Components are layout regions plus behaviors: table, winner pills, verdict pills, overlay lanes, tooltips, selection states, buttons, dialogs, headers. One component, one title, one screenshot. Every screenshot taken from the running prototype, never mocked.
2. Build one throwaway HTML gallery, one file, Temp only, no repo writes, no other tooling. Each entry: component title, screenshot, three-way verdict control (keep / drop / keep-with-note) plus a one-line note field.
3. Human marks every component. Unmarked counts as drop, never as keep. Read the verdicts back, write them into DECISIONS.md as two lists: FROZEN (keep, copied exactly next round) and FREE (open to reinvent, note attached where one exists).
4. Delete the gallery file and confirm it is gone (re-list Temp, no match). Its contents now live only in DECISIONS.md plus the screenshots referenced there. By design no gallery file survives this step.
5. Every following builder brief pastes the FROZEN list verbatim. The reviewer diffs each variant against FROZEN instead of eyeballing. A variant changing a FROZEN item fails review regardless of quality.
