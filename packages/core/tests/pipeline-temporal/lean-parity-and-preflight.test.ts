/**
 * Lean temporal parity across table, detached position, and color/style value
 * views, detached single-pass coercion, runtime-generation invalidation, and
 * canonical preflight request keys.
 */
import { afterAll, beforeAll, describe, expect, it } from "bun:test";

import { fromPartial } from "@total-typescript/shoehorn";

import { installTemporal } from "../../src/install-temporal.ts";
import { resolveColorValueView } from "../../src/pipeline/scale-color-values.ts";
import { resolveNumericStyleValueView } from "../../src/pipeline/scale-style-values.ts";
import {
  AUTO_POSITION_CONVERSION,
  positionValuesToNumeric,
  type PositionConversionContext,
} from "../../src/pipeline/temporal-position.ts";
import { preflightTemporalBindings } from "../../src/pipeline/temporal-preflight.ts";
import type { LayerBinding } from "../../src/pipeline/types.ts";
import { ColumnTable, type CellValue } from "../../src/table.ts";
import {
  getTemporalRuntime,
  installTemporalRuntime,
  resetTemporalRuntimeForTests,
  temporalRuntimeGeneration,
  type TemporalRuntime,
} from "../../src/temporal-runtime.ts";

describe("lean classification parity across table, position, color, and style", () => {
  beforeAll(() => {
    resetTemporalRuntimeForTests();
    expect(getTemporalRuntime()).toBeNull();
  });

  afterAll(() => {
    installTemporal();
    expect(getTemporalRuntime()).not.toBeNull();
  });

  const cases: {
    name: string;
    values: CellValue[];
    status: "temporal" | "nominal";
    kind: "date" | "datetime" | null;
    precision: "date" | "minute" | "second" | "millisecond" | null;
  }[] = [
    {
      name: "pure ISO dates",
      values: ["2024-01-01", "2024-01-02"],
      status: "temporal",
      kind: "date",
      precision: "date",
    },
    {
      name: "ISO minutes",
      values: ["2024-01-01", "2024-01-02T12:30"],
      status: "temporal",
      kind: "datetime",
      precision: "minute",
    },
    {
      name: "ISO milliseconds",
      values: ["2024-01-01T12:30:45", "2024-01-02T12:30:45.125Z"],
      status: "temporal",
      kind: "datetime",
      precision: "millisecond",
    },
    {
      name: "pure Date values",
      values: [new Date("2024-01-01T00:00:00Z"), new Date("2024-01-02T03:04:05.678Z")],
      status: "temporal",
      kind: "datetime",
      precision: "millisecond",
    },
    {
      name: "mixed Date and ISO strings",
      values: [new Date("2024-01-01T00:00:00.250Z"), "2024-01-02"],
      status: "temporal",
      kind: "datetime",
      precision: "millisecond",
    },
    {
      name: "numeric strings",
      values: ["1", "2", "3"],
      status: "nominal",
      kind: null,
      precision: null,
    },
    {
      name: "mixed ISO and invalid string",
      values: ["2024-01-01", "bad"],
      status: "nominal",
      kind: null,
      precision: null,
    },
    {
      name: "pure numbers",
      values: [1, 2, 3],
      status: "nominal",
      kind: null,
      precision: null,
    },
    {
      name: "pure labels",
      values: ["a", "b", "c"],
      status: "nominal",
      kind: null,
      precision: null,
    },
  ];

  for (const testCase of cases) {
    it(`agrees for ${testCase.name}`, () => {
      const table = ColumnTable.fromColumns({ v: testCase.values });
      const tableDecision = table.parsed("v").decision;
      const positionDecision = positionValuesToNumeric(
        testCase.values,
        AUTO_POSITION_CONVERSION,
      ).decision;

      expect(tableDecision.status).toBe(testCase.status);
      expect(tableDecision.kind).toBe(testCase.kind);
      expect(tableDecision.precision).toBe(testCase.precision);
      expect(positionDecision.status).toBe(testCase.status);
      expect(positionDecision.kind).toBe(testCase.kind);
      expect(positionDecision.precision).toBe(testCase.precision);
      expect(positionDecision.parserKey).toBe(tableDecision.parserKey);

      const colorView = resolveColorValueView({
        name: "color",
        values: testCase.values,
        config: testCase.status === "temporal" ? { timezone: "UTC" } : undefined,
        warnings: [],
      });
      const styleView = resolveNumericStyleValueView({
        aesthetic: "size",
        values: testCase.values,
        config: testCase.status === "temporal" ? { timezone: "UTC" } : undefined,
        warnings: [],
      });
      expect(colorView.temporalKind).toBe(testCase.kind);
      expect(styleView.temporalKind).toBe(testCase.kind);
    });
  }

  it("coerces detached non-temporal and forcedNonTemporal arrays in one pass", () => {
    const casesToCheck: { raw: CellValue[]; conversion: PositionConversionContext }[] = [
      { raw: [1, 2, 3, 4], conversion: AUTO_POSITION_CONVERSION },
      { raw: ["1", "2.5", "3"], conversion: AUTO_POSITION_CONVERSION },
      { raw: ["2024-01-01", "bad"], conversion: AUTO_POSITION_CONVERSION },
      {
        raw: [1, "2.5", null],
        conversion: {
          ...AUTO_POSITION_CONVERSION,
          forcedNonTemporal: true,
          options: { inferTemporal: false },
        },
      },
    ];
    for (const { raw, conversion } of casesToCheck) {
      let reads = 0;
      const proxy = new Proxy(raw, {
        get(target, prop, receiver) {
          if (typeof prop === "string" && /^\d+$/.test(prop)) reads++;
          return Reflect.get(target, prop, receiver) as unknown;
        },
      });
      positionValuesToNumeric(proxy, conversion);
      expect(reads).toBe(raw.length);
    }
  });

  it("rejects explicit non-auto parsers on detached values without the full runtime", () => {
    expect(() =>
      positionValuesToNumeric(["2024-01-01"], {
        ...AUTO_POSITION_CONVERSION,
        parser: "ymd",
      }),
    ).toThrow(/requires @ggts-sh\/core/i);
  });

  it("rejects non-UTC timezones consistently across table and detached lean paths", () => {
    const values = ["2024-01-01T12:00:00", "2024-01-02T12:00:00"];
    expect(() =>
      ColumnTable.fromColumns({ at: values }).parsed("at", "auto", {
        timezone: "America/New_York",
      }),
    ).toThrow(/requires @ggts-sh\/core/i);
    expect(() =>
      positionValuesToNumeric(values, {
        ...AUTO_POSITION_CONVERSION,
        options: { timezone: "America/New_York" },
      }),
    ).toThrow(/requires @ggts-sh\/core/i);
  });
});

describe("temporal runtime replacement invalidates ColumnTable caches", () => {
  afterAll(() => {
    resetTemporalRuntimeForTests();
    installTemporal();
  });

  function stubRuntime(offsetMs: number): TemporalRuntime {
    return {
      parseColumn: (raw) => {
        const semantic = Float64Array.from(raw, (_, index) => index + offsetMs);
        const valid = new Uint8Array(raw.length).fill(1);
        return {
          decision: {
            status: "temporal",
            parser: "iso",
            parserKey: `stub:${offsetMs}`,
            kind: "date",
            precision: "date",
            evidence: [],
            nonNullCount: raw.length,
            validatedCount: raw.length,
            failedCount: 0,
            candidates: ["iso"],
          },
          semantic,
          valid,
          kind: "date",
          precision: "date",
        };
      },
      planAxis: () => {
        throw new Error("unused");
      },
      parserKey: (parser) => `stub:${typeof parser === "string" ? parser : "obj"}`,
      compileLabelFormat: () => String,
    };
  }

  it("increments runtimeGeneration when replacing one non-null runtime with another", () => {
    const runtimeA = stubRuntime(100);
    const runtimeB = stubRuntime(200);
    const table = ColumnTable.fromColumns({ x: ["2024-01-01"] });

    installTemporalRuntime(runtimeA);
    const genA = temporalRuntimeGeneration();
    expect(table.parsed("x").semantic[0]).toBe(100);

    // Same reference is idempotent.
    installTemporalRuntime(runtimeA);
    expect(temporalRuntimeGeneration()).toBe(genA);

    // Distinct non-null runtime bumps generation and invalidates cached views.
    installTemporalRuntime(runtimeB);
    expect(temporalRuntimeGeneration()).toBeGreaterThan(genA);
    expect(table.parsed("x").semantic[0]).toBe(200);
  });
});

describe("preflight canonical parser request keys", () => {
  function isoBinding(index: number, options: PositionConversionContext["options"]): LayerBinding {
    return fromPartial<LayerBinding>({
      index,
      sourceId: 0,
      layer: { geom: "point" },
      xField: "x",
      xminField: null,
      xmaxField: null,
      xendField: null,
      yField: null,
      yminField: null,
      ymaxField: null,
      yendField: null,
      xConversion: {
        ...AUTO_POSITION_CONVERSION,
        parser: "iso",
        sourceParser: "iso",
        options,
        requestedTime: true,
      },
      yConversion: AUTO_POSITION_CONVERSION,
    });
  }

  it("treats reordered options as one common conversion without layerTables", () => {
    const table = ColumnTable.fromColumns({ x: ["2024-01-01", "2024-01-02"] });
    const bindings = [
      isoBinding(0, { timezone: "UTC", disambiguation: "reject" }),
      isoBinding(1, { disambiguation: "reject", timezone: "UTC" }),
    ];

    const result = preflightTemporalBindings({
      table,
      bindings,
      warnings: [],
      advisories: [],
      conversions: { x: AUTO_POSITION_CONVERSION, y: AUTO_POSITION_CONVERSION },
    });

    expect(result.xConversion.parser).toBe("iso");
    expect(result.xConversion.options).toEqual({ timezone: "UTC", disambiguation: "reject" });
  });
});
