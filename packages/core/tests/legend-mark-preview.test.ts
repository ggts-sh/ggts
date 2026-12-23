import { describe, expect, it } from "bun:test";

import { createLegendMarkPreview, type InteractiveLegendEntry } from "../src/interaction-entry.js";
import { legendIdentityKey, samePropertyKeySet } from "../src/legend-focus.js";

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
    preview({ focus: { sourceKeys, key: null } } as never, entries, () => index)?.entryIndex ??
    null;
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

  it("does not ask for the index of all rows without a stepped legend", () => {
    const entries = [
      { legend: { type: "discrete", scale: "color" }, identity: { scale: "color", entryIndex: 0 } },
    ] as unknown as InteractiveLegendEntry[];
    let reads = 0;
    const index = () => {
      reads++;
      return new Map([["color:0", ["a"]]]);
    };
    const inspection = { focus: { sourceKeys: ["a"], key: null } } as never;
    expect(createLegendMarkPreview()(inspection, entries, index)).toBeNull();
    expect(reads).toBe(0);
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

describe("samePropertyKeySet", () => {
  it("does not read the keys when both sides are the same array", () => {
    let reads = 0;
    const keys = new Proxy(["a", "b"], {
      get(target, name, receiver) {
        reads++;
        return Reflect.get(target, name, receiver) as unknown;
      },
    });
    expect(samePropertyKeySet(keys, keys)).toBe(true);
    expect(reads).toBe(0);
  });
});
