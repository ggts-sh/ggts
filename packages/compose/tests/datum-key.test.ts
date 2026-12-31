import { describe, expect, it } from "bun:test";

import {
  identityFromInspectInput,
  identityFromSelectInput,
  pickExplicitDatumKey,
  resolveDatumKey,
  resolveInspectIdentity,
} from "../src/datum-key.js";

describe("resolveDatumKey", () => {
  it("uses an explicit column name when provided", () => {
    expect(
      resolveDatumKey({
        explicit: "year",
        data: [{ year: 2020, id: "x" }],
      }),
    ).toBe("year");
  });

  it("uses an explicit accessor when provided", () => {
    const accessor = (row: Record<string, unknown>, index: number) =>
      `${String(row["a"])}:${index}`;
    expect(resolveDatumKey({ explicit: accessor, data: [] })).toBe(accessor);
  });

  it("defaults to the id column when row objects expose a PropertyKey id", () => {
    expect(
      resolveDatumKey({
        data: [
          { id: "adelie-001", species: "Adelie" },
          { id: "adelie-002", species: "Adelie" },
        ],
      }),
    ).toBe("id");
  });

  it("defaults to the id column for column-oriented { columns: { id } } data", () => {
    expect(
      resolveDatumKey({
        data: {
          columns: {
            id: ["a", "b"],
            x: [1, 2],
          },
        },
      }),
    ).toBe("id");
  });

  it("defaults to the id column for bare column maps", () => {
    expect(
      resolveDatumKey({
        data: {
          id: [1, 2],
          x: [10, 20],
        },
      }),
    ).toBe("id");
  });

  it("defaults to the id column for DataRef { values }", () => {
    expect(
      resolveDatumKey({
        data: {
          values: [
            { id: 1, x: 0 },
            { id: 2, x: 1 },
          ],
        },
      }),
    ).toBe("id");
  });

  it("defaults to a row-index accessor when no id field is available", () => {
    const key = resolveDatumKey({
      data: [
        { manufacturer: "audi", model: "a4", hwy: 29 },
        { manufacturer: "audi", model: "a4", hwy: 29 },
      ],
    });
    expect(typeof key).toBe("function");
    if (typeof key !== "function") throw new TypeError("expected index accessor");
    expect(key({ manufacturer: "audi", model: "a4", hwy: 29 }, 0)).toBe(0);
    expect(key({ manufacturer: "audi", model: "a4", hwy: 29 }, 1)).toBe(1);
  });

  it("returns the supplied indexKey fallback by reference when no explicit or id key applies", () => {
    const indexKey = (_row: Record<string, unknown>, index: number): PropertyKey => index;
    expect(resolveDatumKey({ data: [{ x: 1 }], indexKey })).toBe(indexKey);
    expect(resolveDatumKey({ explicit: "id", data: [{ x: 1 }], indexKey })).toBe("id");
  });

  it("defaults to a row-index accessor when data is empty or absent", () => {
    const empty = resolveDatumKey({ data: [] });
    const missing = resolveDatumKey({});
    expect(typeof empty).toBe("function");
    expect(typeof missing).toBe("function");
    if (typeof empty !== "function" || typeof missing !== "function")
      throw new TypeError("expected index accessors");
    expect(empty({}, 3)).toBe(3);
    expect(missing({}, 7)).toBe(7);
  });

  it("does not treat a non-PropertyKey id as an identity column", () => {
    const key = resolveDatumKey({
      data: [{ id: { nested: true }, x: 1 }],
    });
    expect(typeof key).toBe("function");
  });

  it("prefers explicit key over an auto id column", () => {
    expect(
      resolveDatumKey({
        explicit: "year",
        data: [{ id: "row-1", year: 812 }],
      }),
    ).toBe("year");
  });
});

describe("pickExplicitDatumKey", () => {
  it("prefers inspect, then select, then controller, then plot, then legacy", () => {
    expect(
      pickExplicitDatumKey({
        inspect: "year",
        select: "country",
        controller: "id",
        plot: "plotId",
        legacy: "region",
      }),
    ).toBe("year");
    expect(
      pickExplicitDatumKey({
        select: "country",
        controller: "id",
        plot: "plotId",
        legacy: "region",
      }),
    ).toBe("country");
    expect(
      pickExplicitDatumKey({
        controller: "id",
        plot: "plotId",
        legacy: "region",
      }),
    ).toBe("id");
    expect(
      pickExplicitDatumKey({
        plot: "plotId",
        legacy: "region",
      }),
    ).toBe("plotId");
    expect(pickExplicitDatumKey({ legacy: "region" })).toBe("region");
    expect(pickExplicitDatumKey({})).toBeUndefined();
  });

  it("treats only undefined as absent — allows accessor functions", () => {
    const accessor = (row: Record<string, unknown>, index: number) =>
      `${String(row["a"])}:${index}`;
    expect(pickExplicitDatumKey({ inspect: accessor })).toBe(accessor);
  });
});

describe("identity extractors", () => {
  it("extracts identity from select inputs", () => {
    expect(identityFromSelectInput()).toBeUndefined();
    expect(identityFromSelectInput(false)).toBeUndefined();
    expect(identityFromSelectInput("point")).toBeUndefined();
    const selectOptions = { type: "point", identity: "country" };
    expect(identityFromSelectInput(selectOptions)).toBe("country");
  });

  it("extracts identity from inspect inputs", () => {
    expect(identityFromInspectInput()).toBeUndefined();
    expect(identityFromInspectInput(false)).toBeUndefined();
    expect(identityFromInspectInput(true)).toBeUndefined();
    expect(identityFromInspectInput({ identity: "year" })).toBe("year");
  });
});

describe("resolveInspectIdentity", () => {
  it("reports prop identity when no child overrides it", () => {
    expect(resolveInspectIdentity({ prop: { identity: "year" } })).toEqual({
      identity: "year",
      droppedPropIdentity: false,
    });
    expect(resolveInspectIdentity({ prop: true })).toEqual({
      identity: undefined,
      droppedPropIdentity: false,
    });
    expect(resolveInspectIdentity({})).toEqual({
      identity: undefined,
      droppedPropIdentity: false,
    });
  });

  it("uses the last child identity and flags a dropped prop identity", () => {
    expect(
      resolveInspectIdentity({
        prop: { identity: "year" },
        children: [{ identity: "state" }],
      }),
    ).toEqual({ identity: "state", droppedPropIdentity: false });
    expect(
      resolveInspectIdentity({
        children: [{ identity: "a" }, { identity: "b" }],
      }),
    ).toEqual({ identity: "b", droppedPropIdentity: false });
    expect(
      resolveInspectIdentity({
        prop: { identity: "year" },
        children: [{}],
      }),
    ).toEqual({ identity: undefined, droppedPropIdentity: true });
    const modeOnly: { readonly mode: string; readonly identity?: string } = { mode: "x" };
    expect(
      resolveInspectIdentity({
        prop: modeOnly,
        children: [{}],
      }),
    ).toEqual({ identity: undefined, droppedPropIdentity: false });
  });
});
