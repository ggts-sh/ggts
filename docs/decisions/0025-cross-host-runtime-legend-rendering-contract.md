# 0025 — Cross-host runtime, legend, and rendering contract

Date: 2026-12-26. Status: accepted. Parent spec: #2287. Related: #2299, #2300, #2208, ADR-0006, ADR-0011, ADR-0019.

## Context

`@ggts-sh/react` and `@ggts-sh/svelte` wrap the same `@ggts-sh/spec`, `@ggts-sh/compose`, and `@ggts-sh/core` packages. Before #2299 and #2300, each host reimplemented sizing, datum-key tracking, semantic presentation projection, legend interaction state, and parts of SVG rendering. Identical charts diverged across hosts: React muted unselected marks on selection while dropping interval selection rings (#2208), left non-rect marks muted when hovered during active legend emphasis, and dropped keyless rect sibling muting. Svelte guarded semantic projection behind `Object.isFrozen` checks for mutable emphasis arrays, used `z-index` rules on legend and status chrome in tension with ADR-0006, and diverged on gradients, glows, and numeric formatting.

## Decision

`@ggts-sh/react` and `@ggts-sh/svelte` implement one canonical contract backed by shared framework-free modules. Where a host differs from a rule below, the host is wrong and must be aligned with the shared seam.

### Runtime session and semantic projection

- **Ownership**: `@ggts-sh/compose` owns `resolvePlotSize`, `isContainerWidthProp`, unified `resolveDatumKey` (including inspect identity extraction and dropped-identity reporting), `plotLabel`, and `hasPlotLegendIntent`. `@ggts-sh/core/interaction` owns `advanceSemanticKeys` and `projectSemanticPresentation` (without pipeline imports in `semantic-projection.ts`). `@ggts-sh/core/dom` owns `observeContainerWidth`, `createPaintLedger`, `isPlotReady`, and `observeThemeChanges`.
- **Fallback dimensions and resize**: Embedded spec `width` and `height` serve as fallback dimensions when container width or explicit height is omitted. Container width observation rounds measurements, debounces through `requestAnimationFrame`, and retains the last positive width when the container collapses to zero.
- **Selection and interval rings without muting**: Point selections (`selectedKeys`) and interval selections (`intervalKeys`) draw selection rings without density gating and without muting unselected marks. Persistent selection stays visually distinct from transient hover and legend emphasis in both hosts (resolving #2208).
- **Legend emphasis and hover**: Legend/controller emphasis density-gates ring chrome at `EMPHASIS_RING_DENSITY_LIMIT` (48) and drives mute-only masks across unselected marks. Hovering any mark kind lifts that mark out of active legend mute via `mergePresentationFocusKeys`.
- **Tooltip-only hover and keyless rect mute**: Hovering without active legend emphasis does not mute siblings by default. When `inspect.muteSiblings` is enabled, hovering a rect mark mutes sibling rects for both keyed and keyless marks (passing keyless rect primitives into `buildPrimitiveInteractionMasks`).
- **Immutable emphasis contract**: Emphasis key arrays passed into semantic projection are immutable by contract. Hosts replace array references rather than mutating arrays in place, and the projection seam contains no `Object.isFrozen` mutation guards.
- **Scale reset**: Calling `resetScales()` resets retained scales and clears zoom silently without emitting `onzoom`, `oninteraction`, or screen-reader announcements.
- **Key resolution and epochs**: `priorKeys` resets on `(rows, datumKey)` changes so changing key strategy on unchanged data never emits false `INTERACTION_UNSTABLE_KEY` diagnostics. `RenderModel.dispose()` keeps ADR-0011 in-place clearing; `advanceSemanticKeys` snapshots `scene.batches` privately. Filter-only legends without interactive focus, selection, inspection, or a shared controller skip row semantic-key resolution.
- **Accessible names, readiness, diagnostics, and theme repaint**: When `ariaLabel` is omitted, both hosts fall back to `labs.title` before `sceneLabel`. Readiness (`data-gg-ready`) waits for `createPaintLedger` across all canvas strata. Both hosts deduplicate once-only interaction diagnostics including wiring, high-cardinality inspect, and dropped inspect identity advisories. Canvas strata repaint when `documentElement` (`class`, `data-theme`, `style`) or the local plot container (`class`, `style`) changes.

### Legend interaction and accessibility contract

- Pre-pipeline legend capability merging lives in `@ggts-sh/compose`; post-pipeline target geometry, filter state, focus state, and key/step lookup live in `@ggts-sh/core/interaction`.
- Hosts match merged legends via `legend.aesthetics ?? [legend.scale]`, exclude scaled-constant entries from filtering, reset filters atomically with `phase: "clear"` on filter-mode change or field remap, emit programmatic `onlegendfilter` events during catalog reconciliation, emit `fullLabel ?? label` on focus events, evaluate discrete-only advisories per enabled channel, suppress empty-key previews and commits, and preserve active controller emphasis on preview leave.
- Vertical colorsteps targets use swatch-only hit width `Math.max(24, stepWidth)`, and focusing any stepped legend enables implicit mark-to-legend hover preview.
- Legend targets and filter controls follow ADR-0006 document order after the capture surface without `z-index` declarations, using roving tabindex, Arrow/Home/End/Enter/Space keyboard navigation, touch commit with synthetic-click suppression, auto-fading clear controls with focus return, polite live announcements, `forced-colors` outlines, and `<fieldset>`/`<legend>` filter controls in normal document flow outside `.gg-plot-root`.

### Rendering contract

- Both hosts emit consistent mark appearance (including gradients, glows, two-decimal numeric formatting, and XML escaping) through shared core rendering rules without mutating `aria-hidden` strata labels.
- Live SVG hosts avoid raw `innerHTML` for Trusted Types compatibility, update `<title>` on live renames, and apply `opacity`, `data-gg-focused`, and minimal-move paint-order raising to focused marks.

## Considered Options

- **Keep host-local semantic projection with shared tests only**: Rejected because duplicating focus-merging, anchor gating, and mask-building logic caused #2208, React's hover-under-legend-mute bug, and React's missing keyless rect `muteSiblings` path.
- **Mute unselected marks on point and interval selection**: Rejected because persistent selection already renders ungated selection rings; muting on selection collided with transient legend focus and caused linked charts to dim entire datasets during normal selection.
- **Guard mutable emphasis arrays with `Object.isFrozen`**: Rejected because walking emphasis arrays hurts read performance in JavaScriptCore and hides caller bugs instead of enforcing immutable array replacement at the seam.

## Consequences

- Cross-host behavioral tests in `@ggts-sh/react` and `@ggts-sh/svelte` assert one contract rather than diverging host expectations.
- Prior React assertions that pinned interval selection muting or selection-driven opacity changes move to selection-ring assertions with unmuted marks.
- Any caller that previously mutated an emphasis array in place must replace the array reference instead.
- Remaining legend and rendering parity items listed above stay tracked under parent spec #2287.
