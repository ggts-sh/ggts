import { describe, expect, it } from "bun:test";

import { createLegendMarkPreview, type InteractiveLegendEntry } from "../src/interaction-entry.js";
import { legendIdentityKey } from "../src/legend-focus.js";

/** One step per list. Each list holds the keys of the rows of that step. */
function previewOf(steps: readonly (readonly string[])[]) {
  const entries = steps.map((_, entryIndex) => ({
    legend: { type: "steps", scale: "color" },
    identity: { scale: "color", entryIndex },
  })) as unknown as InteractiveLegendEntry[];
  const index = new Map(
    entries.map(({ identity }, i) => [legendIdentityKey(identity), steps[i]!] as const),
  );
  const preview = createLegendMarkPreview();
  return (sourceKeys: readonly string[]) =>
    preview({ focus: { sourceKeys, key: null } } as never, entries, index)?.entryIndex ?? null;
}

describe("createLegendMarkPreview", () => {
  it("finds the step of a mark", () => {
    const step = previewOf([["a", "b"], ["c"]]);
    expect(step(["b"])).toBe(0);
    expect(step(["c", "not in a step"])).toBe(1);
    expect(step(["b", "c"])).toBeNull();
    expect(step(["not in a step"])).toBeNull();
    expect(step([])).toBeNull();
  });

  it("finds a step that shares a row with another step only for all of its rows", () => {
    const step = previewOf([["a", "b"], ["b", "c"], ["d"], ["d"]]);
    expect(step(["a", "b"])).toBe(0);
    expect(step(["b", "c"])).toBe(1);
    expect(step(["b"])).toBeNull();
    expect(step(["a", "b", "c"])).toBeNull();
    expect(step(["d"])).toBeNull();
  });

  it("reads the rows of a mark one time", () => {
    const step = previewOf([["a", "b", "c"]]);
    let reads = 0;
    const keys = new Proxy(["a", "b"], {
      get(target, name, receiver) {
        if (name === "0") reads++;
        return Reflect.get(target, name, receiver) as unknown;
      },
    });
    expect(step(keys)).toBe(0);
    expect(reads).toBe(1);
  });
});
