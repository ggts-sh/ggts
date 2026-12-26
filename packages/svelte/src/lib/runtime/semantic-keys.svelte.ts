/**
 * Reactive semantic-key service for GGPlot.
 *
 * Owns priorKeys, derived key resolution, candidate key cache, and diagnostics
 * delivery. Pure helpers: semantic-keys-resolve.ts, semantic-data-identity.ts.
 */
import type { CandidateFacts, RenderModel } from "@ggts-sh/core";
import {
  advanceSemanticKeys,
  createSemanticKeysEpoch,
  createSourceKeysCache,
  resolveSemanticKeysForPlot,
} from "@ggts-sh/core/interaction";
import type { PortableSpec } from "@ggts-sh/spec";

import { untrack } from "svelte";

import type { InteractionDiagnostic } from "../interaction/interaction.js";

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
  candidateSemanticKeys(candidate: CandidateFacts): readonly PropertyKey[];
  /** Direct map lookup (inspection coordinator / mask paths). */
  keyAt(index: number): PropertyKey | null;
  /** A new object each time `keyAt` starts to return different keys. */
  keysEpoch(): object;
  /** A new object when the marks or their keys change, not when only their places change. */
  marksEpoch(): object;
};

/**
 * Owns priorKeys, semantic key resolution, and diagnostics delivery.
 * Diagnostics `$effect` registers at construction (#627).
 */
export function createSemanticKeyService(deps: SemanticKeyServiceDeps): SemanticKeyService {
  // `advanceSemanticKeys` resets `priorKeys` on `(rows, datumKey)` changes and
  // snapshots `scene.batches` against ADR-0011 in-place `dispose()` clearing.
  let epoch = createSemanticKeysEpoch();
  const shown = $derived.by(() => {
    const data = deps.data();
    const spec = data === undefined ? deps.spec() : undefined;
    const rows =
      data === undefined
        ? typeof spec === "object" && spec !== null
          ? (spec as { readonly data?: unknown }).data
          : undefined
        : data;
    epoch = advanceSemanticKeys(epoch, {
      rows,
      datumKey: deps.datumKey(),
      prepared: deps.prepared(),
      batches: deps.model()?.scene.batches,
    });
    return epoch;
  });
  const semanticKeys = $derived.by(() => {
    void shown.rowsEpoch;
    void deps.prepared();
    const { datumKey, priorKeys } = shown;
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
      datumKey,
      priorKeys,
    });
  });

  $effect(() => {
    const { diagnostics } = semanticKeys;
    untrack(() => {
      for (const diagnostic of diagnostics) deps.deliverDiagnostic(diagnostic);
    });
  });

  const sourceKeysOf = $derived.by(() => {
    const { keys } = semanticKeys;
    return createSourceKeysCache((index) => keys.get(index) ?? null);
  });

  const marksEpoch = $derived({ marks: shown.marksEpoch, keys: semanticKeys.keys });

  function candidateSemanticKeys({ lineage }: CandidateFacts): readonly PropertyKey[] {
    const model = deps.model();
    return model === null ? [] : sourceKeysOf(model.lineage.keys(lineage));
  }

  return {
    candidateSemanticKeys,
    keyAt(index: number): PropertyKey | null {
      return semanticKeys.keys.get(index) ?? null;
    },
    keysEpoch(): object {
      return semanticKeys.keys;
    },
    marksEpoch(): object {
      return marksEpoch;
    },
  };
}
