import type { CellValue } from "./table.js";
import { isDatumOf } from "./inspection-resolver.js";
import type { PlotInspectionChange } from "./interaction-types.js";
import {
  legendStepOfRow,
  type LegendKeyIndexPlotModel,
  type LegendStepOfRow,
} from "./legend-entry-key-index.js";
import {
  findLegendPressedIdentity,
  type InteractiveLegendEntry,
  type LegendEntryIdentity,
} from "./legend-focus.js";
import { keysForLegendEntry } from "./legend-focus.js";

type PreviewCache = {
  readonly entries: readonly InteractiveLegendEntry[];
  readonly keyIndex: ReadonlyMap<string, readonly PropertyKey[]>;
  readonly stepEntries: readonly InteractiveLegendEntry[];
  readonly owners: ReadonlyMap<PropertyKey, LegendEntryIdentity | null>;
};

/**
 * Build a read-only inspected-mark → colorsteps preview resolver. The index reads
 * every row, so the resolver asks for it only if the inspected row cannot tell its step.
 * Pass the model only if each key belongs to one row, as `resolveSemanticKeysForPlot` ensures.
 */
export function createLegendMarkPreview(): (
  inspection: PlotInspectionChange<Record<string, CellValue>, PropertyKey> | null,
  entries: readonly InteractiveLegendEntry[],
  keyIndex: () => ReadonlyMap<string, readonly PropertyKey[]>,
  model?: (LegendKeyIndexPlotModel & { readonly runId: number }) | null,
) => LegendEntryIdentity | null {
  let cache: PreviewCache | null = null;
  let steps: { model: LegendKeyIndexPlotModel; stepOfRow: LegendStepOfRow } | null = null;

  function context(
    entries: readonly InteractiveLegendEntry[],
    keyIndex: ReadonlyMap<string, readonly PropertyKey[]>,
  ): PreviewCache {
    if (cache !== null && cache.entries === entries && cache.keyIndex === keyIndex) return cache;
    const stepEntries = entries.filter((entry) => entry.legend.type === "steps");
    const owners = new Map<PropertyKey, LegendEntryIdentity | null>();
    for (const entry of stepEntries) {
      for (const key of keysForLegendEntry(keyIndex, entry.identity)) {
        const existing = owners.get(key);
        if (existing === undefined) owners.set(key, entry.identity);
        else if (
          existing !== null &&
          (existing.scale !== entry.identity.scale ||
            existing.entryIndex !== entry.identity.entryIndex)
        )
          owners.set(key, null);
      }
    }
    cache = { entries, keyIndex, stepEntries, owners };
    return cache;
  }

  function previewForKeys(
    keys: readonly PropertyKey[],
    entries: readonly InteractiveLegendEntry[],
    keyIndex: ReadonlyMap<string, readonly PropertyKey[]>,
  ): LegendEntryIdentity | null {
    const current = context(entries, keyIndex);
    let match: LegendEntryIdentity | null = null;
    for (const key of keys) {
      const owner = current.owners.get(key);
      if (owner === undefined) continue;
      // Several entries have this row. Only an entry with exactly these rows is a match.
      if (owner === null)
        return findLegendPressedIdentity({
          keys,
          entries: current.stepEntries,
          keyIndex,
          committed: null,
        });
      // Each entry has one identity object, and `owners` holds that object.
      if (match !== null && match !== owner) return null;
      match = owner;
    }
    return match;
  }

  return (inspection, entries, keyIndex, model = null) => {
    if (inspection === null || !entries.some((entry) => entry.legend.type === "steps")) return null;
    const { key, layerIndex, row, sourceKeys } = inspection.focus;
    const keys = sourceKeys.length > 0 ? sourceKeys : key === null ? [] : [key];
    // A key that is not null belongs to one row, so a mark of one key is a mark of one row.
    const single = row !== null && key !== null && keys.length === 1 && Object.is(keys[0], key);
    if (single && model !== null && isDatumOf(inspection.focus, model)) {
      if (steps?.model !== model) steps = { model, stepOfRow: legendStepOfRow(model) };
      const step = steps.stepOfRow(layerIndex, row);
      if (step !== null) {
        const entry = entries.find(
          ({ identity }) =>
            identity.scale === step?.scale && identity.entryIndex === step.entryIndex,
        );
        return entry?.identity ?? null;
      }
    }
    return keys.length === 0 ? null : previewForKeys(keys, entries, keyIndex());
  };
}
