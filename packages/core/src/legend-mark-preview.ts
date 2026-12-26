import type { PlotInspectionChange } from "./interaction-types.js";
import type { LegendKeyIndexPlotModel } from "./legend-entry-key-index.js";
import {
  findLegendPressedIdentity,
  sameLegendEntryIdentity,
  type InteractiveLegendEntry,
  type LegendEntryIdentity,
  type LegendEntryKeyIndex,
} from "./legend-focus.js";
import { legendStepOfRow, type LegendStepOfRow } from "./legend-step-lookup.js";
import type { CellValue } from "./table.js";

type PreviewCache = {
  readonly entries: readonly InteractiveLegendEntry[];
  readonly keyIndex: LegendEntryKeyIndex;
  readonly stepEntries: readonly InteractiveLegendEntry[];
  readonly owners: ReadonlyMap<PropertyKey, LegendEntryIdentity | null>;
};

/**
 * Build a read-only inspected-mark → colorsteps preview resolver.
 * The index reads every row, so the resolver asks for it only if the inspected
 * datum's run provenance and row cannot determine a unique step directly.
 */
export function createLegendMarkPreview(): (
  inspection: PlotInspectionChange<Record<string, CellValue>, PropertyKey> | null,
  entries: readonly InteractiveLegendEntry[],
  keyIndex: () => LegendEntryKeyIndex,
  model?: (LegendKeyIndexPlotModel & { readonly runId: number }) | null,
) => LegendEntryIdentity | null {
  let cache: PreviewCache | null = null;
  let steps: { model: LegendKeyIndexPlotModel; stepOfRow: LegendStepOfRow } | null = null;

  function context(
    entries: readonly InteractiveLegendEntry[],
    keyIndex: LegendEntryKeyIndex,
  ): PreviewCache {
    if (cache !== null && cache.entries === entries && cache.keyIndex === keyIndex) return cache;
    const stepEntries = entries.filter((entry) => entry.legend.type === "steps");
    const owners = new Map<PropertyKey, LegendEntryIdentity | null>();
    for (const entry of stepEntries) {
      for (const key of keyIndex.keysFor(entry.identity)) {
        const existing = owners.get(key);
        if (existing === undefined) owners.set(key, entry.identity);
        else if (existing !== null && !sameLegendEntryIdentity(existing, entry.identity))
          owners.set(key, null);
      }
    }
    cache = { entries, keyIndex, stepEntries, owners };
    return cache;
  }

  function previewForKeys(
    keys: readonly PropertyKey[],
    entries: readonly InteractiveLegendEntry[],
    keyIndex: LegendEntryKeyIndex,
  ): LegendEntryIdentity | null {
    const current = context(entries, keyIndex);
    let match: LegendEntryIdentity | null = null;
    for (const key of keys) {
      const owner = current.owners.get(key);
      if (owner === undefined) continue;
      if (owner === null)
        return findLegendPressedIdentity({
          keys,
          entries: current.stepEntries,
          keyIndex,
          committed: null,
        });
      if (match !== null && match !== owner) return null;
      match = owner;
    }
    return match;
  }

  return (inspection, entries, keyIndex, model = null) => {
    if (inspection === null || !entries.some((entry) => entry.legend.type === "steps")) return null;
    const { key, layerIndex, row, runId, sourceKeys } = inspection.focus;
    const keys = sourceKeys.length > 0 ? sourceKeys : key === null ? [] : [key];
    const single = row !== null && key !== null && keys.length === 1 && Object.is(keys[0], key);
    if (single && model !== null && runId === model.runId) {
      if (steps?.model !== model) steps = { model, stepOfRow: legendStepOfRow(model) };
      const step = steps.stepOfRow(layerIndex, row);
      if (step !== null) {
        const entry = entries.find(({ identity }) => sameLegendEntryIdentity(identity, step));
        return entry?.identity ?? null;
      }
    }
    return keys.length === 0 ? null : previewForKeys(keys, entries, keyIndex());
  };
}
