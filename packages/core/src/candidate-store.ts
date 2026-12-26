/**
 * Public candidate-store surface. Implementation is split across:
 * - candidate-auto-mode.ts — zero-dependency leaf auto-mode code table
 * - candidate-axis-token.ts — logical axis value identity
 * - candidate-store-types.ts — public contracts
 * - candidate-geometry.ts — pure geometry hit helpers
 * - candidate-path-geometry.ts — path AABB / edge helpers for hit shortlists
 * - candidate-hit-geometry.ts — one ops object per mark kind, behind probe handles
 * - candidate-hit-resolve.ts — topmost-hit paint-order + tie-break policy
 * - candidate-store-indexes.ts — CandidateTable, typed arrays, group buckets
 * - candidate-store-orders.ts — sorted orders, each built at its first use
 * - candidate-store-filled-spans.ts — FilledSpanIndex (spans, orders, hit/nearest/rect)
 * - candidate-store-extended-aabb.ts — ExtendedAabbIndex (lazy size-classed AABB trees)
 * - candidate-store-point-spatial.ts — PointSpatialIndex (quadtrees, axis lookup, radius policy)
 * - candidate-store-build.ts — assembles CandidateTable and geometry indexes into CandidateStore
 *
 * `buildCandidateStore` is a deferred-construction shell over assembleCandidateStore
 * (indexes are built on first query).
 */
import { candidatePrimitiveCount } from "./candidate-geometry.js";
import { assembleCandidateStore, EMPTY_FLOAT32, EMPTY_UINT32 } from "./candidate-store-build.js";
import type {
  CandidateFacts,
  CandidateGroup,
  CandidateInspectMode,
  CandidateMatch,
  CandidateStore,
  CandidateStoreOptions,
  TraversalDirection,
} from "./candidate-store-types.js";
import type { Scene } from "./scene.js";

export { canonicalAxisToken } from "./candidate-axis-token.js";
export type { CanonicalAxisToken } from "./candidate-axis-token.js";
export type {
  CandidateBatchFacts,
  CandidateBuildFacts,
  CandidateDatum,
  CandidateDatumColumns,
  CandidateFacts,
  CandidateGroup,
  CandidateInspectMode,
  CandidateMatch,
  CandidateRange,
  CandidateStore,
  CandidateStoreOptions,
  CandidateStyleColumn,
  ResolvedCandidateInspectMode,
  TraversalDirection,
} from "./candidate-store-types.js";

/**
 * Shared compact candidate storage. Anchors and integer metadata are retained
 * in typed arrays; rich CandidateFacts objects are materialized only on demand.
 */
export function buildCandidateStore(
  scene: Scene,
  options: CandidateStoreOptions = {},
): CandidateStore {
  return new DeferredCandidateStore(scene, options);
}

class DeferredCandidateStore implements CandidateStore {
  #epoch: number;
  #size: number;
  #scene: Scene | null;
  #options: CandidateStoreOptions | null;
  #initialized: CandidateStore | null = null;

  constructor(scene: Scene, options: CandidateStoreOptions) {
    this.#scene = scene;
    this.#options = options;
    this.#epoch = options.epoch ?? 0;
    let size = 0;
    for (const batch of scene.batches) {
      if (scene.panels[batch.panelIndex] !== undefined) size += candidatePrimitiveCount(batch);
    }
    this.#size = size;
  }

  get epoch(): number {
    return this.#epoch;
  }

  get size(): number {
    return this.#size;
  }

  #ready(): CandidateStore | null {
    if (this.#scene === null || this.#options === null) return null;
    this.#initialized ??= assembleCandidateStore(this.#scene, this.#options);
    return this.#initialized;
  }

  get x(): Float32Array {
    return this.#ready()?.x ?? EMPTY_FLOAT32;
  }

  get y(): Float32Array {
    return this.#ready()?.y ?? EMPTY_FLOAT32;
  }

  candidate(id: number): CandidateFacts | null {
    return this.#ready()?.candidate(id) ?? null;
  }

  lineagesOf(ids: Uint32Array): Uint32Array {
    return this.#ready()?.lineagesOf(ids) ?? EMPTY_UINT32;
  }

  hitTest(x: number, y: number): CandidateFacts | null {
    return this.#ready()?.hitTest(x, y) ?? null;
  }

  nearest(
    x: number,
    y: number,
    options: {
      mode: CandidateInspectMode;
      maxDistance: number;
      panelId?: string;
      unboundedAutoX?: boolean;
    },
  ): CandidateMatch | null {
    return this.#ready()?.nearest(x, y, options) ?? null;
  }

  group(seedId: number, axis: "x" | "y"): CandidateGroup | null {
    return this.#ready()?.group(seedId, axis) ?? null;
  }

  traverse(startId: number | null, direction?: TraversalDirection, step?: number): number | null {
    return this.#ready()?.traverse(startId, direction, step) ?? null;
  }

  cycle(seedId: number, step?: number): number | null {
    return this.#ready()?.cycle(seedId, step) ?? null;
  }

  queryRect(x0: number, y0: number, x1: number, y1: number, panelId?: string): Uint32Array {
    return this.#ready()?.queryRect(x0, y0, x1, y1, panelId) ?? EMPTY_UINT32;
  }

  dispose(): void {
    this.#initialized?.dispose();
    this.#initialized = null;
    this.#scene = null;
    this.#options = null;
    this.#size = 0;
    this.#epoch = -1;
  }
}
