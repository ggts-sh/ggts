/**
 * Pre-pipeline legend focus/filter capability merging over registered plot layers.
 *
 * - Focus: any explicit `preview: false` wins across plot prop and children.
 * - Filter: plot-wide last explicit `mode`/`multiple` wins (plot prop first,
 *   then enabled children in registry order). Invalid runtime `mode` throws
 *   `TypeError`.
 */
import type { LegendFilterLayerValue, LegendFocusLayerValue } from "./types.js";

export type LegendChannelSet = ReadonlySet<string> | "all";
export type LegendFilterMode = "include" | "exclude";

type FocusInput = boolean | { readonly preview?: boolean };
type FilterInput = boolean | { readonly mode?: LegendFilterMode; readonly multiple?: boolean };

export type ResolvedLegendChannelCapability<TInput> = {
  readonly requested: TInput | false;
  readonly configInput: TInput | false;
  readonly channels: LegendChannelSet;
};

export type ResolvedLegendFocusCapability = ResolvedLegendChannelCapability<FocusInput>;
export type ResolvedLegendFilterCapability = ResolvedLegendChannelCapability<FilterInput>;

export type ResolvedLegendCapabilities = {
  readonly focus: ResolvedLegendFocusCapability;
  readonly filter: ResolvedLegendFilterCapability;
};

type LayerLike = { readonly kind: string; readonly value?: unknown };

function isEnabled(input: unknown): boolean {
  return input !== undefined && input !== null && input !== false;
}

function assertValidFilterMode(mode: unknown): asserts mode is LegendFilterMode | undefined {
  if (mode !== undefined && mode !== "include" && mode !== "exclude") {
    throw new TypeError("Legend filter mode must be include or exclude");
  }
}

function readEnabledLayers<T extends { readonly channel: string; readonly input: unknown }>(
  layers: readonly LayerLike[],
  kind: "legendFocus" | "legendFilter",
): T[] {
  const out: T[] = [];
  for (const layer of layers) {
    if (layer.kind !== kind) continue;
    const value = layer.value as T | null | undefined;
    if (value !== null && value !== undefined && isEnabled(value.input)) out.push(value);
  }
  return out;
}

function resolveCapability<TInput>(
  plotProp: TInput | undefined,
  children: ReadonlyArray<{ readonly channel: string }>,
  merge: () => Exclude<TInput, false>,
): ResolvedLegendChannelCapability<TInput> {
  const plotOn = isEnabled(plotProp);
  if (children.length === 0 && !plotOn) {
    return { requested: false, configInput: false, channels: new Set() };
  }
  if (children.length === 0) {
    const raw = (plotProp ?? false) as TInput | false;
    return { requested: raw, configInput: raw, channels: "all" };
  }
  const configInput = merge();
  return {
    requested: configInput,
    configInput,
    channels: new Set(children.map((child) => child.channel)),
  };
}

/** True when a legend-focus option enables interaction (boolean true or options object). */
export const isLegendFocusPropEnabled = isEnabled as (
  focus: FocusInput | undefined,
) => focus is Exclude<FocusInput, false>;

/** True when a legend-filter option enables interaction (boolean true or options object). */
export const isLegendFilterPropEnabled = isEnabled as (
  filter: FilterInput | undefined,
) => filter is Exclude<FilterInput, false>;

/**
 * Combine plot-level `legendFocus` prop + registered `legendFocus` layers.
 * Children define the enabled channel set when present; plot prop alone is `"all"`.
 */
export function resolveLegendFocusCapability(input: {
  readonly plotProp: FocusInput | undefined;
  readonly layers: readonly LayerLike[];
}): ResolvedLegendFocusCapability {
  const children = readEnabledLayers<Exclude<LegendFocusLayerValue, null>>(
    input.layers,
    "legendFocus",
  );
  return resolveCapability(input.plotProp, children, () => {
    const preview =
      !(
        typeof input.plotProp === "object" &&
        input.plotProp !== null &&
        input.plotProp.preview === false
      ) &&
      !children.some(
        (child) =>
          typeof child.input === "object" && child.input !== null && child.input.preview === false,
      );
    return preview ? true : { preview: false };
  });
}

/**
 * Combine plot-level `legendFilter` prop + registered `legendFilter` layers.
 * Merges `mode` and `multiple` plot-wide with last explicit field winning.
 * Validates `mode` at runtime and throws `TypeError` outside `"include" | "exclude"`.
 */
export function resolveLegendFilterCapability(input: {
  readonly plotProp: FilterInput | undefined;
  readonly layers: readonly LayerLike[];
}): ResolvedLegendFilterCapability {
  if (typeof input.plotProp === "object" && input.plotProp !== null) {
    assertValidFilterMode(input.plotProp.mode);
  }
  const children = readEnabledLayers<Exclude<LegendFilterLayerValue, null>>(
    input.layers,
    "legendFilter",
  );
  for (const child of children) {
    if (typeof child.input === "object" && child.input !== null) {
      assertValidFilterMode(child.input.mode);
    }
  }
  return resolveCapability(input.plotProp, children, () => {
    let mode: LegendFilterMode | undefined;
    let multiple: boolean | undefined;
    const consider = (value: Exclude<FilterInput, false>): void => {
      if (value === true) return;
      if (value.mode !== undefined) mode = value.mode;
      if (value.multiple !== undefined) multiple = value.multiple;
    };
    if (isLegendFilterPropEnabled(input.plotProp)) consider(input.plotProp);
    for (const child of children) consider(child.input);
    return mode === undefined && multiple === undefined
      ? true
      : {
          ...(mode === undefined ? {} : { mode }),
          ...(multiple === undefined ? {} : { multiple }),
        };
  });
}

/** Resolve both legend focus and filter capabilities over registered layers. */
export function resolveLegendCapabilities(input: {
  readonly focusProp?: FocusInput | undefined;
  readonly filterProp?: FilterInput | undefined;
  readonly layers: readonly LayerLike[];
}): ResolvedLegendCapabilities {
  return {
    focus: resolveLegendFocusCapability({ plotProp: input.focusProp, layers: input.layers }),
    filter: resolveLegendFilterCapability({ plotProp: input.filterProp, layers: input.layers }),
  };
}

/** True when a legend's represented aesthetics intersect the enabled channel set. */
export function legendMatchesChannels(
  legend: { readonly scale: string; readonly aesthetics?: readonly string[] },
  channels: LegendChannelSet,
): boolean {
  if (channels === "all") return true;
  if (channels.size === 0) return false;
  return (legend.aesthetics ?? [legend.scale]).some((aesthetic) => channels.has(aesthetic));
}

/** Keep entries whose scene legend aesthetics intersect the enabled channel set. */
export function filterEntriesByChannels<
  T extends {
    readonly legend: { readonly scale: string; readonly aesthetics?: readonly string[] };
  },
>(entries: readonly T[], channels: LegendChannelSet): T[] {
  if (channels === "all") return entries.slice();
  if (channels.size === 0) return [];
  return entries.filter((entry) => legendMatchesChannels(entry.legend, channels));
}
