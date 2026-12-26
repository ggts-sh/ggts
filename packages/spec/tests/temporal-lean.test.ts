/**
 * Single-pass lean (polyfill-free) temporal column classification and parsing.
 */
import { describe, expect, it, spyOn } from "bun:test";

import { classifyLeanTemporalColumn, parseLeanTemporalColumn } from "../src/temporal-lean.ts";

describe("classifyLeanTemporalColumn (non-allocating single-pass)", () => {
  it("allocates no typed arrays when classifying columns", () => {
    const float64 = spyOn(globalThis, "Float64Array");
    const uint8 = spyOn(globalThis, "Uint8Array");
    try {
      expect(classifyLeanTemporalColumn(["2024-01-01", "2024-01-02"])).toMatchObject({
        fieldType: "temporal",
        nominalShape: null,
        decision: { status: "temporal", parser: "iso", kind: "date", precision: "date" },
      });
      expect(classifyLeanTemporalColumn([1, 2, null, 3])).toMatchObject({
        fieldType: "quantitative",
        nominalShape: "numbers",
        decision: { status: "nominal", parserKey: "lite:numbers" },
      });
      expect(classifyLeanTemporalColumn(["s0", "s1", null, "s2"])).toMatchObject({
        fieldType: "nominal",
        nominalShape: "labels",
        decision: { status: "nominal", parserKey: "lite:labels" },
      });
      expect(float64).not.toHaveBeenCalled();
      expect(uint8).not.toHaveBeenCalled();
    } finally {
      float64.mockRestore();
      uint8.mockRestore();
    }
  });

  it("classifies pure ISO columns with exact finest precision", () => {
    expect(classifyLeanTemporalColumn(["2024-01-01", "2024-01-02T12:30"])).toMatchObject({
      fieldType: "temporal",
      nominalShape: null,
      decision: {
        status: "temporal",
        parser: "iso",
        parserKey: "lite:iso",
        kind: "datetime",
        precision: "minute",
        nonNullCount: 2,
        validatedCount: 2,
        failedCount: 0,
      },
    });
    expect(classifyLeanTemporalColumn(["2024-01-01T12:30:45", "2024-01-02T12:30"])).toMatchObject({
      fieldType: "temporal",
      decision: { status: "temporal", kind: "datetime", precision: "second" },
    });
    expect(classifyLeanTemporalColumn(["2024-01-01", "2024-01-02T12:30:45.12"])).toMatchObject({
      fieldType: "temporal",
      decision: { status: "temporal", kind: "datetime", precision: "millisecond" },
    });
  });

  it("classifies pure Date and mixed Date + ISO columns as temporal with millisecond precision", () => {
    const d1 = new Date("2024-01-01T00:00:00.000Z");
    const d2 = new Date("2024-01-02T03:04:05.678Z");
    expect(classifyLeanTemporalColumn([d1, null, d2])).toMatchObject({
      fieldType: "temporal",
      nominalShape: null,
      decision: {
        status: "temporal",
        parser: "native-date",
        parserKey: "lite:native-date",
        kind: "datetime",
        precision: "millisecond",
        nonNullCount: 2,
        validatedCount: 2,
        failedCount: 0,
        candidates: ["native-date"],
      },
    });
    expect(classifyLeanTemporalColumn([d1, "2024-01-02"])).toMatchObject({
      fieldType: "temporal",
      nominalShape: null,
      decision: {
        status: "temporal",
        parser: "iso",
        parserKey: "lite:iso",
        kind: "datetime",
        precision: "millisecond",
        nonNullCount: 2,
        validatedCount: 2,
        failedCount: 0,
        candidates: ["iso"],
      },
    });
  });

  it("rejects numeric strings, mixed values, booleans, invalid Dates, and objects from temporal", () => {
    expect(classifyLeanTemporalColumn(["1", "2", "3"])).toMatchObject({
      fieldType: "nominal",
      nominalShape: "mixed",
      decision: { status: "nominal", parserKey: "lite:auto" },
    });
    expect(classifyLeanTemporalColumn(["2024-01-01", "label"])).toMatchObject({
      fieldType: "nominal",
      nominalShape: "mixed",
      decision: { status: "nominal", parserKey: "lite:auto" },
    });
    expect(classifyLeanTemporalColumn(["2024-01-01", 5])).toMatchObject({
      fieldType: "nominal",
      nominalShape: "mixed",
      decision: { status: "nominal", parserKey: "lite:auto" },
    });
    expect(classifyLeanTemporalColumn([new Date("2024-01-01T00:00:00Z"), 5])).toMatchObject({
      fieldType: "nominal",
      nominalShape: "mixed",
      decision: { status: "nominal", parserKey: "lite:auto" },
    });
    expect(classifyLeanTemporalColumn([new Date(Number.NaN)])).toMatchObject({
      fieldType: "nominal",
      nominalShape: "mixed",
      decision: { status: "nominal", parserKey: "lite:auto" },
    });
    expect(classifyLeanTemporalColumn([true, false])).toMatchObject({
      fieldType: "nominal",
      nominalShape: "mixed",
      decision: { status: "nominal", parserKey: "lite:auto" },
    });
    expect(classifyLeanTemporalColumn([{ a: 1 }])).toMatchObject({
      fieldType: "nominal",
      nominalShape: "mixed",
      decision: { status: "nominal", parserKey: "lite:auto" },
    });
  });

  it("treats empty and all-null columns as quantitative numbers", () => {
    expect(classifyLeanTemporalColumn([])).toMatchObject({
      fieldType: "quantitative",
      nominalShape: "numbers",
      decision: { status: "nominal", parserKey: "lite:numbers", nonNullCount: 0 },
    });
    expect(classifyLeanTemporalColumn([null, undefined, null])).toMatchObject({
      fieldType: "quantitative",
      nominalShape: "numbers",
      decision: { status: "nominal", parserKey: "lite:numbers", nonNullCount: 0 },
    });
  });
});

describe("parseLeanTemporalColumn (single-pass materialization)", () => {
  it("materializes pure ISO and mixed Date/ISO epochs with exact metadata", () => {
    const d = new Date("2024-01-01T00:00:00.250Z");
    const parsed = parseLeanTemporalColumn([d, null, "2024-01-02T03:04:05"]);
    expect(parsed.fieldType).toBe("temporal");
    expect(parsed.nominalShape).toBeNull();
    expect(parsed.decision).toMatchObject({
      status: "temporal",
      parser: "iso",
      parserKey: "lite:iso",
      kind: "datetime",
      precision: "millisecond",
      nonNullCount: 2,
      validatedCount: 2,
      failedCount: 0,
      evidence: ["2024-01-01T00:00:00.250Z", "2024-01-02T03:04:05"],
    });
    expect(parsed.semantic[0]).toBe(d.getTime());
    expect(Number.isNaN(parsed.semantic[1]!)).toBe(true);
    expect(parsed.semantic[2]).toBe(Date.UTC(2024, 0, 2, 3, 4, 5));
    expect(parsed.valid).toEqual(Uint8Array.of(1, 0, 1));
  });

  it("materializes pure numbers, pure labels, numeric strings, and mixed cells in one pass", () => {
    const nums = parseLeanTemporalColumn([1, null, 2.5, Number.NaN]);
    expect(nums.fieldType).toBe("quantitative");
    expect(nums.nominalShape).toBe("numbers");
    expect(nums.semantic[0]).toBe(1);
    expect(Number.isNaN(nums.semantic[1]!)).toBe(true);
    expect(nums.semantic[2]).toBe(2.5);
    expect(Number.isNaN(nums.semantic[3]!)).toBe(true);
    expect(nums.valid).toEqual(Uint8Array.of(1, 0, 1, 0));

    const labels = parseLeanTemporalColumn(["s0", "s0", null, "s1"]);
    expect(labels.fieldType).toBe("nominal");
    expect(labels.nominalShape).toBe("labels");
    expect(labels.semantic.every(Number.isNaN)).toBe(true);
    expect(labels.valid).toEqual(Uint8Array.of(0, 0, 0, 0));

    const numericText = parseLeanTemporalColumn(["1", " 2.5 ", "   ", null, "-4"]);
    expect(numericText.fieldType).toBe("nominal");
    expect(numericText.nominalShape).toBe("mixed");
    expect(numericText.semantic[0]).toBe(1);
    expect(numericText.semantic[1]).toBe(2.5);
    expect(Number.isNaN(numericText.semantic[2]!)).toBe(true);
    expect(Number.isNaN(numericText.semantic[3]!)).toBe(true);
    expect(numericText.semantic[4]).toBe(-4);
    expect(numericText.valid).toEqual(Uint8Array.of(1, 1, 0, 0, 1));

    const mixed = parseLeanTemporalColumn(["2024-01-01", "label", true, { x: 1 }]);
    expect(mixed.fieldType).toBe("nominal");
    expect(mixed.nominalShape).toBe("mixed");
    expect(mixed.semantic[0]).toBe(Date.UTC(2024, 0, 1));
    expect(Number.isNaN(mixed.semantic[1]!)).toBe(true);
    expect(mixed.semantic[2]).toBe(1);
    expect(Number.isNaN(mixed.semantic[3]!)).toBe(true);
    expect(mixed.valid).toEqual(Uint8Array.of(1, 0, 1, 0));
  });
});
