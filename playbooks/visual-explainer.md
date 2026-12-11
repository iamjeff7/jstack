# Visual explainer

> Use when: the human says "jstack, explain about <topic>" or asks for a visual explainer in the shared notebook.

Explain for a visual learner with ADHD. Clear first, pretty second. Every visual must remove load, not add it.

## Output

- Write to `.jstack/explainers/<topic-slug>/`.
- Slug: lowercase words joined by hyphens, short and recognizable. Never use `_assets` as a topic.
- Files: `index.html`, `style.css`, and `script.js` only when the page is interactive.
- If the topic folder exists: stop, show the existing files, ask replace or new topic. Never overwrite silently.
- Main task writes the shared notebook directly.
- Side task writes `.jstack/tasks/<id>/explainers/<topic-slug>/`, then promotes with `task close <id> --promote-explainer`.
- Shared `_assets/` is main-task infrastructure. Side tasks never stage it. If shared KaTeX is missing, a side task stops and asks.
- Link math assets with the final path `../_assets/katex/...`. For pre-promotion QA, use a temporary local copy and remove it before close.

## Shape

Scale to the topic. A small topic gets a short page and one useful visual. A large topic can get the full set.

1. TL;DR first: one plain-English sentence plus one real-world analogy.
2. Concrete before abstract: analogy first, then the technical term.
3. Relational map: show what triggers what, what depends on what, and what breaks.
4. Interactive stepper only for a process, algorithm, or causal chain.
5. Comparison table only when there are things to compare.
6. Sanity check: one low-pressure question that tests the mental model.

If a visual does not help, cut it.

## Visual style

- Max 3 lines per paragraph. White space is part of the design.
- Bold anchor words in bullets so the eye can scan.
- Flow left-to-right for time and process, top-to-bottom for hierarchy. Do not mix directions in one diagram.
- Label every arrow with a verb or condition.
- Leave at least 50px between shapes and container edges.
- Typography: Inter, Helvetica, or Arial. Titles 20px bold, headers 14px bold, body 13px with 1.5 line height.
- Tables: `table-layout: fixed`, width 100%, `overflow-wrap: break-word`, `vertical-align: top`, 12px 16px padding. No horizontal clipping.

Calm Focus Palette:

| Role | Fill | Stroke | Text |
| --- | --- | --- | --- |
| Canvas | `#F8FAFC` | `#CBD5E1` | `#0F172A` |
| Core concept | `#DBEAFE` | `#2563EB` | `#1E3A8A` |
| Action or process | `#CCFBF1` | `#0D9488` | `#115E59` |
| Connection or data | `#FEF3C7` | `#D97706` | `#78350F` |
| Warning or blocker | `#FFE4E6` | `#E11D48` | `#881337` |
| Outcome or goal | `#DCFCE7` | `#16A34A` | `#14532D` |

## Diagrams

Use `drawio-skill` for flows, decision trees, architecture, timelines, and cause-and-effect pipelines. Use `excalidraw-diagram` for mind maps, mental models, analogies, and relationship webs. Inline SVG is the optional fallback when neither skill fits or is installed. Say which fallback was used.

## Math

- Keep LaTeX source in the HTML. Render with local KaTeX.
- Inline math: `$...$`. Display math: `$$...$$`.
- Vendor `katex.min.css`, `katex.min.js`, `auto-render.min.js`, and the KaTeX `fonts/` directory from a pinned npm release into `.jstack/explainers/_assets/katex/`.
- No CDN, no network fetch at page open.
- Enable auto-render for `$...$`, `$$...$$`, `\(...\)`, and `\[...\]`.
- If a formula fails to render, keep the raw LaTeX visible in a readable code style and record it in the report. Never leave blank space.

## Interactive stepper

When used, include four styled controls: Reset, Step Backward, Step Forward, Finish.

- Reset returns to step 0. Back is disabled at step 0.
- Forward highlights the active node and updates the plain-English explanation box.
- Finish jumps to the final state.
- Keyboard controls work. Focus states are visible. The explanation box uses `aria-live="polite"`.
- Respect `prefers-reduced-motion`.
- Dim inactive steps, but keep text readable.

## HTML safety and access

- Escape every topic string before putting it in HTML.
- Use semantic HTML: headings in order, `button` for controls, `table` for tables.
- Every diagram has alt text or an adjacent text description.
- Check text and background contrast. Do not rely on color alone.
- Local assets only. No network requests.

## Visual QA

Spawn a subagent every time with the `subagent` tool.

If the child has browser or Playwright tools:
- Measure the current browser viewport and use that viewport only. Record its width and height in the report.
- Take full-page screenshots at the user display viewport. Do not invent extra widths.
- Click through every stepper state and screenshot each one.
- Check overlapping text, arrows crossing labels, clipped tables, formula overflow, contrast, console errors, and palette compliance.
- Report that narrower layouts are unverified.

If the child has no browser tools:
- Do static review of HTML, CSS, and JS. Check structure, escaping, math markup, stepper states, accessibility attributes, and obvious overflow risks.
- Say clearly that the browser pass was not run.

Fix findings and rerun. Max 3 fix loops. After that, stop and report what still fails, with the unverified list.

## Report

When done, report:
- Full absolute path of the entry file only: `index.html`, as a clickable `file:///` link so the human can ctrl+click it open in the browser.
- Do not report the folder path or every asset path unless the human asks.
- Diagrams and which skill or fallback made them.
- Math render status and any raw fallback.
- QA mode: browser or static only. Viewport if measured.
- Remaining risks and unverified states.
