import { describe, expect, it } from "bun:test";
import { fromPartial } from "@total-typescript/shoehorn";

import type { PointsBatch, Scene } from "../src/index.js";
import { advanceSemanticKeys, createSemanticKeysEpoch } from "../src/interaction-entry.js";

function batch(rows: number[], semantics: number[] = rows): PointsBatch {
  return fromPartial<PointsBatch>({
    kind: "points",
    layerIndex: 0,
    panelIndex: 0,
    rowIndex: Uint32Array.from(rows),
    semanticIndex: Uint32Array.from(semantics),
  });
}

describe("advanceSemanticKeys", () => {
  it("resets priorKeys when datumKey changes on unchanged rows and prepared run", () => {
    const rows = [{ id: "a", alt: "x" }];
    const prepared = { id: 1 };
    const batches: Scene["batches"] = [batch([0])];
    const first = advanceSemanticKeys(createSemanticKeysEpoch(), {
      rows,
      datumKey: "id",
      prepared,
      batches,
    });
    first.priorKeys.set(0, "a");

    const second = advanceSemanticKeys(first, {
      rows,
      datumKey: "alt",
      prepared,
      batches,
    });
    expect(second.priorKeys).not.toBe(first.priorKeys);
    expect(second.priorKeys.size).toBe(0);
    expect(second.datumKey).toBe("alt");
  });

  it("resets priorKeys when rows change even with the same datumKey", () => {
    const prepared = { id: 1 };
    const batches: Scene["batches"] = [batch([0])];
    const first = advanceSemanticKeys(createSemanticKeysEpoch(), {
      rows: [{ id: "a" }],
      datumKey: "id",
      prepared,
      batches,
    });
    first.priorKeys.set(0, "a");

    const second = advanceSemanticKeys(first, {
      rows: [{ id: "b" }],
      datumKey: "id",
      prepared,
      batches,
    });
    expect(second.priorKeys).not.toBe(first.priorKeys);
    expect(second.priorKeys.size).toBe(0);
  });

  it("keeps priorKeys when rows and datumKey are unchanged even if prepared changes", () => {
    const rows = [{ id: "a" }];
    const batches: Scene["batches"] = [batch([0])];
    const first = advanceSemanticKeys(createSemanticKeysEpoch(), {
      rows,
      datumKey: "id",
      prepared: { id: 1 },
      batches,
    });
    first.priorKeys.set(0, "a");

    const second = advanceSemanticKeys(first, {
      rows,
      datumKey: "id",
      prepared: { id: 2 },
      batches,
    });
    expect(second.priorKeys).toBe(first.priorKeys);
    expect(second.priorKeys.get(0)).toBe("a");
    expect(second.rowsEpoch).toBe(first.rowsEpoch);
    expect(second.marksEpoch).not.toBe(first.marksEpoch);
  });

  it("defensively snapshots scene.batches against ADR-0011 in-place dispose clearing", () => {
    const rows = [{ id: "a" }];
    const prepared = { id: 1 };
    const mutableBatches: Scene["batches"] = [batch([0])];
    const first = advanceSemanticKeys(createSemanticKeysEpoch(), {
      rows,
      datumKey: "id",
      prepared,
      batches: mutableBatches,
    });
    // Simulate RenderModel.dispose() clearing scene.batches in place.
    mutableBatches.length = 0;

    const resized = advanceSemanticKeys(first, {
      rows,
      datumKey: "id",
      prepared,
      batches: [batch([0])],
    });
    expect(resized).toBe(first);
    expect(resized.rowsEpoch).toBe(first.rowsEpoch);
    expect(resized.marksEpoch).toBe(first.marksEpoch);
  });

  it("bumps rowsEpoch and marksEpoch when rendered source rows change", () => {
    const rows = [{ id: "a" }, { id: "b" }];
    const prepared = { id: 1 };
    const first = advanceSemanticKeys(createSemanticKeysEpoch(), {
      rows,
      datumKey: "id",
      prepared,
      batches: [batch([0])],
    });
    const second = advanceSemanticKeys(first, {
      rows,
      datumKey: "id",
      prepared,
      batches: [batch([0, 1])],
    });
    expect(second.rowsEpoch).not.toBe(first.rowsEpoch);
    expect(second.marksEpoch).not.toBe(first.marksEpoch);
  });
});
