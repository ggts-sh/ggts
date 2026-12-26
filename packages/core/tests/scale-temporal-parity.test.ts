/**
 * Parameterized parity matrix comparing `@ggts-sh/spec` tier-2 validation against
 * `@ggts-sh/core` runtime execution for position, color, and numeric-style
 * temporal scales.
 */
import { describe, expect, it } from "bun:test";
import { fromAny } from "@total-typescript/shoehorn";

import { SpecValidationError, validate } from "@ggts-sh/spec";

import { runPipeline } from "../src/pipeline.js";

const viewport = { width: 320, height: 240 };

interface ParityCase {
  name: string;
  spec: unknown;
  expectedValid: boolean;
  expectedErrorCodes?: readonly string[];
  expectedNoTypeMismatch?: boolean;
}

const pt = { geom: "point" as const };
const xy = { x: { field: "x" }, y: { field: "y" } };

function singleLayer(
  values: readonly Record<string, unknown>[],
  aes: Record<string, unknown>,
  scales: Record<string, unknown>,
  geom: "point" | "line" = "point",
) {
  return { data: { values }, aes, layers: [{ geom }], scales };
}

const CASES: readonly ParityCase[] = [
  // Position scales
  {
    name: "position monthDay defaults parse to md and reduces full dates",
    spec: {
      data: {
        values: [
          { x: 1, y: "2024-04-01" },
          { x: 2, y: "2024-05-01" },
        ],
      },
      layers: [
        { geom: "point", aes: xy },
        {
          geom: "text",
          data: { values: [{ x: 1, y: "04-15", label: "a" }] },
          aes: { ...xy, label: { field: "label" } },
        },
      ],
      scales: { y: { type: "time", temporalKind: "monthDay" } },
    },
    expectedValid: true,
  },
  {
    name: "position temporal field rejects mismatched explicit parser",
    spec: singleLayer(
      [
        { x: "2024-01-01", y: 1 },
        { x: "2024-01-02", y: 2 },
      ],
      xy,
      { x: { type: "time", parse: "dmy" } },
    ),
    expectedValid: false,
  },
  {
    name: "position partial-invalid censored column rejects temporalKind mismatch",
    spec: singleLayer(
      [
        { x: "2024-01-01 12:00", y: 1 },
        { x: "bad", y: 2 },
      ],
      xy,
      { x: { type: "time", parse: "ymd_hm", temporalKind: "date", parseFailure: "censor" } },
    ),
    expectedValid: false,
  },
  {
    name: "position all-invalid censored column recovers with valid explicit temporal domain",
    spec: singleLayer(
      [
        { x: "not-a-date", y: 1 },
        { x: "also-bad", y: 2 },
      ],
      xy,
      {
        x: {
          type: "time",
          parse: "dmy",
          parseFailure: "censor",
          domain: ["01/01/2024", "31/01/2024"],
        },
      },
    ),
    expectedValid: true,
  },
  {
    name: "position all-invalid censored column rejects null explicit domain endpoint",
    spec: singleLayer(
      [
        { x: "not-a-date", y: 1 },
        { x: "also-bad", y: 2 },
      ],
      xy,
      { x: { type: "time", parse: "dmy", parseFailure: "censor", domain: ["01/01/2024", null] } },
    ),
    expectedValid: false,
  },
  {
    name: "position errorbar recovers all-invalid ymax when sibling ymin parses",
    spec: {
      data: { values: [{ g: "a", lo: "31/12/2024", hi: "not-a-date" }] },
      layers: [
        {
          geom: "errorbar",
          aes: { x: { field: "g" }, ymin: { field: "lo" }, ymax: { field: "hi" } },
        },
      ],
      scales: { y: { type: "time", parse: "dmy", temporalKind: "date", parseFailure: "censor" } },
    },
    expectedValid: true,
  },

  // Color scales
  {
    name: "color nominal field with valid explicit parser succeeds",
    spec: singleLayer(
      [
        { x: 1, y: 1, c: "31/12/2024" },
        { x: 2, y: 2, c: "01/01/2025" },
      ],
      { ...xy, color: { field: "c" } },
      { color: { type: "sequential", parse: "dmy" } },
    ),
    expectedValid: true,
  },
  {
    name: "color nominal field with unparseable values fails",
    spec: singleLayer(
      [
        { x: 1, y: 1, c: "Berlin" },
        { x: 2, y: 2, c: "Oslo" },
      ],
      { ...xy, color: { field: "c" } },
      { color: { type: "sequential", parse: "dmy" } },
    ),
    expectedValid: false,
  },
  {
    name: "color temporal field enforces explicit parser",
    spec: singleLayer(
      [
        { x: 1, y: 1, c: "2024-01-01" },
        { x: 2, y: 2, c: "2024-01-02" },
      ],
      { ...xy, color: { field: "c" } },
      { color: { type: "sequential", parse: "dmy" } },
    ),
    expectedValid: false,
  },
  {
    name: "color temporal field enforces temporalKind",
    spec: singleLayer(
      [
        { x: 1, y: 1, c: "2024-01-01T12:00:00Z" },
        { x: 2, y: 2, c: "2024-01-02T12:00:00Z" },
      ],
      { ...xy, color: { field: "c" } },
      { color: { type: "sequential", temporalKind: "date" } },
    ),
    expectedValid: false,
  },
  {
    name: "color partial-invalid censored column rejects temporalKind mismatch",
    spec: singleLayer(
      [
        { x: 1, y: 1, c: "2024-01-01 12:00" },
        { x: 2, y: 2, c: "bad" },
        { x: 3, y: 3, c: "2024-02-01 12:00" },
      ],
      { ...xy, color: { field: "c" } },
      {
        color: {
          type: "sequential",
          parse: "ymd_hm",
          temporalKind: "date",
          parseFailure: "censor",
        },
      },
    ),
    expectedValid: false,
  },
  {
    name: "color recovery domain rejects null endpoint in 3-element array",
    spec: {
      data: {
        values: [
          { x: 1, y: 1, bad: 1e100, good: 1_700_000_000_000 },
          { x: 2, y: 2, bad: 1e101, good: 1_706_745_600_000 },
        ],
      },
      layers: [
        { ...pt, aes: { ...xy, color: { field: "bad" } } },
        { ...pt, aes: { ...xy, color: { field: "good" } } },
      ],
      scales: {
        color: {
          type: "sequential",
          temporalKind: "datetime",
          parse: { epoch: "milliseconds" },
          parseFailure: "censor",
          domain: [1_700_000_000_000, null, 1_706_745_600_000],
        },
      },
    },
    expectedValid: false,
  },
  {
    name: "color binned breaks reject null entries",
    spec: singleLayer(
      [
        { x: 1, y: 1, c: "bad" },
        { x: 2, y: 2, c: "worse" },
      ],
      { ...xy, color: { field: "c" } },
      {
        color: {
          type: "binned",
          parse: "iso",
          parseFailure: "censor",
          breaks: ["2024-01-01", null, "2024-02-01"],
        },
      },
    ),
    expectedValid: false,
  },

  // Style-numeric scales
  {
    name: "style-numeric nominal field with valid explicit parser succeeds",
    spec: singleLayer(
      [
        { x: 1, y: 1, s: "31/12/2024" },
        { x: 2, y: 2, s: "01/01/2025" },
      ],
      { ...xy, size: { field: "s" } },
      { size: { type: "sequential", parse: "dmy" } },
    ),
    expectedValid: true,
  },
  {
    name: "style-numeric nominal field with unparseable values fails",
    spec: singleLayer(
      [
        { x: 1, y: 1, s: "Berlin" },
        { x: 2, y: 2, s: "Oslo" },
      ],
      { ...xy, size: { field: "s" } },
      { size: { type: "sequential", parse: "dmy" } },
    ),
    expectedValid: false,
  },
  {
    name: "style-numeric temporal field enforces explicit parser",
    spec: singleLayer(
      [
        { x: 1, y: 1, s: "2024-01-01" },
        { x: 2, y: 2, s: "2024-01-02" },
      ],
      { ...xy, size: { field: "s" } },
      { size: { type: "sequential", parse: "dmy" } },
    ),
    expectedValid: false,
  },
  {
    name: "style-numeric temporal field enforces temporalKind",
    spec: singleLayer(
      [
        { x: 1, y: 1, s: "2024-01-01T12:00:00Z" },
        { x: 2, y: 2, s: "2024-01-02T12:00:00Z" },
      ],
      { ...xy, linewidth: { field: "s" } },
      { linewidth: { type: "sequential", temporalKind: "date" } },
      "line",
    ),
    expectedValid: false,
  },
  {
    name: "style-numeric partial-invalid censored column rejects temporalKind mismatch",
    spec: singleLayer(
      [
        { x: 1, y: 1, s: "2024-01-01 12:00" },
        { x: 2, y: 2, s: "bad" },
        { x: 3, y: 3, s: "2024-02-01 12:00" },
      ],
      { ...xy, alpha: { field: "s" } },
      {
        alpha: {
          type: "sequential",
          parse: "ymd_hm",
          temporalKind: "date",
          parseFailure: "censor",
        },
      },
    ),
    expectedValid: false,
  },
  {
    name: "style-numeric domainBlocksRecovery blocks sibling field recovery",
    spec: {
      data: {
        values: [
          { x: 1, y: 1, bad: 1e100, good: 1_700_000_000_000 },
          { x: 2, y: 2, bad: 1e101, good: 1_706_745_600_000 },
        ],
      },
      layers: [
        { ...pt, aes: { ...xy, size: { field: "bad" } } },
        { ...pt, aes: { ...xy, size: { field: "good" } } },
      ],
      scales: {
        size: {
          type: "sequential",
          temporalKind: "datetime",
          parse: { epoch: "milliseconds" },
          parseFailure: "censor",
          domain: [1_700_000_000_000],
        },
      },
    },
    expectedValid: false,
  },
  {
    name: "style-numeric kindConflicts blocks recovery when constant conflicts with temporalKind",
    spec: {
      data: {
        values: [
          { x: 1, y: 1, bad: "xx", good: "2024-01-15" },
          { x: 2, y: 2, bad: "yy", good: "2024-02-15" },
        ],
      },
      layers: [
        { ...pt, aes: { ...xy, size: { field: "bad" } } },
        { ...pt, aes: { ...xy, size: { field: "good" } } },
        { ...pt, aes: { ...xy, size: { value: "2024-01-01T12:00", scale: true } } },
      ],
      scales: {
        size: { type: "sequential", temporalKind: "date", parse: "iso", parseFailure: "censor" },
      },
    },
    expectedValid: false,
  },
  {
    name: "style-numeric malformed temporal binned breaks emit only scale-binned-breaks (unparseable)",
    spec: singleLayer(
      [
        { x: 1, y: 1, s: 10 },
        { x: 2, y: 2, s: 20 },
      ],
      { ...xy, size: { field: "s" } },
      {
        size: {
          type: "binned",
          parse: "iso",
          parseFailure: "censor",
          breaks: ["not-a-date", "also-bad"],
        },
      },
    ),
    expectedValid: false,
    expectedErrorCodes: ["scale-binned-breaks"],
  },
  {
    name: "style-numeric binned breaks reject null entries without scale-type-mismatch",
    spec: singleLayer(
      [
        { x: 1, y: 1, s: 10 },
        { x: 2, y: 2, s: 20 },
      ],
      { ...xy, size: { field: "s" } },
      {
        size: {
          type: "binned",
          parse: "iso",
          parseFailure: "censor",
          breaks: ["2024-01-01", null, "2024-02-01"],
        },
      },
    ),
    expectedValid: false,
    expectedNoTypeMismatch: true,
  },
  {
    name: "style-numeric malformed temporal binned breaks emit only scale-binned-breaks (descending)",
    spec: singleLayer(
      [
        { x: 1, y: 1, s: 10 },
        { x: 2, y: 2, s: 20 },
      ],
      { ...xy, size: { field: "s" } },
      {
        size: {
          type: "binned",
          parse: "iso",
          parseFailure: "censor",
          breaks: ["2024-02-01", "2024-01-01"],
        },
      },
    ),
    expectedValid: false,
    expectedErrorCodes: ["scale-binned-breaks"],
  },
  {
    name: "style-numeric does not default monthDay to md",
    spec: singleLayer(
      [
        { x: 1, y: 1, s: "04-01" },
        { x: 2, y: 2, s: "05-01" },
      ],
      { ...xy, size: { field: "s" } },
      { size: { type: "sequential", temporalKind: "monthDay" } },
    ),
    expectedValid: false,
  },
];

describe("scale-temporal spec vs core runtime parity matrix", () => {
  for (const testCase of CASES) {
    it(testCase.name, () => {
      const validation = validate(testCase.spec, {});
      expect(validation.ok).toBe(testCase.expectedValid);
      if (testCase.expectedNoTypeMismatch === true && !validation.ok) {
        expect(validation.errors.some((e) => e.code === "scale-type-mismatch")).toBe(false);
      }
      if (testCase.expectedErrorCodes !== undefined && !validation.ok) {
        expect(validation.errors.map((e) => e.code)).toEqual([...testCase.expectedErrorCodes]);
      }

      if (testCase.expectedValid) {
        expect(() => runPipeline(fromAny(testCase.spec), viewport)).not.toThrow();
      } else {
        let threw = false;
        try {
          runPipeline(fromAny(testCase.spec), viewport);
        } catch (error) {
          threw = true;
          if (testCase.expectedErrorCodes !== undefined) {
            expect(error).toBeInstanceOf(SpecValidationError);
            expect((error as SpecValidationError).errors.map((e) => e.code)).toEqual([
              ...testCase.expectedErrorCodes,
            ]);
          }
        }
        expect(threw).toBe(true);
      }
    });
  }

  it("rejects all-invalid censored position column when neither valid samples nor explicit bounds exist", () => {
    // trainContinuous falls back to a unit [0, 1] window when extent is empty, so
    // tier-2 validation guards this stricter contract explicitly.
    const result = validate(
      singleLayer(
        [
          { x: "not-a-date", y: 1 },
          { x: "also-bad", y: 2 },
        ],
        xy,
        { x: { type: "time", parse: "dmy", parseFailure: "censor" } },
      ),
      {},
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.code)).toEqual(["scale-type-mismatch"]);
    }
  });
});
