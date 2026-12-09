# Visual rules, canvas plus diagram plus axis

Long form for the visual asserts. `design/ui-proof.md` section A holds the mechanical asserts, this file holds the reasoning behind them. Read both before building a canvas, chart, or diagram.

## Canvas and diagram geometry is fixed
- Every node, slot, card, or label on a canvas has a fixed px size and a fixed position. Size comes from tokens, not from the content inside it.
- Values are clipped, never wrapped: nowrap plus ellipsis plus tabular numerals so digits line up column to column.
- Proof asserts the bounding boxes of every canvas element are identical across at least three states. A box that moves between states fails.
- Changing geometry is a spec decision, not a review fix. Decided at spec time or not at all.

## Diagram shows its real structure
- Every branch, every loop-back edge, every terminal appears in the diagram.
- Reading order is explicit: step numbers plus START and END markers.
- A linear strip with no decision and no terminal is incomplete, not simplified. Review says so instead of shipping it.
- An unlabeled branch hides a rule from the reader. Label it or cut it.

## Constraints are drawn where the result is shown
- Idle time, unavailable windows, exceptions, and fallbacks are drawn at the place the result appears.
- Never imply a constraint by absence. A gap in a bar, an empty lane, a missing row all mean something to the reader.
- Fallback and exception paths carry their own marks, not a footnote.

## Axis domain comes from the whole dataset
- The domain of a time axis or chart is computed from the full dataset, not from what has been revealed so far.
- A domain that grows with progress rescales the chart and moves existing marks under the reader. Fix the domain from the full set.
- Assert the domain is identical across the states being compared.

## Dense axes get a label policy
- Label step is chosen from the span: more span, fewer labels.
- Edge labels are anchored to the edge, never dropped to make room.
- A measured bounding-box pass hides colliding labels. No two labels may intersect.
- Measure, do not eyeball. A thumbnail hides a collision the page shows.

## Overlays follow one convention
- One shared guide, never per-row copies. Per-row copies drift and multiply.
- The guide snaps to the data granularity: it points at a real value, not between values.
- Position it absolutely so showing it never changes layout.
- `pointer-events: none` where the overlay must not block the control under it.
- Hide it on leave, and never leave it stuck on screen.
- Bind listeners exactly once. A re-render that re-binds stacks handlers and doubles the effect.

## Legend carries the color vocabulary
- One color, one meaning, decided at spec time.
- The vocabulary is rendered in the page as a legend, next to the thing it explains.
- A color that means "not a special case" instead of "inactive/active" fails review.
- Every state carries a text label, badge, status word, or status column. Color, opacity, and border are not labels.
