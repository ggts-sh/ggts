# 0025 — Cross-host runtime, legend, and rendering contract

Date: 2026-12-26. Status: accepted (implemented across #2299, #2300, #2301, #2302, #2303, and #2304). Related: #2287, #2299, #2300, #2301, #2302, #2303, #2304, #2208, ADR-0006, ADR-0011, ADR-0019.

## Context

`@ggts-sh/react` and `@ggts-sh/svelte` wrap the same `@ggts-sh/spec`, `@ggts-sh/compose`, and `@ggts-sh/core` packages. Before #2299 and #2300, each host reimplemented sizing, datum-key tracking, semantic presentation projection, legend interaction state, and parts of SVG rendering. Identical charts diverged across hosts: React muted unselected marks on selection while dropping interval selection rings (#2208), left non-rect marks muted when hovered during active legend emphasis, and dropped keyless rect sibling muting. Svelte guarded semantic projection behind `Object.isFrozen` checks for mutable emphasis arrays, used `z-index` rules on legend and status chrome that conflict with ADR-0006, and diverged on gradients, glows, and numeric formatting.

## Decision

`@ggts-sh/react` and `@ggts-sh/svelte` implement one canonical contract backed by shared framework-free modules. Where a host differs from a rule below, the host is wrong and must be aligned with the shared seam.

### Runtime session and semantic projection

- **Ownership**: `@ggts-sh/compose` owns `resolvePlotSize`, `isContainerWidthProp`, unified `resolveDatumKey` (including inspect identity extraction and dropped-identity reporting), `plotLabel`, and `hasPlotLegendIntent`. `@ggts-sh/core/interaction` owns `advanceSemanticKeys` and `projectSemanticPresentation` (along with its focused sub-helpers used by host memoization). Both `semantic-keys-resolve.ts` and `semantic-projection.ts` stay free of pipeline imports; pre-existing transitive pipeline and barrel imports inside `legend-entry-key-index.ts` and `interval-consumption.ts` remain tracked under #2287. `@ggts-sh/core/dom` owns `observeContainerWidth`, `createPaintLedger`, `isPlotReady`, and `observeThemeChanges`.
- **Fallback dimensions and resize**: Embedded spec `width` and `height` serve as fallback dimensions when container width or explicit height is omitted. Container width observation rounds measurements, debounces through `requestAnimationFrame`, and retains the last positive width when the container collapses to zero.
- **Selection and interval rings without muting**: Point selections (`selectedKeys`) and interval selections (`intervalKeys`) draw selection rings without density gating and without muting unselected marks. Persistent selection stays visually distinct from transient hover and legend emphasis in both hosts (resolving #2208).
- **Legend emphasis and hover**: Legend/controller emphasis density-gates ring chrome at `EMPHASIS_RING_DENSITY_LIMIT` (48) and drives mute-only masks across unselected marks. Hovering any mark kind lifts that mark out of active legend mute via `mergePresentationFocusKeys`.
- **Tooltip-only hover and keyless rect mute**: Hovering without active legend emphasis does not mute siblings by default. When `inspect.muteSiblings` is enabled, hovering a rect mark mutes sibling rects for both keyed and keyless marks: keyless rect primitives pass into `buildPrimitiveInteractionMasks` when `presentationFocusKeys` is empty, and into `buildInteractionMasks` / `buildInteractionMasksWithLookup` when legend emphasis is active.
- **Immutable emphasis contract**: Emphasis key arrays passed into semantic projection are immutable by contract. Hosts replace array references rather than mutating arrays in place, and the projection seam contains no `Object.isFrozen` mutation guards.
- **Scale reset**: Calling `resetScales()` resets retained scales and clears zoom silently without emitting `onzoom`, `oninteraction`, or screen-reader announcements.
- **Key resolution and epochs**: `priorKeys` resets on `(rows, datumKey)` changes so changing key strategy on unchanged data never emits false `INTERACTION_UNSTABLE_KEY` diagnostics. `RenderModel.dispose()` keeps ADR-0011 in-place clearing; `advanceSemanticKeys` snapshots `scene.batches` privately. Filter-only legends without interactive focus, selection, inspection, or a shared controller skip row semantic-key resolution.
- **Accessible names, readiness, diagnostics, and theme repaint**: When `ariaLabel` is omitted, both hosts fall back to `labs.title` before `sceneLabel`. Readiness (`data-gg-ready`) waits for `createPaintLedger` across all canvas strata. Both hosts deduplicate once-only interaction diagnostics including wiring, high-cardinality inspect, and dropped inspect identity advisories. Canvas strata repaint when `documentElement` (`class`, `data-theme`, `style`) or the local plot container (`class`, `style`) changes.

### Legend interaction and accessibility contract (target under #2287)

- Pre-pipeline legend capability merging lives in `@ggts-sh/compose`, narrowing `filter.mode` from `string` to `"include" | "exclude"`, merging plot-wide options with the last explicit option winning, and throwing `TypeError` on invalid runtime `mode` values. Post-pipeline target geometry, filter state, focus state, and key/step lookup live in `@ggts-sh/core/interaction`.
- Hosts match merged legends via `legend.aesthetics ?? [legend.scale]`, exclude scaled-constant entries from filtering, reset filters atomically with `phase: "clear"` on filter-mode change or field remap, emit programmatic `onlegendfilter` events during catalog reconciliation, emit `fullLabel ?? label` on focus events, evaluate discrete-only advisories per enabled channel, suppress empty-key previews and commits, preserve active controller emphasis on preview leave, and share `-0`/`0` value-token normalization between indexing and filtering.
- Vertical colorsteps targets use swatch-only hit width `Math.max(24, stepWidth)`, and focusing any stepped legend enables implicit mark-to-legend hover preview.
- Legend targets, legend filters, and status chrome follow ADR-0006 document order after the capture surface with zero `z-index` declarations, using roving tabindex, Arrow/Home/End/Enter/Space keyboard navigation, touch commit with synthetic-click suppression, auto-fading clear controls with focus return, polite live announcements, `focus-visible` and `forced-colors` outlines, and `<fieldset>`/`<legend>` filter controls in normal document flow outside `.gg-plot-root`.
- Legend internals rely on `readonly` TypeScript contracts rather than runtime `Object.freeze` or `frozenLists` WeakSet tracking.

### Rendering contract (implemented in #2303 and #2304)

- Both hosts emit consistent mark appearance (within-mark linear/radial gradients via `paintDefsSvg`, glow filters via `batchGlowFilter`, `px()` two-decimal numeric formatting, rounded `alpha * interactionMuted` opacity via `formatFocusOpacity`, and `escapeXML` escaping) through shared core rules without mutating `aria-hidden` strata labels.
- Live SVG hosts avoid raw `innerHTML` for Trusted Types compatibility (including Svelte paint-def updates via `createElements`), update `<title>` on live renames, and apply `opacity`, `data-gg-focused`, and minimal-move paint-order raising via shared `reorderFocusItems` in `@ggts-sh/core/dom`.
- **Bundle-cap fallback (#2304)**: Unifying Svelte directly onto `@ggts-sh/core/svg-live`'s `patchBatchGroup` raised the default `ggplot-scatter` bundle above the `1_135_000` raw-byte ceiling (baseline `1_133_091` B; `patchBatchGroup` + `focus-order` reached `1_149_038` B before deleting `mark-elements.ts`, ~`1_143_000` B net). Per the pre-agreed fallback in #2304, Svelte keeps its separate mark writer wired to the shared pure mark-attribute rules in `@ggts-sh/core` and `reorderFocusItems` in `@ggts-sh/core/dom`.

## Considered Options

- **Keep host-local semantic projection with shared tests only**: Rejected because duplicating focus-merging, anchor gating, and mask-building logic caused #2208, React's hover-under-legend-mute bug, and React's missing keyless rect `muteSiblings` path.
- **Mute unselected marks on point and interval selection**: Rejected because persistent selection already renders ungated selection rings; muting on selection collided with transient legend focus and caused linked charts to dim entire datasets during normal selection.
- **Guard mutable emphasis arrays with `Object.isFrozen`**: Rejected because walking emphasis arrays hurts read performance in JavaScriptCore and hides caller bugs instead of enforcing immutable array replacement at the seam.

## Consequences

- Cross-host behavioral tests in `@ggts-sh/react` and `@ggts-sh/svelte` assert one contract rather than diverging host expectations.
- Prior React assertions that pinned interval selection muting or selection-driven opacity changes move to selection-ring assertions with unmuted marks.
- Any caller that previously mutated an emphasis array in place must replace the array reference instead.
- All #2287 cross-host runtime, legend, and SVG rendering parity milestones are complete.

## Verification

- Core unit suite: `packages/core/tests/semantic-projection.test.ts` and `packages/core/tests/interaction-mask.test.ts`.
- React browser parity and updated selection/interval suites: `packages/react/tests/runtime-parity.test.tsx`, `packages/react/tests/interaction.test.tsx`, `packages/react/tests/overlay-legend-pointer-move.test.tsx`, `packages/react/tests/gallery-examples.test.tsx`, `packages/react/tests/resize-active-state.test.tsx`, `packages/react/tests/row-key-work.test.tsx`, `packages/react/tests/inline-inspect.test.tsx`, and `packages/react/tests/svg-parity.test.tsx`.
- Svelte browser parity and projection suites: `packages/svelte/tests/runtime/runtime-parity.test.ts`, `packages/svelte/tests/runtime/semantic-candidate-projection*.test.ts`, `packages/svelte/tests/scene/svg-parity.test.ts`, and `packages/svelte/tests/scene/paint-trusted-types.test.ts`.
- Core pure rules and shared DOM focus-reorder suites: `packages/core/tests/mark-svg-rules.test.ts` and `packages/core/tests/dom/focus-order.test.ts`.
