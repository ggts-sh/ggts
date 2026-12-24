/**
 * Column temporal inference / materialization (packages/spec/src/temporal-column.ts).
 * Value parsing: temporal-parse.test.ts. Authoring helpers: temporal-helpers.test.ts.
 */
import { describe, expect, it, spyOn } from "bun:test";

import {
  inferTemporalColumn,
  parseTemporalColumn,
  type ParsedTemporalColumn,
} from "../src/temporal.ts";

describe("value-driven temporal inference", () => {
  it("classifies the original ordered head and tail across the 64-value boundary", () => {
    for (const length of [63, 64, 65, 96, 97]) {
      const date = "2024-01-01";
      const values = Array.from({ length }, (): string => date);
      const beforeTail = Math.max(32, length - 33);
      values[beforeTail] = "not-a-date";
      const decision = inferTemporalColumn(values);
      expect(decision.status).toBe(length <= 64 ? "nominal" : "invalid");
      if (length > 64) expect(decision.failures?.[0]?.index).toBe(beforeTail);

      values[beforeTail] = date;
      values[length - 32] = "not-a-date";
      expect(inferTemporalColumn(values).status).toBe("nominal");
    }
  });

  it("reads sampled years in chronological head and tail order", () => {
    const years = Array.from({ length: 97 }, (_, index) => 1900 + index);
    const values = years.map((year) => `${String(year)}-01-01`);
    const conversion = spyOn(Date, "UTC");
    let sampledYears: number[];
    try {
      inferTemporalColumn(values);
      // The conversion adds 400 years for `Date.UTC`.
      sampledYears = conversion.mock.calls.slice(0, 64).map(([year]) => year - 400);
    } finally {
      conversion.mockRestore();
    }
    expect(sampledYears).toEqual([...years.slice(0, 32), ...years.slice(-32)]);
  });

  it("collects nominal evidence without initializing the tail with Array.from", () => {
    const values = Array.from({ length: 80 }, (_, index) => 1900 + index);
    const arrayFrom = spyOn(Array, "from");
    let decision: ReturnType<typeof inferTemporalColumn>;
    let allocations: number;
    try {
      decision = inferTemporalColumn(values);
      allocations = arrayFrom.mock.calls.length;
    } finally {
      arrayFrom.mockRestore();
    }
    expect(decision).toMatchObject({ status: "nominal", nonNullCount: 80 });
    expect(decision.evidence).toEqual(values.slice(0, 8));
    expect(allocations).toBe(0);
  });

  const countParses = (values: readonly string[], parser: "auto" | "ymd" = "auto"): number => {
    const conversion = spyOn(Date, "UTC");
    try {
      const { valid } = parseTemporalColumn(values, parser);
      expect(valid.every((cell) => cell === 1)).toBe(true);
      return conversion.mock.calls.length;
    } finally {
      conversion.mockRestore();
    }
  };
  const days = Array.from({ length: 1000 }, (_, i) =>
    new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10),
  );

  it("parses the dates of many series only a few times", () => {
    const one = countParses(days);
    const bySeries = Array.from({ length: 20 }, () => days).flat();
    const byDay = days.flatMap((day) => Array.from({ length: 20 }, () => day));
    expect(countParses(bySeries)).toBeLessThan(2 * one);
    expect(countParses(byDay)).toBeLessThan(2 * one);
    expect(countParses(bySeries, "ymd")).toBeLessThan(2 * one);
  });

  it("infers string years but keeps numeric years quantitative/non-temporal", () => {
    const years = inferTemporalColumn(["1835", "1900", null, "2026"]);
    expect(years).toMatchObject({
      status: "temporal",
      parser: "year",
      precision: "year",
      validatedCount: 3,
    });
    expect(inferTemporalColumn([1835, 1900, 2026])).toMatchObject({ status: "nominal" });
    expect(inferTemporalColumn([1835, "1900", "2026"])).toMatchObject({ status: "nominal" });
  });

  it("infers ISO, year-month, month-year, and year-quarter families", () => {
    expect(inferTemporalColumn(["2024-01-01", "2024-02-03"])).toMatchObject({
      status: "temporal",
      parser: "iso",
    });
    expect(inferTemporalColumn(["2024-01", "2024-02"])).toMatchObject({
      status: "temporal",
      parser: "ym",
    });
    expect(inferTemporalColumn(["01-2024", "02-2024"])).toMatchObject({
      status: "temporal",
      parser: "my",
    });
    expect(inferTemporalColumn(["2024-Q1", "2024-Q4"])).toMatchObject({
      status: "temporal",
      parser: "yq",
    });
  });

  it("does not guess ambiguous date orders or two-digit years", () => {
    const ambiguous = inferTemporalColumn(["03/04/2024", "05/06/2024"]);
    expect(ambiguous.status).toBe("ambiguous");
    expect(ambiguous.candidates).toContain("mdy");
    expect(ambiguous.candidates).toContain("dmy");
    expect(inferTemporalColumn(["03/04/24", "05/06/24"])).toMatchObject({ status: "nominal" });
  });

  it("uses bounded head/tail classification then validates the whole column", () => {
    const values = Array.from({ length: 100 }, (_, index) => `${1900 + index}`);
    values[50] = "not-a-year";
    const decision = inferTemporalColumn(values);
    expect(decision).toMatchObject({ status: "invalid", failedCount: 1, validatedCount: 99 });
    expect(decision.failures?.[0]?.value).toBe("not-a-year");
  });

  it("reuses explicit parse results for repeated valid and invalid strings", () => {
    const values = Array.from({ length: 120 }, (_, index) =>
      index % 3 === 0 ? "not-a-date" : index % 2 === 0 ? "2024-01-01" : "2024-01-02",
    );
    const conversion = spyOn(Date, "UTC");
    let parsed: ParsedTemporalColumn;
    let conversions: number;
    try {
      parsed = parseTemporalColumn(values, "iso");
      conversions = conversion.mock.calls.length;
    } finally {
      conversion.mockRestore();
    }
    expect(conversions).toBe(2);
    expect(parsed.decision).toMatchObject({
      status: "invalid",
      nonNullCount: 120,
      validatedCount: 80,
      failedCount: 40,
    });
    expect(parsed.decision.failures?.map((failure) => failure.index)).toEqual([0, 3, 6, 9, 12]);
    expect(parsed.valid[0]).toBe(0);
    expect(parsed.valid[1]).toBe(1);
    expect(parsed.semantic[1]).toBe(Date.UTC(2024, 0, 2));
    expect(Number.isNaN(parsed.semantic[0])).toBe(true);
  });

  it("reuses repeated strings after many strings that occur one time", () => {
    // One station reports for 300 days, and later many stations report on 400 days.
    const day = (i: number) => new Date(Date.UTC(2000, 0, 1 + i)).toISOString().slice(0, 10);
    const values = Array.from({ length: 40_300 }, (_, i) =>
      day(i < 300 ? i : 300 + ((i - 300) % 400)),
    );
    const conversion = spyOn(Date, "UTC");
    let conversions: number;
    let parsed: ParsedTemporalColumn;
    try {
      parsed = parseTemporalColumn(values, "iso");
      conversions = conversion.mock.calls.length;
    } finally {
      conversion.mockRestore();
    }
    expect(conversions).toBeLessThan(4000);
    expect(parsed.semantic[40_299]).toBe(Date.UTC(2000, 0, 1 + 699));
    expect(parsed.valid.every((flag) => flag === 1)).toBe(true);
  });

  it.each(["oldest first", "newest first"])("looks up no text of unique dates, %s", (order) => {
    const values = order === "newest first" ? days.toReversed() : days;
    const lookup = spyOn(Map.prototype, "get");
    let parsed: ParsedTemporalColumn;
    try {
      parsed = parseTemporalColumn(values, "iso");
      expect(lookup.mock.calls.length).toBeLessThan(10);
    } finally {
      lookup.mockRestore();
    }
    expect(Array.from(parsed.semantic)).toEqual(values.map((day) => new Date(day).getTime()));
  });

  it("preserves the complete result for unique strings", () => {
    const values = ["2024-01-01", "2024-01-02", "2024-01-03"];
    expect(parseTemporalColumn(values, "iso")).toEqual({
      semantic: new Float64Array([
        Date.UTC(2024, 0, 1),
        Date.UTC(2024, 0, 2),
        Date.UTC(2024, 0, 3),
      ]),
      valid: new Uint8Array([1, 1, 1]),
      decision: {
        status: "temporal",
        parser: "iso",
        parserKey: "name:iso",
        kind: "date",
        precision: "date",
        evidence: values,
        nonNullCount: 3,
        validatedCount: 3,
        failedCount: 0,
        candidates: ["name:iso"],
      },
    });
  });

  it("preserves the complete result for mixed strings and non-strings", () => {
    const values = ["2024-01-01", 7, "2024-01-01", false, null, "bad", "bad"];
    const epochMs = Date.UTC(2024, 0, 1);
    const parsed = parseTemporalColumn(values, "iso");
    expect(parsed.decision).toEqual({
      status: "invalid",
      parser: "iso",
      parserKey: "name:iso",
      kind: "date",
      precision: "date",
      evidence: ["2024-01-01", 7, "2024-01-01", false, "bad", "bad"],
      nonNullCount: 6,
      validatedCount: 2,
      failedCount: 4,
      candidates: ["name:iso"],
      failures: [
        { index: 1, value: 7, reason: "expected an exact temporal string" },
        { index: 3, value: false, reason: "expected an exact temporal string" },
        {
          index: 5,
          value: "bad",
          reason: "expected strict ISO YYYY-MM-DD with an optional time and offset",
        },
        {
          index: 6,
          value: "bad",
          reason: "expected strict ISO YYYY-MM-DD with an optional time and offset",
        },
      ],
    });
    expect(Array.from(parsed.semantic)).toEqual([epochMs, NaN, epochMs, NaN, NaN, NaN, NaN]);
    expect(parsed.valid).toEqual(new Uint8Array([1, 0, 1, 0, 0, 0, 0]));
  });

  it("reuses repeated strings during automatic whole-column validation", () => {
    const values = Array.from({ length: 120 }, (_, index) =>
      index % 2 === 0 ? "2024-01-01" : "2024-01-02",
    );
    const conversion = spyOn(Date, "UTC");
    let parsed: ParsedTemporalColumn;
    let conversions: number;
    try {
      parsed = parseTemporalColumn(values);
      conversions = conversion.mock.calls.length;
    } finally {
      conversion.mockRestore();
    }
    // The 64-value inference sample still parses independently; the full scan
    // reuses its two distinct strings instead of converting all 120 rows.
    expect(conversions).toBe(66);
    expect(parsed.decision).toMatchObject({
      status: "temporal",
      parser: "iso",
      validatedCount: 120,
      failedCount: 0,
    });
    expect(parsed.valid.every((flag) => flag === 1)).toBe(true);
  });

  it("reports the finest precision independent of row order", () => {
    const coarseFirst = inferTemporalColumn(["2024-01-01", "2024-01-02T12:30:45"]);
    const fineFirst = inferTemporalColumn(["2024-01-02T12:30:45", "2024-01-01"]);
    expect(coarseFirst.precision).toBe("second");
    expect(fineFirst.precision).toBe("second");
    expect(
      parseTemporalColumn(["2024-01-01", "2024-01-02T12:30:45"], "iso").decision.precision,
    ).toBe("second");
  });

  it("accepts Date plus compatible ISO values and rejects incoherent mixtures", () => {
    expect(inferTemporalColumn([new Date("2024-01-01T00:00:00Z"), "2024-01-02"])).toMatchObject({
      status: "temporal",
      parser: "iso",
    });
    expect(inferTemporalColumn([new Date("2024-01-01T00:00:00Z"), "hello"])).toMatchObject({
      status: "nominal",
    });
    expect(inferTemporalColumn([new Date("2024-01-01T00:00:00Z"), "2025"])).toMatchObject({
      status: "nominal",
    });
  });

  /**
   * Regression for O(1)-memory sampling (#analyzeNonNull): number/boolean or
   * mixed non-Date values outside the 64-value head/tail sample must still
   * force nominal / full-column invalidation (full-column facts, not sample).
   */
  it("rejects number/boolean and mixed Date noise outside the head/tail sample window", () => {
    const years = Array.from({ length: 200 }, (_, index) => `${1800 + index}`);
    years[100] = 42 as unknown as string;
    expect(inferTemporalColumn(years)).toMatchObject({
      status: "nominal",
      nonNullCount: 200,
    });

    const iso = Array.from(
      { length: 200 },
      (_, index) => `2024-01-${String((index % 28) + 1).padStart(2, "0")}`,
    );
    iso[100] = true as unknown as string;
    expect(inferTemporalColumn(iso)).toMatchObject({ status: "nominal" });

    const dates = Array.from(
      { length: 200 },
      (_, index) => new Date(Date.UTC(2024, 0, (index % 28) + 1)),
    );
    dates[100] = "not-a-date" as unknown as Date;
    // Native Date column with an off-sample non-Date fails whole-column validation.
    expect(inferTemporalColumn(dates).status).toBe("invalid");
  });

  /** #1862: a number decides nominal early; evidence and counts stay full-column. */
  it("keeps nominal evidence and counts when a number decides the column", () => {
    const numbers = Array.from({ length: 200 }, (_, index) => (index % 3 === 0 ? null : index));
    const numeric = parseTemporalColumn(numbers, "auto");
    expect(numeric.decision).toMatchObject({ status: "nominal", nonNullCount: 133 });
    expect(numeric.decision.evidence).toEqual([1, 2, 4, 5, 7, 8, 10, 11]);
    expect(numeric.semantic.every(Number.isNaN)).toBe(true);
    expect(numeric.valid.every((flag) => flag === 0)).toBe(true);

    const years = Array.from<string | number | null>({ length: 200 }, (_, index) =>
      index === 0 ? null : `${1800 + index}`,
    );
    years[150] = 7;
    const late = inferTemporalColumn(years);
    expect(late).toMatchObject({ status: "nominal", nonNullCount: 199 });
    expect(late.evidence).toEqual(["1801", "1802", "1803", "1804", "1805", "1806", "1807", "1808"]);
  });

  it("clears values written before whole-column validation fails", () => {
    const values = Array.from({ length: 100 }, (_, index) => `${1900 + index}`);
    values[50] = "not-a-year";
    const parsed = parseTemporalColumn(values, "auto");
    expect(parsed.decision.status).toBe("invalid");
    expect(parsed.semantic.every(Number.isNaN)).toBe(true);
    expect(parsed.valid.every((flag) => flag === 0)).toBe(true);
  });

  it("keeps head/tail sample evidence for large temporal columns", () => {
    const values = Array.from({ length: 200 }, (_, index) => `${1900 + index}`);
    const decision = inferTemporalColumn(values);
    expect(decision).toMatchObject({
      status: "temporal",
      parser: "year",
      nonNullCount: 200,
      validatedCount: 200,
    });
    expect(decision.evidence[0]).toBe("1900");
    expect(decision.evidence).toHaveLength(8);
  });
});
