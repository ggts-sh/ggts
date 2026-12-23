/**
 * Reactive semantic-key service for GGPlot.
 *
 * Owns priorKeys, derived key resolution, candidate key cache, and diagnostics
 * delivery. Pure helpers: semantic-keys-resolve.ts, semantic-keys-projection.ts,
 * semantic-data-identity.ts.
 */
import type { CandidateFacts, RenderModel, Scene } from "@ggts-sh/core";
import type { PortableSpec } from "@ggts-sh/spec";

import { untrack } from "svelte";

import type { InteractionDiagnostic } from "../interaction/interaction.js";
import {
  candidateSemanticKeysFromCache,
  createCandidateKeysProjectionCache,
} from "./semantic-keys-projection.js";
import { resolveSemanticKeysForPlot, sameSourceRows } from "./semantic-keys-resolve.js";

export type SemanticKeyServiceDeps = {
  /** Null for a chart that needs no keys. */
  model: () => RenderModel | null;
  /** The part of the run that all sizes of the model share. Null in a server render. */
  prepared: () => object | null;
  assembled: () => PortableSpec | null;
  datumKey: () =>
    | string
    | number
    | symbol
    | ((row: never, index: number) => PropertyKey)
    | undefined;
  data: () => unknown;
  spec: () => unknown;
  deliverDiagnostic: (diagnostic: InteractionDiagnostic) => void;
};

export type SemanticKeyService = {
  candidateSemanticKeys(candidate: CandidateFacts): PropertyKey[];
  /** Direct map lookup (inspection coordinator / mask paths). */
  keyAt(index: number): PropertyKey | null;
  /** A new object each time `keyAt` starts to return different keys. */
  keysEpoch(): object;
};

/**
 * Owns priorKeys, semantic key resolution, and diagnostics delivery.
 * Diagnostics `$effect` registers at construction (#627).
 */
export function createSemanticKeyService(deps: SemanticKeyServiceDeps): SemanticKeyService {
  const data = $derived(deps.data());
  const spec = $derived(deps.spec());
  // resolveSemanticKeys mutates it in place. New data or a new spec starts a new map,
  // so the keys of replaced rows do not stay in memory.
  const priorKeys = $derived.by(() => {
    void data;
    void spec;
    return new Map<number, PropertyKey>();
  });

  // New when the marks show other rows. Most new sizes show the same rows and keep their keys.
  let shown: { readonly batches: Scene["batches"]; readonly rows: object } = {
    batches: [],
    rows: {},
  };
  const shownRows = $derived.by(() => {
    const batches = [...(deps.model()?.scene.batches ?? [])];
    shown = { batches, rows: sameSourceRows(shown.batches, batches) ? shown.rows : {} };
    return shown.rows;
  });

  const semanticKeys = $derived.by(() => {
    void shownRows;
    void deps.prepared();
    const model = untrack(deps.model);
    return resolveSemanticKeysForPlot({
      model:
        model === null
          ? null
          : {
              candidates: model.candidates,
              lineage: model.lineage,
              row: (rowIndex, field) => model.row(rowIndex, field),
            },
      layers: untrack(deps.assembled)?.layers ?? [],
      datumKey: deps.datumKey(),
      priorKeys,
    });
  });

  $effect(() => {
    const { diagnostics } = semanticKeys;
    untrack(() => {
      for (const diagnostic of diagnostics) deps.deliverDiagnostic(diagnostic);
    });
  });

  /**
   * Shared candidate→semantic-keys cache for the current model/key epoch.
   * Interval, selection anchors, and interaction masks all used to re-walk
   * lineage independently (~3× O(C×L) per reactive turn). Entries fill lazily
   * on first lookup so single-candidate paths (point toggle) stay O(L); full
   * store consumers share one projection after the first walk. Smooth
   * eval-grid marks that share a lineage expand membership once, not once
   * per mark. Cache bags are mutated after the derived produces them —
   * intentional memoization, not reactive state. Fresh bag when model/keys change.
   */
  const candidateKeysEpoch = $derived.by(() => {
    const model = deps.model();
    // Depend on the row-key bag so key invalidation clears the cache.
    const rowKeys = semanticKeys.keys;
    return {
      model,
      rowKeys,
      cache: createCandidateKeysProjectionCache(),
    };
  });

  function candidateSemanticKeys(candidate: CandidateFacts): PropertyKey[] {
    const { model, rowKeys, cache } = candidateKeysEpoch;
    if (model === null) return [];
    return candidateSemanticKeysFromCache(
      candidate,
      cache,
      (lineageId) => model.lineage.keys(lineageId),
      (rowIndex) => rowKeys.get(rowIndex) ?? null,
    );
  }

  return {
    candidateSemanticKeys,
    keyAt(index: number): PropertyKey | null {
      return semanticKeys.keys.get(index) ?? null;
    },
    keysEpoch(): object {
      return semanticKeys.keys;
    },
  };
}
