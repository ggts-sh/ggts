/**
 * Plot chrome controller extracted from GGPlot for S8.
 *
 * Owns construction-time chrome deriveds (capability status, empty plot,
 * theme/root style, area/legend diagnostics) plus `markLabel` as a
 * derived-FUNCTION accessor and `datumLabel` as a plain method.
 *
 * Pure deriveds only — no $state, no handlers, no effects.
 */
import type { CellValue, RenderModel } from "@ggts-sh/core";
import {
  legendFocusDiscreteOnlyDiagnostics,
  type LegendChannelSet,
} from "@ggts-sh/core/interaction";

import {
  INTERACTION_DIAGNOSTIC_CATALOG,
  type InteractionDiagnostic,
  type ResolvedInteractionConfig,
} from "../interaction/interaction.js";
import {
  bandChannelsForZoom,
  capabilityStatusText,
  isEmptyPlotScene,
  zoomScaleDiagnosticsFromChannels,
  zoomSupportsChannel,
} from "../interaction/capability.js";
import {
  datumLabel as datumLabelFor,
  labelFromFields,
  markLabel as markLabelFor,
  uniqueMappedFields,
} from "../assembly/labels.js";
import { isContainerWidthProp } from "@ggts-sh/compose/internal";
import { plotRootInlineStyle } from "../assembly/root-style.js";
import { themeTokensToCss } from "./theme-css.js";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type PlotChromeStateDeps = {
  model: () => RenderModel | null;
  /** Narrow getter over `interactionConfig.zoom`. */
  zoomConfig: () => ResolvedInteractionConfig["zoom"];
  /** Interaction config diagnostics (facet-unsupported, etc.). */
  interactionDiagnostics: () => readonly InteractionDiagnostic[];
  interactive: () => boolean;
  /** Host alias over the selection controller. */
  effectiveSelectedKeys: () => readonly PropertyKey[];
  effectiveEmphasisKeys: () => readonly PropertyKey[];
  legendFocusEnabled: () => boolean;
  legendFilterEnabled?: () => boolean;
  legendFocusChannels?: () => LegendChannelSet;
  legendFilterChannels?: () => LegendChannelSet;
  hasCanvas: () => boolean;
  /** Width prop (number | "container" | undefined). */
  width: () => number | "container" | undefined;
  resolvedWidth: () => number;
  resolvedHeight: () => number;
};

export type PlotChromeState = {
  readonly emptyPlot: boolean;
  readonly areaScaleDiagnostics: readonly InteractionDiagnostic[];
  readonly legendDiagnostics: readonly InteractionDiagnostic[];
  readonly capabilityStatus: string | null;
  readonly themeStyle: string;
  readonly rootStyle: string | undefined;
  /**
   * Derived function accessor — callback identity changes only when `model`
   * changes (codex P2-8 / r2 P2-4).
   */
  readonly markLabel: (row: number) => string;
  /** Method reading the current model at call time. */
  datumLabel(values: Record<string, CellValue> | null): string;
};

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

/**
 * Create the plot chrome controller. All deriveds are construction-time —
 * every dep is earlier-declared at the host factory position. No $state,
 * handlers, or effects.
 */
export function createPlotChromeState(deps: PlotChromeStateDeps): PlotChromeState {
  const zoomHasSupportedChannel = $derived.by(() => {
    const zoom = deps.zoomConfig();
    const model = deps.model();
    if (zoom === null || model === null) return true;
    return zoomSupportsChannel(zoom.mode, model.scales);
  });

  const emptyPlot = $derived.by(() => {
    const model = deps.model();
    return model !== null && isEmptyPlotScene(model.scene.batches);
  });

  const areaScaleDiagnostics = $derived.by(() => {
    const model = deps.model();
    const zoom = deps.zoomConfig();
    if (model === null || zoom === null) return [] as InteractionDiagnostic[];
    return zoomScaleDiagnosticsFromChannels(
      bandChannelsForZoom(zoom.mode, model.scales),
      INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_INTERVAL_SCALE_UNSUPPORTED,
    );
  });

  const legendDiagnostics = $derived.by(() => {
    const model = deps.model();
    if (model === null) return [] as InteractionDiagnostic[];
    const focusEnabled = deps.legendFocusEnabled();
    const filterEnabled = deps.legendFilterEnabled?.() ?? false;
    if (!focusEnabled && !filterEnabled) return [] as InteractionDiagnostic[];
    const raw = [
      ...(focusEnabled
        ? legendFocusDiscreteOnlyDiagnostics(
            true,
            model.scene.legends,
            deps.legendFocusChannels?.() ?? "all",
          )
        : []),
      ...(filterEnabled
        ? legendFocusDiscreteOnlyDiagnostics(
            true,
            model.scene.legends,
            deps.legendFilterChannels?.() ?? "all",
          )
        : []),
    ];
    const seen = new Set<string>();
    return raw.filter((diagnostic) => {
      const actual = "actual" in diagnostic ? diagnostic.actual : null;
      const key = `${diagnostic.code}:${JSON.stringify(actual ?? null)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });

  const capabilityStatus = $derived.by(() => {
    const unavailable = deps
      .interactionDiagnostics()
      .find((diagnostic) => diagnostic.code === "INTERACTION_INTERVAL_FACET_UNSUPPORTED");
    const model = deps.model();
    return capabilityStatusText({
      ...(unavailable !== undefined && {
        facetUnavailableMessage: unavailable.message,
      }),
      areaDiagnostics: areaScaleDiagnostics,
      zoomSupported: zoomHasSupportedChannel,
      interactive: deps.interactive(),
      emptyPlot,
      candidateCount: model === null ? null : model.candidates.size,
    });
  });

  const themeStyle = $derived.by(() => {
    const model = deps.model();
    return model === null ? "" : themeTokensToCss(model.scene.theme);
  });

  const rootStyle = $derived(
    plotRootInlineStyle({
      needsSizedBox:
        deps.hasCanvas() ||
        deps.interactive() ||
        deps.effectiveEmphasisKeys().length > 0 ||
        deps.effectiveSelectedKeys().length > 0,
      containerWidth: isContainerWidthProp(deps.width()),
      sceneWidth: deps.model()?.scene.width ?? deps.resolvedWidth(),
      sceneHeight: deps.model()?.scene.height ?? deps.resolvedHeight(),
      themeStyle,
    }),
  );

  // Stable SceneView callback identity when model is unchanged. Unique field
  // list is built once per model so per-mark labels do not re-flatten
  // layerFields (#1329).
  const markLabel = $derived.by(() => {
    const model = deps.model();
    if (model === null) return (row: number) => markLabelFor(null, row);
    const fields = uniqueMappedFields(model);
    return (row: number) => {
      const values = model.row(row);
      if (values === null) return `data point ${row + 1}`;
      return labelFromFields(fields, values, `data point ${row + 1}`);
    };
  });

  function datumLabel(values: Record<string, CellValue> | null): string {
    return datumLabelFor(deps.model(), values);
  }

  return {
    get emptyPlot() {
      return emptyPlot;
    },
    get areaScaleDiagnostics() {
      return areaScaleDiagnostics;
    },
    get legendDiagnostics() {
      return legendDiagnostics;
    },
    get capabilityStatus() {
      return capabilityStatus;
    },
    get themeStyle() {
      return themeStyle;
    },
    get rootStyle() {
      return rootStyle;
    },
    get markLabel() {
      return markLabel;
    },
    datumLabel,
  };
}
