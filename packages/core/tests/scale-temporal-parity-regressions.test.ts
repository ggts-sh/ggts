/**
 * Regression parity cases covering review findings across position `monthDay`
 * censor recovery, numeric epoch bounds, seconds-since-midnight time scales,
 * unused geom bounds, deduplicated temporalKind errors, malformed binned
 * style breaks, and color binned bounds on valid columns.
 */
import { describe, expect, it } from "bun:test";
import { fromAny } from "@total-typescript/shoehorn";

import { SpecValidationError, validate } from "@ggts-sh/spec";

import { runPipeline } from "../src/pipeline.js";

const viewport = { width: 320, height: 240 };
const xy = { x: { field: "x" }, y: { field: "y" } };

function pointSpec(
  values: readonly Record<string, unknown>[],
  aes: Record<string, unknown>,
  scales: Record<string, unknown>,
) {
  return { data: { values }, aes, layers: [{ geom: "point" }], scales };
}

describe("scale-temporal parity regressions", () => {
  it("treats position monthDay defaulted md parser as concrete for censor recovery", () => {
    const cases = [
      pointSpec(
        [
          { x: "04-01", y: 1 },
          { x: "bad", y: 2 },
        ],
        xy,
        { x: { type: "time", temporalKind: "monthDay", parseFailure: "censor" } },
      ),
      pointSpec(
        [
          { x: "bad", y: 1 },
          { x: "worse", y: 2 },
        ],
        xy,
        {
          x: {
            type: "time",
            temporalKind: "monthDay",
            parseFailure: "censor",
            domain: ["04-01", "05-01"],
          },
        },
      ),
      {
        data: {
          values: [
            { x: 1, a: "2024-04-01", b: "bad" },
            { x: 2, a: "2024-05-01", b: "worse" },
          ],
        },
        layers: [
          { geom: "point", aes: { x: { field: "x" }, y: { field: "a" } } },
          { geom: "point", aes: { x: { field: "x" }, y: { field: "b" } } },
        ],
        scales: { y: { type: "time", temporalKind: "monthDay", parseFailure: "censor" } },
      },
    ];
    for (const spec of cases) {
      expect(validate(spec, {}).ok).toBe(true);
      expect(() => runPipeline(fromAny(spec), viewport)).not.toThrow();
    }
  });

  it("accepts finite numeric epoch ms domain bounds on censored position scales", () => {
    const spec = pointSpec(
      [
        { x: "bad", y: 1 },
        { x: "worse", y: 2 },
      ],
      xy,
      {
        x: {
          type: "time",
          parse: "dmy",
          parseFailure: "censor",
          domain: [1_704_067_200_000, 1_706_745_600_000],
        },
      },
    );
    expect(validate(spec, {}).ok).toBe(true);
    expect(() => runPipeline(fromAny(spec), viewport)).not.toThrow();
  });

  it("accepts seconds-since-midnight numbers on position time scales", () => {
    const spec = pointSpec(
      [
        { x: 3600, y: 1 },
        { x: 7200, y: 2 },
      ],
      xy,
      { x: { type: "time", temporalKind: "time" } },
    );
    expect(validate(spec, {}).ok).toBe(true);
    expect(() => runPipeline(fromAny(spec), viewport)).not.toThrow();
  });

  it("ignores unused xmin/xmax on non-rect/non-ribbon geoms during position checks", () => {
    const spec = pointSpec(
      [{ x: "2024-12-31 00:00", xmin: "2024-01-01 12:00", y: 1 }],
      { ...xy, xmin: { field: "xmin" } },
      { x: { type: "time", parse: "ymd_hm", temporalKind: "datetime", parseFailure: "censor" } },
    );
    const pointWithInvalidXmin = pointSpec(
      [{ x: "2024-12-31 00:00", xmin: "not-a-date", y: 1 }],
      { ...xy, xmin: { field: "xmin" } },
      { x: { type: "time", parse: "ymd_hm", temporalKind: "datetime", parseFailure: "error" } },
    );
    expect(validate(spec, {}).ok).toBe(true);
    expect(() => runPipeline(fromAny(spec), viewport)).not.toThrow();
    expect(validate(pointWithInvalidXmin, {}).ok).toBe(true);
    expect(() => runPipeline(fromAny(pointWithInvalidXmin), viewport)).not.toThrow();
  });

  it("emits a single scale-type-mismatch on partial-invalid censored temporalKind conflicts", () => {
    for (const channel of ["color", "size"] as const) {
      const spec = pointSpec(
        [
          { x: 1, y: 1, v: "2024-01-01T12:00" },
          { x: 2, y: 2, v: "bad" },
        ],
        { ...xy, [channel]: { field: "v" } },
        {
          [channel]: {
            type: "sequential",
            parse: "iso",
            temporalKind: "date",
            parseFailure: "censor",
          },
        },
      );
      const result = validate(spec, {});
      expect(result.ok, channel).toBe(false);
      if (!result.ok) {
        expect(
          result.errors.map((e) => e.code),
          channel,
        ).toEqual(["scale-type-mismatch"]);
      }
      expect(() => runPipeline(fromAny(spec), viewport)).toThrow();
    }
  });

  it("emits a single scale-binned-breaks for malformed temporal style breaks regardless of parseFailure, parse, or kindConflicts", () => {
    const cases = [
      pointSpec(
        [
          { x: 1, y: 1, s: 10 },
          { x: 2, y: 2, s: 20 },
        ],
        { ...xy, size: { field: "s" } },
        { size: { type: "binned", parse: "iso", breaks: ["bad1", "bad2"] } },
      ),
      pointSpec(
        [
          { x: 1, y: 1, s: 10 },
          { x: 2, y: 2, s: 20 },
        ],
        { ...xy, size: { field: "s" } },
        {
          size: {
            type: "binned",
            temporalKind: "date",
            parseFailure: "censor",
            breaks: ["bad1", "bad2"],
          },
        },
      ),
      pointSpec(
        [
          { x: 1, y: 1, s: 10 },
          { x: 2, y: 2, s: 20 },
        ],
        { ...xy, size: { value: "2024-01-01T12:00", scale: true } },
        {
          size: {
            type: "binned",
            parse: "iso",
            temporalKind: "date",
            parseFailure: "censor",
            breaks: ["bad1", "bad2"],
          },
        },
      ),
    ];
    for (const spec of cases) {
      const result = validate(spec, {});
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors.map((e) => e.code)).toEqual(["scale-binned-breaks"]);
      }
      let thrown: unknown;
      try {
        runPipeline(fromAny(spec), viewport);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(SpecValidationError);
      expect((thrown as SpecValidationError).errors.map((e) => e.code)).toEqual([
        "scale-binned-breaks",
      ]);
    }
  });

  it("validates color binned temporal breaks and domain agreement on valid columns", () => {
    const cases: ReadonlyArray<{ scale: Record<string, unknown>; code: string }> = [
      {
        scale: { type: "binned", parse: "iso", breaks: ["2024-02-01", "2024-01-01"] },
        code: "scale-binned-breaks",
      },
      {
        scale: { type: "binned", parse: "iso", breaks: ["2024-01-01", "2024-01-01"] },
        code: "scale-binned-breaks",
      },
      {
        scale: {
          type: "binned",
          parse: "iso",
          breaks: ["2024-01-01", "2024-02-01"],
          domain: ["2024-01-01", "2024-03-01"],
        },
        code: "scale-binned-domain",
      },
    ];
    for (const { scale, code } of cases) {
      const spec = pointSpec(
        [
          { x: 1, y: 1, c: "2024-01-01" },
          { x: 2, y: 2, c: "2024-01-15" },
        ],
        { ...xy, color: { field: "c" } },
        { color: scale },
      );
      const result = validate(spec, {});
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors.map((e) => e.code)).toEqual([code]);
      }
      expect(() => runPipeline(fromAny(spec), viewport)).toThrow();
    }
  });
});
