/**
 * Unit tests for shared polyfill-free scale-temporal rules (`scale-temporal-rules.ts`).
 */
import { describe, expect, it } from "bun:test";

import {
  extractScaleTemporalConfig,
  parseExplicitDomainBounds,
  parseMonotonicBinnedBounds,
  parseTemporalBound,
  temporalKindMismatch,
} from "../src/scale-temporal-rules.ts";

describe("scale-temporal-rules", () => {
  it("defaults monthDay parse to md only for position scales", () => {
    const position = extractScaleTemporalConfig({ temporalKind: "monthDay" }, { position: true });
    expect(position.parser).toBe("md");
    expect(position.requestsTemporal).toBe(true);

    const nonPosition = extractScaleTemporalConfig({ temporalKind: "monthDay" });
    expect(nonPosition.parser).toBe("auto");
    expect(nonPosition.requestsTemporal).toBe(true);
  });

  it("allows time and monthDay kind reduction only for position scales", () => {
    expect(temporalKindMismatch("time", "date", { position: true })).toBe(false);
    expect(temporalKindMismatch("time", "datetime", { position: true })).toBe(false);
    expect(temporalKindMismatch("monthDay", "date", { position: true })).toBe(false);
    expect(temporalKindMismatch("monthDay", "datetime", { position: true })).toBe(false);
    expect(temporalKindMismatch("date", "datetime", { position: true })).toBe(true);

    expect(temporalKindMismatch("time", "date")).toBe(true);
    expect(temporalKindMismatch("time", "datetime")).toBe(true);
    expect(temporalKindMismatch("monthDay", "date")).toBe(true);
    expect(temporalKindMismatch("monthDay", "datetime")).toBe(true);
    expect(temporalKindMismatch("date", "date")).toBe(false);
  });

  it("parses single temporal bounds without array wrapping and rejects ambiguous or invalid inputs", () => {
    expect(parseTemporalBound("2024-03-05", "auto")).toEqual({
      epochMs: Date.UTC(2024, 2, 5),
      kind: "date",
    });
    expect(parseTemporalBound("2024", "auto")).toEqual({
      epochMs: Date.UTC(2024, 0, 1),
      kind: "date",
    });
    expect(parseTemporalBound("31/01/2024", "auto")).toEqual({
      epochMs: Date.UTC(2024, 0, 31),
      kind: "date",
    });
    expect(parseTemporalBound("01/02/2024", "auto")).toBeNull();
    expect(parseTemporalBound("2024-01-31T99:00", "auto")).toBeNull();
    expect(parseTemporalBound(1_700_000_000_000, "auto")).toBeNull();
    expect(parseTemporalBound(1_700_000_000_000, { epoch: "milliseconds" })).toEqual({
      epochMs: 1_700_000_000_000,
      kind: "datetime",
    });
    expect(parseTemporalBound(new Date("2024-03-05T12:00:00Z"), "auto")).toEqual({
      epochMs: Date.UTC(2024, 2, 5, 12, 0, 0),
      kind: "datetime",
    });
    expect(parseTemporalBound(new Date(Number.NaN), "auto")).toBeNull();
    expect(parseTemporalBound(null, "iso")).toBeNull();
    expect(parseTemporalBound(undefined, "iso")).toBeNull();
    expect(parseTemporalBound({ bad: 1 }, "iso")).toBeNull();
    expect(parseTemporalBound("04-05", "md")?.kind).toBe("date");
  });

  it("rejects null, undefined, short, duplicate, and descending binned bounds", () => {
    const parseIso = (value: unknown) => parseTemporalBound(value, "iso")?.epochMs ?? null;
    expect(parseMonotonicBinnedBounds(["2024-01-01"], parseIso)).toBeNull();
    expect(parseMonotonicBinnedBounds(["2024-01-01", null, "2024-02-01"], parseIso)).toBeNull();
    expect(
      parseMonotonicBinnedBounds(["2024-01-01", undefined, "2024-02-01"], parseIso),
    ).toBeNull();
    expect(parseMonotonicBinnedBounds(["2024-01-01", "2024-01-01"], parseIso)).toBeNull();
    expect(parseMonotonicBinnedBounds(["2024-02-01", "2024-01-01"], parseIso)).toBeNull();
    expect(
      parseMonotonicBinnedBounds(["2024-01-01", "2024-01-15", "2024-02-01"], parseIso),
    ).toEqual([Date.UTC(2024, 0, 1), Date.UTC(2024, 0, 15), Date.UTC(2024, 1, 1)]);
  });

  it("rejects null endpoints and wrong-length explicit recovery domains", () => {
    const parseIso = (value: unknown) => parseTemporalBound(value, "iso")?.epochMs ?? null;
    expect(parseExplicitDomainBounds(undefined, parseIso)).toEqual({
      hasExplicitDomain: false,
      domainBlocksRecovery: false,
      bounds: null,
    });
    expect(parseExplicitDomainBounds(["2024-01-01"], parseIso)).toEqual({
      hasExplicitDomain: false,
      domainBlocksRecovery: true,
      bounds: null,
    });
    expect(parseExplicitDomainBounds([null, "2024-02-01"], parseIso)).toEqual({
      hasExplicitDomain: false,
      domainBlocksRecovery: true,
      bounds: null,
    });
    expect(parseExplicitDomainBounds(["2024-01-01", null, "2024-02-01"], parseIso)).toEqual({
      hasExplicitDomain: false,
      domainBlocksRecovery: true,
      bounds: null,
    });
    expect(parseExplicitDomainBounds(["2024-01-01", "2024-02-01"], parseIso)).toEqual({
      hasExplicitDomain: true,
      domainBlocksRecovery: false,
      bounds: [Date.UTC(2024, 0, 1), Date.UTC(2024, 1, 1)],
    });
  });
});
