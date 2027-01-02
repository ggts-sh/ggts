# Chart Library Design Contract

ggts is a fast agent-native implementation of the grammar of graphics in TypeScript, inspired by ggplot2.

This document states the chart-library visual and interaction contract. Executable numeric tokens live in [`packages/core/src/theme.ts`](../packages/core/src/theme.ts); palette values live in [`packages/core/src/scales/train.ts`](../packages/core/src/scales/train.ts). When prose and code differ, update both in the same change and treat code as the rendered contract.

Documentation shell tokens (`--site-*`), typography, surfaces, and editorial copy rules live in [`docs/site-design.md`](site-design.md). Docs-shell tokens must never become chart-theme defaults or alter an explicit chart theme.

## Aesthetic direction

- **Register:** quiet editorial data graphics.
- **Decoration:** minimal. Typography, spacing, and data marks establish hierarchy.
- **Inspiration:** conceptual grammar from ggplot2; typography, light grid hierarchy, and absent heavy frames from hrbrthemes; selected palettes and theme structures from ggthemes. ggts is an independent implementation with no affiliation to those projects.
- **Priority:** the plot holds primary visual weight. Titles, controls, tooltips, legends, and diagnostics support the data without turning the chart into an application card.

## Typography

Roboto Condensed is the default chart family because narrow proportions preserve plotting area and label legibility. `@ggts-sh/svelte` self-hosts Light (`300`), Regular (`400`), and Bold (`700`) WOFF2 files; chart rendering must not depend on a network font.

Default / `hrbr` hierarchy:

| Role                 |   Size |    Weight | Use                                    |
| -------------------- | -----: | --------: | -------------------------------------- |
| Title                |   18px |       700 | Main measure and scope, left aligned   |
| Subtitle             |   13px |       300 | Scope context below the title          |
| Base and tick labels | 11.5px |       300 | Axes, legends, annotations             |
| Facet strip          |   12px |       400 | Small-multiple identity                |
| Axis title           |    9px |       400 | Quiet scale context                    |
| Caption              |    9px |       300 | Source and footnote                    |
| Tool labels          |   14px | inherited | Visible interaction modes and recovery |
| Tooltip value        |   16px | inherited | Inspected datum value                  |

Use tabular numerals for crosshair labels, tooltip values, and aligned numeric data. Never substitute browser `system-ui` as the default chart face. Custom themes may replace the font stack; every role must inherit that selected chart family.

## Guides and responsive presentation

Follow [ADR-0019](decisions/0019-responsive-guide-presentation.md). Guides explain scales; they do not redefine domains, transforms, breaks, assignments, or datum keys. Axis, legend, colorbar, and colorsteps configuration may change titles, visibility, order, orientation, placement, spacing, and collision treatment. Full semantic labels remain in the scene and accessibility surface even when visible text abbreviates.

Automatic non-position guides stay right of the panel above `480px` container width when at least `320px` of panel remains. Otherwise they move below: ramps switch to horizontal orientation and discrete keys wrap without shrinking typography. Explicit right and bottom guides may occupy both zones. Merge discrete keys when value identity, source field, labels, title, scale family, missing-value policy, and interaction semantics match.

Guide dimensions come from `ThemeTokens`: title size, legend key size and gaps, block gap, and colorbar thickness and minimum length. Bounded per-guide overrides preserve the typography hierarchy and semantic interaction target. Static numeric ticks and bins are not tab stops; exact finite entries retain native button semantics and complete accessible names.

## Fixed-aspect coordinates

Follow [ADR-0020](decisions/0020-fixed-aspect-data-rectangle.md). Fixed coordinates constrain the data rectangle, never the outer chart box. Allocate titles, captions, axes, and responsive guides first; then fit the largest centered rectangle whose physical y-unit/x-unit ratio matches `ratio`. Panel fill, grids, clipping, marks, axes, and facet strips occupy that rectangle. Unused gutters paint `letterboxFill` (defaults to `paper`) with no grid, border, card, or host-background leak.

Fixed-scale facets share equal data-rectangle dimensions. Free positional facet scales are incompatible with fixed aspect because they imply conflicting physical units. Never stretch the requested ratio to satisfy a narrow container. Below `64px` on either fitted dimension, retain the exact rectangle, drop minor furniture, mark the layout degraded, and emit one author diagnostic.

## Color and palettes

Color encodes semantics, not decoration. Theme roles style chart furniture and unmapped marks; mapped `color` and `fill` channels consume trained data scales and never inherit a theme accent by accident.

Default / `hrbr` foundation: ink `#262626`, paper and panel `#ffffff`, accent `#4385be`, grid `#cccccc`, and axis text `#4d4d4d`. The `dark` theme uses `#16181d` paper and `#e6e8eb` ink rather than an inverted screenshot. Every rendered theme color exposes a `--gg-*` CSS custom property with the resolved token fallback, allowing hosts to adapt a chart without rerunning the pipeline.

Named scheme defaults:

- `observable10` is the categorical default.
- `ipsum` and `flexoki` preserve audited hrbrthemes source order.
- `colorblind` and remaining Tableau variants preserve audited ggthemes source order.
- `viridis` is the sequential default.

Never rely on color alone to distinguish selection from zoom, focus from selection, or enabled tools from disabled tools. Preserve readable text and visible outlines in forced-colors mode.

## Theme hierarchy

Built-in themes are structural presets, not color aliases:

- `default` and `hrbr`: Roboto Condensed, hairline grids, no heavy axis frame.
- `minimal`: reduced hierarchy and quiet grid.
- `light`: light panel border with fine ticks and axes.
- `dark`: low-glare dark surface with restrained blue accent.
- `ggplot2`: gray panel, white grid, ggplot2-like sizing and ticks.
- `classic`: no grid, visible black axes and ticks.
- `bw`: white panel, grey grid, dark rectangular border for print.
- `few`, `clean`, `fivethirtyeight`, `economist`, and `tufte`: preserve the structural relationships of their references.
- `test`: pinned high-contrast chrome for package tests and visual snapshots.

Draw axes and grids with hairline strokes and short ticks where the theme specifies them. Data marks carry more visual weight than chart furniture.

## Interaction roles

Every resolved `ThemeTokens` object and matching `--gg-*` property exposes ten interaction roles:

| Role               | Meaning                             | Built-in relationship                                                                                                                                                                                                                                |
| ------------------ | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `interactionInk`   | Controls and overlay ink            | Theme ink                                                                                                                                                                                                                                            |
| `interactionMuted` | De-emphasized mark opacity          | `0.36`                                                                                                                                                                                                                                               |
| `focusRing`        | Keyboard focus and active-mark halo | Theme accent                                                                                                                                                                                                                                         |
| `crosshair`        | Crosshair guides                    | Axis text                                                                                                                                                                                                                                            |
| `selectionFill`    | Selected interval interior          | Accent at `18%` opacity                                                                                                                                                                                                                              |
| `selectionStroke`  | Selection and zoom outline          | Theme accent                                                                                                                                                                                                                                         |
| `tooltipPaper`     | Opaque tooltip surface              | Derived from `paper`, then `panel`; complete themes may use an adjacent palette tone when `paper` and `panel` match. Object `ThemeSpec` overrides keep explicit named tooltip overrides unless they set tooltip roles or extend a pure-derived base. |
| `tooltipInk`       | Tooltip foreground                  | Theme ink; may use a stronger body tone on low-contrast bases (for example Solarized base01/base1). Same explicit-override rule applies.                                                                                                             |
| `tooltipBorder`    | Tooltip hairline keyline            | Grid color; `transparent` for unframed gridless themes (`tufte`, `void`); framed gridless themes (`few`, `classic`) keep `panelBorder`; complete themes may set an explicit keyline. Same explicit-override rule applies.                            |
| `toolActive`       | Legacy interaction token (reserved) | Theme ink                                                                                                                                                                                                                                            |

`interactionMuted` is a numeric mark alpha. Host pages restyling status chrome override `--gg-toolInactive` (color), not `--gg-interactionMuted`. `--gg-theme-interactionMuted` publishes the same numeric token on the plot root for interaction chrome CSS.

### Controls and overlays

- Render no built-in tool rail above or inside the chart. Direct gestures compose without mode tabs (`<Inspect>` hover works alongside click selection and drag area tools). Applications wanting mode or recovery buttons render their own controls and bind `tool` or `createPlotInteraction()`.
- Draw crosshairs as solid hairlines no heavier than an axis guide. Back value-label text with opaque theme paper.
- Draw active marks with an unfilled halo separated from the mark. Do not recolor the datum or confuse focus with persistent selection.
- Draw interval selection with a solid `1px` stroke and translucent fill. Visible corner handles may measure `6–8px`; hit regions remain at least `44x44` CSS pixels.
- Draw zoom with an unfilled outline and a `Zoom` tag. Selection and zoom differ by fill, outline, and text, not color alone.
- Render HTML tooltips with theme paper and ink, a hairline border, `2–3px` radius, compact field/value alignment, and selectable text. Omit instructional "Click to pin" footers. Add `1–3px` elevation where the theme requires surface separation. Unframed gridless themes (`tufte`, `void`) use a transparent keyline. Framed gridless themes (`few`, `classic`) keep `panelBorder`. Pinning works by click and keyboard in every theme.

## Layout and responsive composition

Composition responds to the chart container, not the viewport. The plot clips marks and overlays to its own bounds; the floating tooltip is the sole exception and may extend to the viewport boundary.

- Below `480px` container width, pinned tooltip content docks below the plot while crosshair and focus halo stay inside the panel.
- Floating tooltips follow the pointer with an `8px` gap from viewport edges. Keyboard and touch tooltips stay beside the mark; touch opens pinned, docked content.
- Narrow containers allocate height to pinned content rather than shrinking axis labels or hiding data.

Use a `4px` spacing base. Radii follow hierarchy: `2–3px` on chart-native surfaces, `4px` on ordinary host controls, no indiscriminate pill shapes.

## Visible states

- **SSR / hydration:** render the static chart, never a blocking spinner.
- **Empty data:** preserve title and axes; render `No data to display` in the panel.
- **No inspectable marks:** show a slim status line below the plot.
- **Unavailable capability:** preserve the chart, disable the affected capability, display a short reason, and emit a developer fix diagnostic.
- **Draft area:** show an anchor, live rectangle, and `Choose opposite corner`; canceling drops the draft without mutating prior selection or zoom.
- **Success:** one resolved semantic target drives mark treatment, crosshair, labels, narration, and tooltip. Delete or Backspace clears active selection when point or interval selection mode is active; double-click resets zoom; external controls may call `createPlotInteraction()` or `resetScales()`.
- **No nearby target:** show no overlay and no error.

## Accessibility and motion

- Expose one focusable chart surface with virtual datum navigation rather than one tab stop per mark. Legends, tooltips, and clear controls remain deliberate tab stops with native semantics.
- Free-standing recovery controls use `44x44` CSS-pixel hit regions. Dense legend rows may use the WCAG 2.2 `24x24` minimum when adjacent targets do not overlap.
- Focus stays visible and clear of tooltips. Escape cancels or dismisses the current interaction and restores focus.
- Polite narration states the active axis value, focused member, member count, and pin state once. Grouped details stay in labelled, navigable DOM.
- Under `forced-colors`, drop translucent fills, map focus and selection outlines to system colors, and preserve the `Zoom` label and outline distinction.
- Chart marks and plot furniture use zero decorative entrance or continuous animation. Short opacity feedback (`160ms`) on tooltip enter and exit is the sole chart-chrome motion; scale is forbidden. Under `prefers-reduced-motion: reduce`, durations drop to `0.01ms`. Meaning never depends on motion.

## Rejected patterns

Do not ship:

- thick default axes, heavy panel frames, or ticks that overpower marks;
- generic system fonts, rasterized labels, or network-only font loading;
- pill-button toolbars, icon-only modes, hidden recovery actions, or controls over marks;
- decorative gradients, large rounded chart cards, or heavy default shadows;
- dashed or animated marching-ants selection rectangles;
- color-only state distinctions or one universal interaction accent;
- viewport breakpoints for chart internals, overflowing SVGs, or overlays escaping the root (other than floating tooltips);
- spinners replacing SSR output, silent capability degradation, or error copy on no-target pointer movement.

## Change discipline

Visual changes update executable tokens and tests together. Check theme changes against `default`, `dark`, `ggplot2`, `hrbr`, and at least one ggthemes-derived preset. Check interaction changes across narrow containers, forced colors, reduced motion, keyboard focus, and SSR/hydration.

## Decisions log

| Date       | Decision                                                      | Rationale                                                                                                      |
| ---------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 2027-01-02 | Split `DESIGN.md` into `chart-design.md` and `site-design.md` | Keeps chart-primitive geometry contracts distinct from docs-site typography, surfaces, and editorial copy      |
| 2026-12-31 | Move the site to Inter, IBM Plex Mono, and stepped surfaces   | Site and charts shared a type family and white ground, so charts blended into the page                         |
| 2026-12-22 | Limit the floating tooltip by the viewport, not the plot      | Tooltip changed sides in the middle of small charts; it now follows the pointer                                |
| 2026-08-16 | Allow click-opened search dialog motion                       | Centered scale on wide viewports; opacity only when the dialog is full-viewport; no keyboard toggle            |
| 2026-08-06 | Allow restrained functional docs-shell motion only            | Spatial drawers, press feedback, and opacity state crossfades; chart marks stay motion-free                    |
| 2026-07-14 | Establish quiet editorial data graphics as the system         | Matches the audited ggplot2/hrbrthemes/ggthemes references and makes good defaults the default outcome         |
| 2026-07-14 | Keep `theme.ts` as executable token truth                     | Prevents prose from becoming a parallel styling implementation                                                 |
| 2026-07-14 | Derive ten interaction roles from each theme foundation       | Keeps controls and overlays coherent across light, dark, and custom themes without hard-coded universal colors |
