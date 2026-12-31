import { describe, expect, it } from "bun:test";

import { sameValue, snapshotValue } from "../src/equal-props.js";

describe("sameValue", () => {
  it("compares primitives with Object.is semantics and plain containers structurally", () => {
    expect(sameValue(Number.NaN, Number.NaN)).toBe(true);
    expect(sameValue(-0, 0)).toBe(false);
    expect(sameValue([1, { a: "x" }], [1, { a: "x" }])).toBe(true);
    expect(sameValue([1, 2], [1, 2, 3])).toBe(false);
    expect(sameValue({ a: 1, b: 2 }, { a: 1, b: 2 })).toBe(true);
    // Key order is significant in sameFields.
    expect(sameValue({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(false);
  });

  it("compares data fields and non-plain class instances by reference identity", () => {
    const sharedRows = [{ x: 1 }];
    expect(sameValue({ data: sharedRows }, { data: sharedRows })).toBe(true);
    expect(sameValue({ data: [{ x: 1 }] }, { data: [{ x: 1 }] })).toBe(false);

    const date = new Date("2026-01-01T00:00:00Z");
    expect(sameValue(date, date)).toBe(true);
    expect(sameValue(date, new Date("2026-01-01T00:00:00Z"))).toBe(false);
  });
});

describe("snapshotValue", () => {
  it("materializes nested plain objects and getters while preserving data references and class instances", () => {
    let label = "before";
    const rows = [{ x: 1 }];
    const date = new Date("2026-01-01T00:00:00Z");
    const source = {
      data: rows,
      nested: {
        get title() {
          return label;
        },
        list: [{ value: 1 }, date],
      },
    };

    const snap = snapshotValue(source) as typeof source;
    label = "after";

    expect(snap).not.toBe(source);
    expect(snap.data).toBe(rows);
    expect(snap.nested.title).toBe("before");
    expect(snap.nested.list[1]).toBe(date);
    expect(
      sameValue(snap, { data: rows, nested: { title: "before", list: [{ value: 1 }, date] } }),
    ).toBe(true);
  });
});
