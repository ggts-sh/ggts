/**
 * Plot-engine pure derivations — accessors only, no $state, no effects,
 * no controller construction.
 *
 * Two factories, called synchronously while `createPlotEngine` runs during
 * component init so every `$derived` lands in the component graph at the
 * engine's original construction position:
 *
 * - `createPlotEngineDeriveds` — early host derivations (assembled spec,
 *   faceted intent, row-identity datum key, interaction scope, interaction
 *   config, capability enablement). All inputs exist before the interaction
 *   assembly; nothing here reads the runtime.
 * - `createPlotEngineHostDeriveds` — late host derivations that need the
 *   runtime + assembled controllers (legend entry lists, hover glyph
 *   extents, crosshair gap obstacles). Registered at the engine's original
 *   position, after the interaction assembly and chrome state.
 *
 * All inputs are lazy getters over live engine references — never snapshots.
 */
import { sameValue, snapshotValue, splitPlotLook } from "@ggts-sh/compose";
import type { GrammarLayerKind, Layer, SplitPlot } from "@ggts-sh/compose";
import type { LayerInput, PortableSpec } from "@ggts-sh/spec";

import {
  assemblePortableSpec,
  isFacetedPlotIntent,
  resolveInteractionScope,
  toLayerInput,
} from "./assembly/assemble.js";
import type { LayerRegistry } from "./geoms/registry.svelte.js";
import {
  normalizeInteractionConfig,
  type InspectInput,
  type PlotInteractionScope,
  type ResolvedInteractionConfig,
} from "./interaction/interaction.js";
import {
  ssrSafeDerived,
  type CapabilityResolution,
} from "./interaction/capability-resolution.svelte.js";
import type { InspectionState } from "./inspection/inspection-state.svelte.js";
import type { LegendFilterState, FilterableLegendEntry } from "./legend/filter-state.svelte.js";
import type { InteractiveLegendEntry, LegendEntryIdentity } from "./legend/focus.js";
import type { LegendFocusState } from "./legend/focus-state.svelte.js";
import type { ResolvedLegendFilterCapability } from "./legend/resolve-legend-filter.js";
import type { ResolvedLegendFocusCapability } from "./legend/resolve-legend-focus.js";
import { filterFilterableLegendEntries } from "./legend/resolve-legend-filter.js";
import { filterInteractiveLegendEntries } from "./legend/resolve-legend-focus.js";
import { isHostPlotLayer } from "./layers/types.js";
import { readLegacyPlotKey, type EnginePlotProps } from "./plot-props.js";
import type { PlotRuntime } from "./runtime/runtime.svelte.js";
import type { DatumKey } from "./runtime/resolve-datum-key.js";
import {
  identityFromSelectInput,
  pickExplicitDatumKey,
  resolveDatumKey,
} from "./runtime/resolve-datum-key.js";
import {
  crosshairGlyphObstacles,
  glyphExtentsFromBatch,
  type CrosshairGapBox,
} from "./scene/geometry.js";

/** Structural host slice — the registry + live props proxy. */
export type PlotEngineDerivedsHost = {
  registry: LayerRegistry;
  props: EnginePlotProps;
};

/** Early host derivations, returned as live accessors (never snapshots). */
export type PlotEngineDeriveds = {
  assembled: () => PortableSpec | null;
  /** The assembled plot without its look, and the look. An equal plot stays the same object. */
  split: () => SplitPlot | null;
  resolvedDatumKey: () => DatumKey;
  resolvedInteractionScope: () => PlotInteractionScope;
  interactionConfig: () => ResolvedInteractionConfig;
  interactive: () => boolean;
  surfaceInteractive: () => boolean;
  inspectEnabled: () => boolean;
  legendFocusEnabled: () => boolean;
  coordFlipped: () => boolean;
};

type GrammarLayer = Extract<Layer, { readonly kind: GrammarLayerKind }>;

/** Host-only kinds (legendFocus) never fold into PortableSpec. */
const isGrammarLayer = (layer: Layer): layer is GrammarLayer =>
  layer.kind !== "mark" && !isHostPlotLayer(layer);

export function createPlotEngineDeriveds(
  host: PlotEngineDerivedsHost,
  capabilityResolution: CapabilityResolution,
): PlotEngineDeriveds {
  const inspectResolved = capabilityResolution.inspect;
  const legendFocusResolved = capabilityResolution.legendFocus;

  // Everything except rows. Descriptors and values are live getters, so geom prop
  // changes flow into `assembled` without re-registration.
  const readGrammar = () => ({
    aes: host.props.aes,
    a11y: host.props.a11y,
    marks: host.registry.markLayers.map((layer) => {
      const { data: _rows, ...mark } = toLayerInput(layer);
      return mark;
    }),
    plotLayers: host.registry.layers
      .filter(isGrammarLayer)
      .map(({ kind, value }) => ({ kind, value }) as GrammarLayer),
  });
  // A parent often makes equal props again, for example `y={view.y}` after a change of
  // `view.hovered`. The same object then stops the update before the pipeline.
  let kept: ReturnType<typeof readGrammar> | undefined;
  const grammar = ssrSafeDerived(() => {
    const next = readGrammar();
    // A copy, because the parent can change its own objects in place.
    if (!sameValue(kept, next)) kept = snapshotValue(next) as typeof next;
    return kept!;
  });

  let drawn: PortableSpec | null = null;
  let drawnFrom: readonly unknown[] = [];

  // Explicit `spec` short-circuits before registry/children so ignored props
  // do not become reactive dependencies of the assembled plot.
  function assembleCurrentSpec(): PortableSpec | null {
    const spec = host.props.spec;
    if (spec !== undefined) return assemblePortableSpec({ spec, layers: [] });
    const settings = grammar();
    const { aes, a11y, marks, plotLayers } = settings;
    // Read rows here: the same array again (`data = data` after a `push`) can hold new rows.
    const data = host.props.data;
    const layers = host.props.layers;
    const { markLayers } = host.registry;
    if (typeof window === "undefined") {
      // One server render reads the plot several times, and there nothing changes rows in place.
      const from = [settings, data, layers, ...markLayers.map((layer) => layer.data)];
      if (from.length === drawnFrom.length && from.every((input, i) => input === drawnFrom[i]))
        return drawn;
      drawnFrom = from;
    }
    const next = assemblePortableSpec({
      ...(data !== undefined && { data }),
      ...(aes !== undefined && { aes }),
      // Mark layers only: a `layers={[…]}` prop suppresses registry marks, not
      // non-mark plot layers (theme/scale/coord/facet/labs/guides/legend).
      layers:
        // A copy of the settings, so that a change in place differs from the drawn plot.
        (snapshotValue(layers) as typeof layers) ??
        markLayers.map(
          ({ geom, data: rows }, i) =>
            ({ ...marks[i], ...toLayerInput({ geom, data: rows }) }) as LayerInput,
        ),
      plotLayers,
      ...(a11y !== undefined && { a11y }),
      drawn,
    });
    if (!sameValue(drawn, next)) drawn = next;
    return drawn;
  }

  // SSR one-pass recompute rationale lives on ssrSafeDerived (#982).
  const assembled: () => PortableSpec | null = ssrSafeDerived(assembleCurrentSpec);

  // Rows of the `spec` prop are not copies, so a change of them in place needs a new run.
  const copiesRows = ssrSafeDerived(() => host.props.spec === undefined);
  let keptPlot: PortableSpec | null = null;
  const split = ssrSafeDerived((): SplitPlot | null => {
    const spec = assembled();
    if (spec === null) return null;
    const next = splitPlotLook(spec, copiesRows() ? keptPlot : null);
    keptPlot = next.plot;
    return next;
  });

  // Facet intent: registry facet plot layer (<FacetWrap/> / <FacetGrid/> / <Facet/>),
  // OR assembled.facet (portable-spec embeds). Grammar props removed in 0.13.0 (#704).
  const facetedPlot = $derived(
    isFacetedPlotIntent({
      plotLayers: host.registry.layers,
      assembled: assembled(),
    }),
  );

  /**
   * Durable row identity: Inspect / Select / controller `identity` first,
   * then deprecated GGPlot `key`, else auto `id` column, else row index.
   * Always defined — ordinary charts need no custom identity.
   */
  function resolvedDatumKeyNow(): DatumKey {
    const data = host.props.data;
    const embedded = assembled()?.data;
    // The capability seam resolves this — do not re-read it off `input`, which
    // cannot tell a dropped prop identity from one that was never set.
    const inspectIdentity = inspectResolved().identity;
    const selectIdentity = identityFromSelectInput(host.props.select);
    const controllerIdentity = host.props.interaction?.identity;
    const legacyKey = readLegacyPlotKey(host.props);
    // exactOptionalPropertyTypes: omit keys rather than pass `undefined`.
    const explicit = pickExplicitDatumKey({
      ...(inspectIdentity !== undefined && { inspect: inspectIdentity }),
      ...(selectIdentity !== undefined && { select: selectIdentity }),
      ...(controllerIdentity !== undefined && { controller: controllerIdentity }),
      ...(legacyKey !== undefined && { legacy: legacyKey }),
    });
    return resolveDatumKey({
      ...(explicit !== undefined && { explicit }),
      data: data ?? embedded,
    });
  }
  const resolvedDatumKey: () => DatumKey = ssrSafeDerived(resolvedDatumKeyNow);

  const resolvedInteractionScope: PlotInteractionScope = $derived(
    (() => {
      const interaction = host.props.interaction;
      const interactionScope = host.props.interactionScope;
      const datumKey = resolvedDatumKey();
      return resolveInteractionScope({
        interaction,
        ...(interactionScope !== undefined && { interactionScope }),
        // Single-field default — do not call caps() (would subscribe all five).
        zoom: host.props.zoom ?? false,
        faceted: facetedPlot,
        datumKey,
        assembled: assembled(),
      });
    })(),
  );

  // Colorsteps focus enables exact mark-hover preview without a visible
  // tooltip or crosshair. Explicit <Inspect>/inspect options always win.
  const IMPLICIT_COLORSTEPS_INSPECT: InspectInput = Object.freeze({
    mode: "exact",
    tooltip: false,
    crosshair: "none",
  });

  // interactionConfig: inspect from prop + <Inspect> children; legendFocus from
  // GuideLegend (host registry). SSR hatch matches assembled / inspectResolved.
  function interactionConfigCurrent(): ResolvedInteractionConfig {
    const tool = host.props.tool;
    const inspectInput = inspectResolved().input;
    const legendFocus = legendFocusResolved();
    const focusPreviewEnabled =
      legendFocus.configInput !== false &&
      (legendFocus.configInput === true || legendFocus.configInput.preview !== false);
    const usesImplicitInspect =
      inspectInput === false &&
      host.props.inspect !== false &&
      legendFocus.markPreview === true &&
      focusPreviewEnabled;
    // Four fields only — legendFilter is not part of normalizeInteractionConfig.
    // Reading it via caps() re-delivered config diagnostics on every filter toggle.
    return normalizeInteractionConfig(
      {
        inspect: usesImplicitInspect ? IMPLICIT_COLORSTEPS_INSPECT : inspectInput,
        select: host.props.select ?? false,
        zoom: host.props.zoom ?? false,
        legendFocus: legendFocus.configInput,
        ...(tool !== undefined && { tool }),
      },
      {
        faceted: facetedPlot,
        // Defaults always resolve a datum key (id column or row index).
        hasKey: true,
      },
    );
  }
  const interactionConfig: () => ResolvedInteractionConfig =
    ssrSafeDerived(interactionConfigCurrent);

  // ------------------------------------------------- interaction deriveds
  // Shared enablement predicates (avoid re-typing the same config gates).
  const interactive = $derived(interactionConfig().interactive);
  const surfaceInteractive = $derived(interactionConfig().availableTools.length > 0);
  const inspectEnabled = $derived(interactionConfig().inspect !== null);
  const legendFocusEnabled = $derived(interactionConfig().legendFocus !== null);
  const coordFlipped = $derived(assembled()?.coord?.type === "flip");

  return {
    assembled,
    split,
    resolvedDatumKey,
    resolvedInteractionScope: () => resolvedInteractionScope,
    interactionConfig,
    interactive: () => interactive,
    surfaceInteractive: () => surfaceInteractive,
    inspectEnabled: () => inspectEnabled,
    legendFocusEnabled: () => legendFocusEnabled,
    coordFlipped: () => coordFlipped,
  };
}

/** Lazy inputs for the late host derivations (runtime + controllers exist). */
export type PlotEngineHostDerivedsInput = {
  runtime: PlotRuntime;
  inspection: InspectionState;
  legendFocusState: LegendFocusState;
  legendFilterState: LegendFilterState;
  legendFocusEnabled: () => boolean;
  legendFocusChannels: () => ResolvedLegendFocusCapability["channels"];
  legendFilterChannels: () => ResolvedLegendFilterCapability["channels"];
};

/** Late host derivations, returned as live accessors (never snapshots). */
export type PlotEngineHostDeriveds = {
  interactiveLegendEntries: () => InteractiveLegendEntry[];
  effectiveLegendPressed: () => LegendEntryIdentity | null;
  /** Legend pointer/keyboard preview, else the inspected mark's legend target. */
  legendPreviewIdentity: () => LegendEntryIdentity | null;
  legendClearActive: () => boolean;
  filterableLegendEntries: () => FilterableLegendEntry[];
  hoverGlyphExtents: () => {
    readonly width: number;
    readonly height: number;
    readonly textAnchor: "start" | "middle" | "end";
  } | null;
  crosshairGapObstacles: () => readonly CrosshairGapBox[];
};

export function createPlotEngineHostDeriveds(
  input: PlotEngineHostDerivedsInput,
): PlotEngineHostDeriveds {
  // Host-side deriveds kept outside the engine factory (construction-time free of
  // the model read). Channel filter: only aesthetics with GuideLegend focus
  // (merged legends match via aesthetics[], not primary scale alone).
  const interactiveLegendEntries = $derived(
    filterInteractiveLegendEntries(
      input.legendFocusState.computeInteractiveEntries(input.runtime.model),
      input.legendFocusChannels(),
    ),
  );

  const effectiveLegendPressed: LegendEntryIdentity | null = $derived(
    input.legendFocusState.computeLegendPressed(input.runtime.model),
  );

  const markPreviewIdentity: LegendEntryIdentity | null = $derived(
    input.legendFocusState.computeMarkPreviewIdentity(
      input.inspection.inspection,
      input.runtime.model,
    ),
  );
  // Legend pointer/keyboard preview overrides mark hover. Read-only: never
  // mutates emphasis or emits focus events.
  const legendPreviewIdentity: LegendEntryIdentity | null = $derived(
    input.legendFocusState.previewIdentity ?? markPreviewIdentity,
  );

  // Signal that the legend clear control is visible (right of the scene).
  // No longer couples to a bottom-row layout margin.
  const legendClearActive = $derived(input.legendFocusEnabled() && effectiveLegendPressed !== null);

  // Host-side derived for catalog reconcile (closes over runtime.model).
  // Channel filter: only aesthetics with GuideLegend filter (merged legends
  // match via aesthetics[], not primary scale alone).
  const filterableLegendEntries = $derived(
    filterFilterableLegendEntries(
      input.legendFilterState.computeEntries(input.runtime.model),
      input.legendFilterChannels(),
    ),
  );

  function hoverGlyphExtents(): {
    readonly width: number;
    readonly height: number;
    readonly textAnchor: "start" | "middle" | "end";
  } | null {
    const seed = input.inspection.inspectionSeed;
    const model = input.runtime.model;
    if (seed === null || model === null || seed.kind !== "glyphs") return null;
    const batch = model.scene.batches[seed.batchIndex];
    if (batch === undefined || batch.kind !== "glyphs") return null;
    return glyphExtentsFromBatch(batch, seed.primitiveIndex);
  }

  // Scene walk (not candidate store): uninspectable label layers still paint
  // and still need guide gaps (#1065 / #1207). Depends on (scene, panelId)
  // only — not the focus anchor — so this is a real $derived, not a per-read
  // getter like hoverGlyphExtents.
  const EMPTY_CROSSHAIR_GAP_OBSTACLES: readonly CrosshairGapBox[] = Object.freeze([]);
  const crosshairGapObstacles = $derived.by((): readonly CrosshairGapBox[] => {
    const model = input.runtime.model;
    const panel = input.inspection.inspectionPanel;
    if (model === null || panel === null) return EMPTY_CROSSHAIR_GAP_OBSTACLES;
    return crosshairGlyphObstacles(model.scene.batches, model.scene.panels, panel.id);
  });

  return {
    interactiveLegendEntries: () => interactiveLegendEntries,
    effectiveLegendPressed: () => effectiveLegendPressed,
    legendPreviewIdentity: () => legendPreviewIdentity,
    legendClearActive: () => legendClearActive,
    filterableLegendEntries: () => filterableLegendEntries,
    hoverGlyphExtents,
    crosshairGapObstacles: () => crosshairGapObstacles,
  };
}
