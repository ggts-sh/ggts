import {
  buildInteractiveLegendEntries,
  legendFocusDiscreteOnlyDiagnostics,
} from "@ggts-sh/core/interaction";
import type { RenderModel } from "@ggts-sh/core";
import type {
  InteractiveLegendEntry,
  InteractionDiagnostic,
  LegendChannelSet,
  LegendFocusInput,
} from "@ggts-sh/core/interaction";
import type { GGPlotProps } from "./plot-props.js";
import type { LayerRegistry } from "./registry.js";

type LegendFilterCapability = { mode: "include" | "exclude"; multiple: boolean };
type LegendFocusCapability = { channels: Set<string>; preview: boolean };
export type LegendCapability = {
  focus: LegendFocusCapability;
  filter: Map<string, LegendFilterCapability>;
};
export const EMPTY_CAPABILITY: LegendCapability = {
  focus: { channels: new Set(), preview: true },
  filter: new Map(),
};

function readLegendFocusCapability(registry: LayerRegistry): LegendFocusCapability {
  const channels = new Set<string>();
  let preview = true;
  for (const layer of registry.layers) {
    if (layer.kind !== "legendFocus" || layer.value === null) continue;
    channels.add(layer.value.channel);
    if (layer.value.input !== true && layer.value.input.preview === false) preview = false;
  }
  return { channels, preview };
}

export function readLegendCapabilities(registry: LayerRegistry): LegendCapability {
  const focus = readLegendFocusCapability(registry);
  const filter = new Map<string, LegendFilterCapability>();
  for (const layer of registry.layers) {
    if (layer.kind !== "legendFilter" || layer.value === null) continue;
    const options = layer.value.input === true ? {} : layer.value.input;
    if (options.mode !== undefined && options.mode !== "include" && options.mode !== "exclude")
      throw new TypeError("Legend filter mode must be include or exclude");
    filter.set(layer.value.channel, {
      mode: options.mode ?? "exclude",
      multiple: options.multiple ?? true,
    });
  }
  return { focus, filter };
}

export function legendFocusEnabled(
  capability: LegendCapability,
  legendFocus: LegendFocusInput | undefined,
): boolean {
  return capability.focus.channels.size > 0 || Boolean(legendFocus);
}

export function legendFocusPreviewAllowed(
  focus: LegendFocusCapability,
  legendFocus: LegendFocusInput | undefined,
): boolean {
  return focus.preview && !(typeof legendFocus === "object" && legendFocus.preview === false);
}

function legendChannelSet(channels: ReadonlySet<string>, propEnabled: boolean): LegendChannelSet {
  if (channels.size > 0) return new Set(channels);
  return propEnabled ? "all" : new Set();
}

function legendChannelsMatch(
  legend: { readonly scale: string; readonly aesthetics?: readonly string[] },
  channels: LegendChannelSet,
): boolean {
  if (channels === "all") return true;
  const aesthetics = legend.aesthetics ?? [legend.scale];
  return aesthetics.some((aesthetic) => channels.has(aesthetic));
}

/** True when a focus-only colorsteps chart needs an implicit preview-only inspect. */
export function needsImplicitFocusPreviewInspect(input: {
  model: RenderModel | null;
  registry: LayerRegistry;
  legendFocus: LegendFocusInput | undefined;
  hasExplicitInspect: boolean;
}): boolean {
  if (input.hasExplicitInspect || input.model === null) return false;
  const focus = readLegendFocusCapability(input.registry);
  if (!legendFocusPreviewAllowed(focus, input.legendFocus)) return false;
  const channels = legendChannelSet(focus.channels, Boolean(input.legendFocus));
  if (channels !== "all" && channels.size === 0) return false;
  return buildInteractiveLegendEntries(input.model.scene.legends).some(
    (entry) => entry.legend.type === "steps" && legendChannelsMatch(entry.legend, channels),
  );
}

function channelLegendDiagnostics(
  channels: ReadonlySet<string>,
  propEnabled: boolean,
  legends: RenderModel["scene"]["legends"],
): InteractionDiagnostic[] {
  if (channels.size > 0) {
    return [...channels].flatMap((channel) =>
      legendFocusDiscreteOnlyDiagnostics(true, legends, new Set([channel])),
    );
  }
  return propEnabled ? legendFocusDiscreteOnlyDiagnostics(true, legends, "all") : [];
}

export function collectLegendDiagnostics(
  model: RenderModel | null,
  capability: LegendCapability,
  props: Pick<GGPlotProps, "legendFocus" | "legendFilter">,
): InteractionDiagnostic[] {
  if (model === null) return [];
  const diagnostics = [
    ...channelLegendDiagnostics(
      capability.focus.channels,
      Boolean(props.legendFocus),
      model.scene.legends,
    ),
    ...channelLegendDiagnostics(
      new Set(capability.filter.keys()),
      Boolean(props.legendFilter),
      model.scene.legends,
    ),
  ];
  const seen = new Set<string>();
  return diagnostics.filter((diagnostic) => {
    const actual = "actual" in diagnostic ? diagnostic.actual : null;
    const key = `${diagnostic.code}:${JSON.stringify(actual ?? null)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function focusPreviewEntries(
  entries: readonly InteractiveLegendEntry[],
  capability: LegendCapability,
  props: Pick<GGPlotProps, "legendFocus">,
): readonly InteractiveLegendEntry[] {
  if (
    !legendFocusEnabled(capability, props.legendFocus) ||
    !legendFocusPreviewAllowed(capability.focus, props.legendFocus)
  )
    return [];
  return entries.filter(
    (entry) => capability.focus.channels.has(entry.legend.scale) || Boolean(props.legendFocus),
  );
}
