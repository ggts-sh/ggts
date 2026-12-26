import { encodeKey } from "@ggts-sh/core";
import type { MappedField, RenderModel, SceneStepsLegendEntry } from "@ggts-sh/core";
import type {
  InteractiveLegendEntry,
  LegendEntryIdentity,
  LegendFilterClause,
} from "@ggts-sh/core/interaction";

export type LegendFilterFieldMap = ReadonlyMap<
  LegendEntryIdentity["scale"],
  ReadonlyMap<number, LegendFilterField | null>
>;

export function getLegendFilterField(
  fields: LegendFilterFieldMap,
  identity: LegendEntryIdentity,
): LegendFilterField | null {
  return fields.get(identity.scale)?.get(identity.entryIndex) ?? null;
}

export type LegendFilterBin = NonNullable<LegendFilterClause["bins"]>[number];

export function isStepsTarget(
  entry: InteractiveLegendEntry,
): entry is Extract<InteractiveLegendEntry, { legend: { type: "steps" } }> {
  return entry.legend.type === "steps";
}

export function stepFilterBin(entry: {
  readonly lower: number;
  readonly upper: number;
  readonly upperInclusive: boolean;
}): LegendFilterBin {
  return { lower: entry.lower, upper: entry.upper, upperInclusive: entry.upperInclusive };
}

export function stepFilterCatalog(entries: readonly SceneStepsLegendEntry[]): LegendFilterBin[] {
  const bins: LegendFilterBin[] = [];
  for (const entry of entries) {
    if (
      typeof entry.value === "number" &&
      typeof entry.upper === "number" &&
      typeof entry.upperInclusive === "boolean"
    )
      bins.push({ lower: entry.value, upper: entry.upper, upperInclusive: entry.upperInclusive });
  }
  return bins;
}

export type LegendFilterField = { readonly field: string; readonly source?: "stat" };

function legendFilterField(
  mappings: readonly MappedField[],
  entry: InteractiveLegendEntry,
): LegendFilterField | null {
  const channelMappings = mappings.filter((mapped) => mapped.channel === entry.legend.scale);
  if (channelMappings.length === 0) return null;
  if (!isStepsTarget(entry)) {
    const fields = new Set(
      channelMappings.filter((mapped) => mapped.source !== "stat").map((mapped) => mapped.field),
    );
    if (fields.size !== 1) return null;
    return { field: fields.values().next().value! };
  }
  const fields = new Set(channelMappings.map((mapped) => mapped.field));
  if (fields.size !== 1) return null;
  const field = fields.values().next().value!;
  return channelMappings.every((mapped) => mapped.source === "stat")
    ? { field, source: "stat" }
    : { field };
}

export function buildLegendFilterFields(
  model: RenderModel | null,
  entries: readonly InteractiveLegendEntry[],
): LegendFilterFieldMap {
  const fields = new Map<LegendEntryIdentity["scale"], Map<number, LegendFilterField | null>>();
  if (model === null || entries.length === 0) return fields;
  const mappings = model.layerFields.flat();
  for (const entry of entries) {
    let byIndex = fields.get(entry.identity.scale);
    if (byIndex === undefined) {
      byIndex = new Map();
      fields.set(entry.identity.scale, byIndex);
    }
    byIndex.set(entry.identity.entryIndex, legendFilterField(mappings, entry));
  }
  return fields;
}

export function sameLegendFilterClause(
  left: LegendFilterClause,
  right: LegendFilterClause,
): boolean {
  if (
    left.scale !== right.scale ||
    left.field !== right.field ||
    left.mode !== right.mode ||
    left.source !== right.source ||
    (left.bins === undefined) !== (right.bins === undefined)
  )
    return false;
  const leftBins = left.bins ?? [];
  const rightBins = right.bins ?? [];
  if (
    leftBins.length !== rightBins.length ||
    leftBins.some((bin, index) => {
      const other = rightBins[index]!;
      return (
        bin.lower !== other.lower ||
        bin.upper !== other.upper ||
        bin.upperInclusive !== other.upperInclusive
      );
    })
  )
    return false;
  return (
    left.values.length === right.values.length &&
    left.values.every((value, index) => encodeKey(value) === encodeKey(right.values[index]!))
  );
}
