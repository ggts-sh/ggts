import type { CandidateOrders } from "./candidate-store-orders.js";
import type { CandidateFacts, CandidateStore } from "./candidate-store-types.js";
import type { Scene } from "./scene.js";

/** Compact typed-array indexes + traversal/group tables for an assembled candidate store. */
export type CandidateStoreIndexes = {
  readonly scene: Scene;
  readonly epoch: number;
  readonly flip: boolean;
  readonly hitTolerance: number;
  readonly n: number;
  readonly batchIds: Uint32Array;
  readonly primitiveIds: Uint32Array;
  readonly panelIds: Uint32Array;
  readonly rows: Uint32Array;
  readonly series: Uint32Array;
  readonly ranks: Uint32Array;
  readonly sources: Uint32Array;
  readonly lineages: Uint32Array;
  readonly autoModes: Uint8Array;
  readonly xs: Float32Array;
  readonly ys: Float32Array;
  /** 1 for each mark that has a value on the axis. */
  readonly hasX: Uint8Array;
  readonly hasY: Uint8Array;
  /** Sorted orders, each built at its first use, never at the first hover on points. */
  readonly orders: CandidateOrders;
  /** Resolve groups through tables built on first group query, never first hover. */
  group: CandidateStore["group"];
  fact(id: number): CandidateFacts | null;
};
