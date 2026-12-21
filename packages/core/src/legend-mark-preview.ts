import type { CellValue } from "./table.js";
import type { PlotInspectionChange } from "./interaction-types.js";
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

/** Build a read-only inspected-mark → colorsteps preview resolver. */
export function createLegendMarkPreview(): (
  inspection: PlotInspectionChange<Record<string, CellValue>, PropertyKey> | null,
  entries: readonly InteractiveLegendEntry[],
  keyIndex: ReadonlyMap<string, readonly PropertyKey[]>,
) => LegendEntryIdentity | null {
  let cache: PreviewCache | null = null;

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
    if (keys.length === 0) return null;
    const current = context(entries, keyIndex);
    if (current.stepEntries.length === 0) return null;
    const exact = findLegendPressedIdentity({
      keys,
      entries: current.stepEntries,
      keyIndex,
      committed: null,
    });
    if (exact !== null) return exact;
    let match: LegendEntryIdentity | null = null;
    for (const key of new Set(keys)) {
      const owner = current.owners.get(key);
      if (owner === undefined) continue;
      if (owner === null) return null;
      if (match === null) match = owner;
      else if (match.scale !== owner.scale || match.entryIndex !== owner.entryIndex) return null;
    }
    return match;
  }

  return (inspection, entries, keyIndex) => {
    if (inspection === null) return null;
    const sourceKeys = inspection.focus.sourceKeys;
    if (sourceKeys.length > 0) return previewForKeys(sourceKeys, entries, keyIndex);
    const key = inspection.focus.key;
    return key === null ? null : previewForKeys([key], entries, keyIndex);
  };
}
