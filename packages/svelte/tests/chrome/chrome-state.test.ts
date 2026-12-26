/**
 * Plot chrome controller tests (S8 extraction).
 * Pure construction-time deriveds — no $state / handlers / effects.
 */
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";

import type { RenderModel } from "@ggts-sh/core";
import type { LegendChannelSet } from "@ggts-sh/core/interaction";
import { aes, gg, type PortableSpec } from "@ggts-sh/spec";

import type {
  InteractionDiagnostic,
  ResolvedInteractionConfig,
} from "../../src/lib/interaction/interaction.js";
import { INTERACTION_DIAGNOSTIC_CATALOG } from "../../src/lib/interaction/interaction.js";
import { createPlotChromeState } from "../../src/lib/chrome/chrome-state.svelte.js";
import { withEffectRoot, withFlushedEffectRoot } from "../helpers/effect-root.svelte.js";
import { modelFor } from "../helpers/model.js";

const continuousRows = [
  { id: "a", x: 1, y: 1 },
  { id: "b", x: 10, y: 20 },
];

type ZoomConfig = ResolvedInteractionConfig["zoom"];

function continuousSpec(
  data: readonly { id: string; x: number; y: number }[] = continuousRows,
): PortableSpec {
  return gg([...data], aes({ x: "x", y: "y" }))
    .geomPoint()
    .spec();
}

function bandXSpec(): PortableSpec {
  return gg(
    [
      { id: "a", x: "north", y: 1 },
      { id: "b", x: "south", y: 20 },
    ],
    aes({ x: "x", y: "y" }),
  )
    .geomPoint()
    .spec();
}

const xyZoom = (): ZoomConfig => Object.freeze({ mode: "xy" as const, trigger: "brush" as const });

type ChromeHarness = {
  state: ReturnType<typeof createPlotChromeState>;
  destroy: () => void;
};

function mountChrome(
  options: {
    model?: () => RenderModel | null;
    zoomConfig?: () => ZoomConfig;
    interactionDiagnostics?: () => readonly InteractionDiagnostic[];
    interactive?: () => boolean;
    effectiveSelectedKeys?: () => readonly PropertyKey[];
    effectiveEmphasisKeys?: () => readonly PropertyKey[];
    legendFocusEnabled?: () => boolean;
    legendFilterEnabled?: () => boolean;
    legendFocusChannels?: () => LegendChannelSet;
    legendFilterChannels?: () => LegendChannelSet;
    hasCanvas?: () => boolean;
    width?: () => number | "container" | undefined;
    resolvedWidth?: () => number;
    resolvedHeight?: () => number;
  } = {},
): ChromeHarness {
  const defaultModel = modelFor(continuousSpec());
  const { value: state, destroy } = withFlushedEffectRoot(() =>
    createPlotChromeState({
      model: options.model ?? (() => defaultModel),
      zoomConfig: options.zoomConfig ?? (() => null),
      interactionDiagnostics: options.interactionDiagnostics ?? (() => []),
      interactive: options.interactive ?? (() => true),
      effectiveSelectedKeys: options.effectiveSelectedKeys ?? (() => []),
      effectiveEmphasisKeys: options.effectiveEmphasisKeys ?? (() => []),
      legendFocusEnabled: options.legendFocusEnabled ?? (() => false),
      ...(options.legendFilterEnabled !== undefined && {
        legendFilterEnabled: options.legendFilterEnabled,
      }),
      ...(options.legendFocusChannels !== undefined && {
        legendFocusChannels: options.legendFocusChannels,
      }),
      ...(options.legendFilterChannels !== undefined && {
        legendFilterChannels: options.legendFilterChannels,
      }),
      hasCanvas: options.hasCanvas ?? (() => false),
      width: options.width ?? (() => 400),
      resolvedWidth: options.resolvedWidth ?? (() => 400),
      resolvedHeight: options.resolvedHeight ?? (() => 300),
    }),
  );
  return { state, destroy };
}

describe("createPlotChromeState value smoke", () => {
  it("exposes status, labels, theme styles, and band-zoom diagnostics", () => {
    const continuousModel = modelFor(continuousSpec());
    const facetDiag = {
      ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_INTERVAL_FACET_UNSUPPORTED,
    };
    const { state, destroy } = mountChrome({
      model: () => continuousModel,
      zoomConfig: xyZoom,
      interactionDiagnostics: () => [facetDiag],
      interactive: () => true,
    });

    expect(state.emptyPlot).toBe(false);
    expect(state.capabilityStatus).toBe(`Area interaction unavailable: ${facetDiag.message}`);
    expect(state.rootStyle).toContain("--gg-theme-");
    expect(state.markLabel(0)).toMatch(/x|y|data point/i);
    expect(state.datumLabel(null)).toBe("No active datum");
    expect(state.datumLabel({ x: 1, y: 2 })).toMatch(/x|y|Active datum/i);
    destroy();
  });

  it("reports band-scale zoom diagnostics and limited vs unavailable status", () => {
    const bandModel = modelFor(bandXSpec());
    const xy = mountChrome({
      model: () => bandModel,
      zoomConfig: xyZoom,
    });
    expect(xy.state.areaScaleDiagnostics.length).toBeGreaterThan(0);
    expect(xy.state.areaScaleDiagnostics[0]?.code).toBe("INTERACTION_INTERVAL_SCALE_UNSUPPORTED");
    expect(xy.state.capabilityStatus).toContain("Zoom limited:");
    xy.destroy();

    const xOnly = mountChrome({
      model: () => bandModel,
      zoomConfig: () => Object.freeze({ mode: "x" as const, trigger: "brush" as const }),
    });
    expect(xOnly.state.capabilityStatus).toContain("Zoom unavailable:");
    xOnly.destroy();
  });
});

describe("createPlotChromeState legend advisory wiring", () => {
  const rampAndDiscreteRows = [
    { id: "a", x: 1, y: 1, score: 1, group: "north" },
    { id: "b", x: 2, y: 2, score: 2, group: "south" },
  ];
  const rampAndDiscreteSpec = (): PortableSpec =>
    gg([...rampAndDiscreteRows], aes({ x: "x", y: "y", color: "score", fill: "group" }))
      .geomPoint()
      .spec();

  it("emits the continuous colorbar advisory for filter-only capability", () => {
    const model = modelFor(rampAndDiscreteSpec());
    const { state, destroy } = mountChrome({
      model: () => model,
      legendFilterEnabled: () => true,
      legendFilterChannels: () => new Set(["color"]),
    });
    expect(state.legendDiagnostics).toHaveLength(1);
    expect(state.legendDiagnostics[0]?.code).toBe("INTERACTION_LEGEND_DISCRETE_ONLY");
    expect(state.legendDiagnostics[0]?.actual).toEqual(["ramp"]);
    model.dispose();
    destroy();
  });

  it("evaluates focus and filter channels independently so a discrete channel does not suppress a ramp advisory", () => {
    const model = modelFor(rampAndDiscreteSpec());
    const focusOnly = mountChrome({
      model: () => model,
      legendFocusEnabled: () => true,
      legendFocusChannels: () => new Set(["color"]),
    });
    expect(focusOnly.state.legendDiagnostics).toHaveLength(1);
    expect(focusOnly.state.legendDiagnostics[0]?.actual).toEqual(["ramp"]);
    focusOnly.destroy();

    const both = mountChrome({
      model: () => model,
      legendFocusEnabled: () => true,
      legendFocusChannels: () => new Set(["color"]),
      legendFilterEnabled: () => true,
      legendFilterChannels: () => new Set(["fill"]),
    });
    expect(both.state.legendDiagnostics).toHaveLength(1);
    expect(both.state.legendDiagnostics[0]?.code).toBe("INTERACTION_LEGEND_DISCRETE_ONLY");
    expect(both.state.legendDiagnostics[0]?.actual).toEqual(["ramp"]);
    both.destroy();
    model.dispose();
  });
});

describe("createPlotChromeState construction shape", () => {
  it("exposes accessor values for a known config without deferred deps", () => {
    const model = modelFor(continuousSpec());
    const { value: state, destroy } = withEffectRoot(() =>
      createPlotChromeState({
        model: () => model,
        zoomConfig: () => null,
        interactionDiagnostics: () => [],
        interactive: () => true,
        effectiveSelectedKeys: () => [],
        effectiveEmphasisKeys: () => [],
        legendFocusEnabled: () => false,
        hasCanvas: () => false,
        width: () => 360,
        resolvedWidth: () => 360,
        resolvedHeight: () => 260,
      }),
    );

    expect(state.emptyPlot).toBe(false);
    expect(state.capabilityStatus).toBeNull();
    flushSync();
    expect(state.rootStyle).toContain("--gg-theme-");
    destroy();
  });
});
