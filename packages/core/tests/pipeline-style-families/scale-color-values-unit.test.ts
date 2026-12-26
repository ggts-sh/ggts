/**
 * Unit tests for resolveColorValueView (temporal request + transform conflict).
 */
import { afterAll, beforeAll, describe, expect, it, spyOn } from "bun:test";

import { aes, gg } from "@ggts-sh/spec";

import { runPipeline } from "../../src/index.ts";
import { installTemporal } from "../../src/install-temporal.ts";
import { resolveColorValueView } from "../../src/pipeline/scale-color-values.ts";
import { PipelineError } from "../../src/pipeline/types.ts";
import type { PipelineWarning } from "../../src/pipeline/types.ts";
import { getTemporalRuntime, resetTemporalRuntimeForTests } from "../../src/temporal-runtime.ts";

describe("resolveColorValueView (non-temporal)", () => {
  it("coerces quantitative columns without requesting temporal", () => {
    const view = resolveColorValueView({
      name: "color",
      values: [1, 2, "3"],
      config: { type: "sequential" },
      warnings: [],
    });
    expect([...view.semantic]).toEqual([1, 2, 3]);
    expect(view.temporalKind).toBeNull();
    expect(view.parser).toBeNull();
    expect(view.semanticOf(2)).toBe(2);
  });
});

describe("resolveColorValueView (temporal with runtime)", () => {
  it("parses temporal color values and exposes semanticOf", () => {
    const warnings: PipelineWarning[] = [];
    const view = resolveColorValueView({
      name: "fill",
      values: ["2024-01-01", "2024-02-01"],
      config: { type: "sequential", temporalKind: "date", parse: "ymd" },
      warnings,
    });
    expect(view.temporalKind).toBe("date");
    expect(view.parser).toBe("ymd");
    expect(view.semanticOf("2024-01-01")).toBe(view.semantic[0]);
    expect(warnings).toEqual([]);
  });

  it("finds the time of a value in each order, repeated, absent, and wrong", () => {
    const values = ["2024-01-01", null, "bad", "2024-02-01", "2024-01-01", "2024-03-01"];
    const time = (text: string) => Date.parse(text);
    const view = resolveColorValueView({
      name: "color",
      values,
      config: { type: "sequential", temporalKind: "date", parse: "iso", parseFailure: "censor" },
      warnings: [],
    });
    const asked = [...values, "2024-01-01", "2024-02-01", "2024-05-05", new Date(5), "bad", {}];
    expect(asked.map((value) => view.semanticOf(value))).toEqual([
      time("2024-01-01"),
      undefined,
      undefined,
      time("2024-02-01"),
      time("2024-01-01"),
      time("2024-03-01"),
      time("2024-01-01"),
      time("2024-02-01"),
      time("2024-05-05"),
      5,
      undefined,
      undefined,
    ]);
  });

  it("colors marks in the order of the rows without a map of all dates", () => {
    const n = 1000;
    const t = Array.from({ length: n }, (_, i) => new Date(1.6e12 + i * 7e6).toISOString());
    const x = t.map((_, i) => (i * 31) % n);
    const spec = gg({ x, t }, aes({ x: "x", y: "x", color: "t" }))
      .geomPoint()
      .scales({ color: { type: "sequential" } })
      .spec();
    const set = spyOn(Map.prototype, "set");
    try {
      runPipeline(spec, { width: 300, height: 200 }).dispose();
      const times = new Set(t.map((text) => Date.parse(text)));
      expect(set.mock.calls.filter(([, value]) => times.has(value as number))).toHaveLength(0);
    } finally {
      set.mockRestore();
    }
  });

  it("rejects temporal color with a non-identity transform", () => {
    expect(() =>
      resolveColorValueView({
        name: "color",
        values: ["2024-01-01"],
        config: { temporalKind: "date", parse: "ymd", transform: "log10" },
        warnings: [],
      }),
    ).toThrow(
      expect.objectContaining({
        code: "scale-type-transform-conflict",
      } satisfies Partial<PipelineError>),
    );
  });

  it("throws color-temporal-parse when the column does not parse", () => {
    expect(() =>
      resolveColorValueView({
        name: "color",
        values: ["2024-01-01", "nope"],
        config: { temporalKind: "date", parse: "ymd" },
        warnings: [],
      }),
    ).toThrow(
      expect.objectContaining({ code: "color-temporal-parse" } satisfies Partial<PipelineError>),
    );
  });

  it("censors color temporal parse failures when configured", () => {
    const warnings: PipelineWarning[] = [];
    resolveColorValueView({
      name: "fill",
      values: ["2024-01-01", "nope"],
      config: { temporalKind: "date", parse: "ymd", parseFailure: "censor" },
      warnings,
    });
    expect(warnings.some((w) => w.code === "color-temporal-censored")).toBe(true);
  });

  it("throws color-temporal-kind on precision mismatch", () => {
    expect(() =>
      resolveColorValueView({
        name: "color",
        values: ["2024-01-01T12:00:00", "2024-01-02T12:00:00"],
        config: { temporalKind: "date", parse: "ymd_hms" },
        warnings: [],
      }),
    ).toThrow(
      expect.objectContaining({ code: "color-temporal-kind" } satisfies Partial<PipelineError>),
    );
  });
});

describe("resolveColorValueView (lean: no temporal runtime)", () => {
  beforeAll(() => {
    resetTemporalRuntimeForTests();
    expect(getTemporalRuntime()).toBeNull();
  });

  afterAll(() => {
    installTemporal();
    expect(getTemporalRuntime()).not.toBeNull();
  });

  it("fails explicit non-auto temporal color requests (including iso) without the polyfill", () => {
    for (const parse of ["ymd", "iso"] as const) {
      expect(() =>
        resolveColorValueView({
          name: "color",
          values: ["2024-01-01"],
          config: { temporalKind: "date", parse },
          warnings: [],
        }),
      ).toThrow(
        expect.objectContaining({ code: "color-temporal-parse" } satisfies Partial<PipelineError>),
      );
    }
  });

  it("accepts pure ISO, pure Date, and mixed Date/ISO on auto lean color scales with exact kind", () => {
    const iso = resolveColorValueView({
      name: "color",
      values: ["2024-01-01", "2024-01-02"],
      config: { temporalKind: "date" },
      warnings: [],
    });
    expect(iso.temporalKind).toBe("date");
    expect(iso.semantic[0]).toBe(Date.UTC(2024, 0, 1));
    expect(iso.semanticOf("2024-01-03")).toBe(Date.UTC(2024, 0, 3));
    expect(iso.semanticOf("123")).toBeUndefined();
    expect(iso.semanticOf("bad")).toBeUndefined();

    const dates = resolveColorValueView({
      name: "color",
      values: [new Date("2024-01-01T00:00:00.500Z"), new Date("2024-01-02T00:00:00.000Z")],
      config: { temporalKind: "datetime" },
      warnings: [],
    });
    expect(dates.temporalKind).toBe("datetime");
    expect(dates.semantic[0]).toBe(Date.UTC(2024, 0, 1, 0, 0, 0, 500));
    expect(dates.semanticOf("2024-01-03")).toBeUndefined();
    expect(dates.semanticOf(new Date("2024-01-03T00:00:00.000Z"))).toBe(Date.UTC(2024, 0, 3));

    const mixed = resolveColorValueView({
      name: "color",
      values: [new Date("2024-01-01T00:00:00.250Z"), "2024-01-02"],
      config: { temporalKind: "datetime" },
      warnings: [],
    });
    expect(mixed.temporalKind).toBe("datetime");

    expect(() =>
      resolveColorValueView({
        name: "color",
        values: ["2024-01-01", "2024-01-02"],
        config: { timezone: "America/New_York" },
        warnings: [],
      }),
    ).toThrow(
      expect.objectContaining({ code: "color-temporal-parse" } satisfies Partial<PipelineError>),
    );
  });

  it("rejects numeric strings and mixed invalid strings as temporal on lean color scales", () => {
    for (const values of [
      ["1", "2", "3"],
      ["2024-01-01", "bad"],
    ]) {
      expect(() =>
        resolveColorValueView({
          name: "color",
          values,
          config: { timezone: "UTC" },
          warnings: [],
        }),
      ).toThrow(
        expect.objectContaining({ code: "color-temporal-parse" } satisfies Partial<PipelineError>),
      );

      const warnings: PipelineWarning[] = [];
      const censored = resolveColorValueView({
        name: "color",
        values,
        config: { timezone: "UTC", parseFailure: "censor" },
        warnings,
      });
      expect(warnings.some((w) => w.code === "color-temporal-censored")).toBe(true);
      expect(censored.semantic.every(Number.isNaN)).toBe(true);
      expect(censored.semanticOf(values[0])).toBeUndefined();
    }
  });
});
