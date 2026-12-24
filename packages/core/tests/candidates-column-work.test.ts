import { describe, expect, it, spyOn } from "bun:test";

import { aes, gg } from "@ggts-sh/spec";

import { SourceRegistry } from "../src/pipeline/source-registry.ts";
import { runPipeline } from "../src/pipeline/run-pipeline.ts";

const SIZE = { width: 400, height: 300 };

describe("candidate columns of a source-backed layer", () => {
  it("finds the source table one time for each batch, not for each mark", () => {
    const rows = Array.from({ length: 200 }, (_, i) => ({
      x: (i * 37) % 200,
      lo: i % 9,
      hi: (i % 9) + 2,
      g: `g${i % 3}`,
    }));
    const spec = gg(rows, aes({ x: "x", ymin: "lo", ymax: "hi", color: "g" }))
      .geomErrorbar()
      .spec();
    const model = runPipeline(spec, SIZE);
    const locate = spyOn(SourceRegistry.prototype, "locate");
    try {
      const facts = model.candidates.candidate(0)!;
      expect(model.candidates.size).toBe(600);
      expect(locate.mock.calls.length).toBeLessThanOrEqual(model.scene.batches.length);
      expect(facts.colorValue).toBe(rows[facts.rowIndex!]!.g);
      expect(facts.xValue).toBe(rows[facts.rowIndex!]!.x);
    } finally {
      locate.mockRestore();
    }
  });

  it("gives no values to a mark without a source row, also no constants", () => {
    const rows = [
      { x: 1, y: 3, g: "a" },
      { x: 2, y: 4, g: "a" },
      { x: 3, y: 5, g: "a" },
      { x: 1, y: 2, g: "b" },
      { x: 3, y: 1, g: "b" },
    ];
    const spec = gg(rows, aes({ x: "x", y: "y", fill: "g", alpha: { value: 0.4 } }))
      .geomArea()
      .spec();
    const { candidates } = runPipeline(spec, SIZE);
    const facts = Array.from({ length: candidates.size }, (_, id) => candidates.candidate(id)!);
    const added = facts.filter((fact) => fact.rowIndex === null);
    expect(added.length).toBeGreaterThan(0);
    for (const fact of facts)
      expect([fact.xValue, fact.yValue, fact.fillValue, fact.alphaValue]).toEqual(
        fact.rowIndex === null
          ? [null, null, null, null]
          : [rows[fact.rowIndex]!.x, rows[fact.rowIndex]!.y, rows[fact.rowIndex]!.g, 0.4],
      );
    for (const fact of added) expect(fact.sourceOrder).toBe(fact.primitiveIndex);
  });
});
