/**
 * Advisory emitted when auto-detected ISO dates or date-like string columns
 * render without the temporal runtime (#2389).
 */
import { afterAll, beforeAll, describe, expect, it } from "bun:test";

import { aes, gg } from "@ggts-sh/spec";

import { installTemporal } from "../../src/install-temporal.ts";
import { runPipeline } from "../../src/pipeline.ts";
import { registerBasic } from "../../src/register.ts";
import { getTemporalRuntime, resetTemporalRuntimeForTests } from "../../src/temporal-runtime.ts";
import { size } from "./fixtures.ts";

describe("temporal-runtime-missing advisory (#2389)", () => {
  beforeAll(() => {
    registerBasic();
    resetTemporalRuntimeForTests();
    expect(getTemporalRuntime()).toBeNull();
  });

  afterAll(() => {
    installTemporal();
    expect(getTemporalRuntime()).not.toBeNull();
  });

  it("emits temporal-runtime-missing naming installTemporal() for lean ISO date columns", () => {
    const model = runPipeline(
      gg(
        [
          { x: "2026-03-04", y: 10 },
          { x: "2026-03-10", y: 15 },
          { x: "2026-03-18", y: 12 },
        ],
        aes({ x: "x", y: "y" }),
      )
        .geomLine()
        .spec(),
      size,
    );
    const advisory = model.advisories.find((entry) => entry.code === "temporal-runtime-missing");
    expect(advisory).toBeDefined();
    expect(advisory?.path).toBe("scales.x");
    expect(advisory?.howToOverride).toContain("installTemporal()");
    expect(model.scaleDiagnostics.some((entry) => entry.code === "temporal-runtime-missing")).toBe(
      true,
    );
  });

  it("emits temporal-runtime-missing naming installTemporal() for native Date columns", () => {
    const model = runPipeline(
      gg(
        [
          { x: new Date("2026-03-04T00:00:00Z"), y: 10 },
          { x: new Date("2026-03-10T00:00:00Z"), y: 15 },
        ],
        aes({ x: "x", y: "y" }),
      )
        .geomLine()
        .spec(),
      size,
    );
    const advisory = model.advisories.find((entry) => entry.code === "temporal-runtime-missing");
    expect(advisory).toBeDefined();
    expect(advisory?.howToOverride).toContain("installTemporal()");
  });

  it.each([
    ["years", ["1835", "1900", "2026"]],
    ["quarters", ["2026-Q1", "2026-Q3"]],
    ["year-month", ["2026-03", "2026-04"]],
    ["month-year", ["03/2026", "04/2026"]],
    ["ordered dates", ["23/04/2024", "24/04/2024"]],
  ])(
    "emits temporal-runtime-missing naming installTemporal() for unparsed %s",
    (_label, values) => {
      const model = runPipeline(
        gg(
          values.map((x, index) => ({ x, y: index + 1 })),
          aes({ x: "x", y: "y" }),
        )
          .geomLine()
          .spec(),
        size,
      );
      expect(model.scales.x.type).toBe("band");
      const advisory = model.advisories.find((entry) => entry.code === "temporal-runtime-missing");
      expect(advisory).toBeDefined();
      expect(advisory?.path).toBe("scales.x");
      expect(advisory?.howToOverride).toContain("installTemporal()");
    },
  );

  it.each([
    ["categories", ["a", "b", "c"]],
    ["numeric years", [1835, 1900, 2026]],
    ["mixed year and text", ["1835", "bad"]],
    ["mixed iso and text", ["2026-03-04", "bad"]],
    ["invalid iso dash date", ["2024-99-99", "2024-99-98"]],
    ["invalid slash date", ["2024/99/99", "2024/99/98"]],
    ["impossible calendar date", ["2024/02/30", "2024/02/28"]],
    ["invalid time bounds", ["2024/03/04 99:99", "2024/03/05 25:60"]],
    ["mixed date orders", ["2026/03/04", "04/03/2026"]],
    ["mixed date and datetime", ["23/04/2024", "24/04/2024 10:30"]],
    ["single-digit dash date mixed with slash date", ["2024-3-4", "23/04/2024"]],
  ])("does not emit temporal-runtime-missing for %s", (_label, values) => {
    const model = runPipeline(
      gg(
        values.map((x, index) => ({ x, y: index + 1 })),
        aes({ x: "x", y: "y" }),
      )
        .geomLine()
        .spec(),
      size,
    );
    expect(model.advisories.some((entry) => entry.code === "temporal-runtime-missing")).toBe(false);
  });

  it("recommends the matching datetime or time scale component", () => {
    const isoDatetime = runPipeline(
      gg(
        [
          { x: "2026-03-04T09:30:00Z", y: 1 },
          { x: "2026-03-05T09:30:00Z", y: 2 },
        ],
        aes({ x: "x", y: "y" }),
      )
        .geomLine()
        .spec(),
      size,
    );
    expect(
      isoDatetime.advisories.find((entry) => entry.code === "temporal-runtime-missing")
        ?.howToOverride,
    ).toContain("<ScaleXDatetime />");

    const orderedDatetime = runPipeline(
      gg(
        [
          { x: "23/04/2024 10:30", y: 1 },
          { x: "24/04/2024 10:30", y: 2 },
        ],
        aes({ x: "x", y: "y" }),
      )
        .geomLine()
        .spec(),
      size,
    );
    expect(
      orderedDatetime.advisories.find((entry) => entry.code === "temporal-runtime-missing")
        ?.howToOverride,
    ).toContain("<ScaleXDatetime />");

    const timeScale = runPipeline(
      gg(
        [
          { x: "2026-03-04T09:30:00Z", y: 1 },
          { x: "2026-03-05T09:30:00Z", y: 2 },
        ],
        aes({ x: "x", y: "y" }),
      )
        .geomLine()
        .scaleXTime()
        .spec(),
      size,
    );
    expect(
      timeScale.advisories.find((entry) => entry.code === "temporal-runtime-missing")
        ?.howToOverride,
    ).toContain("<ScaleXTime />");
  });

  it("notes ambiguity and parse option for ambiguous ordered dates", () => {
    const model = runPipeline(
      gg(
        [
          { x: "03/04/2024", y: 1 },
          { x: "04/05/2024", y: 2 },
        ],
        aes({ x: "x", y: "y" }),
      )
        .geomLine()
        .spec(),
      size,
    );
    const advisory = model.advisories.find((entry) => entry.code === "temporal-runtime-missing");
    expect(advisory?.chosen).toContain("ambiguous");
    expect(advisory?.howToOverride).toContain("installTemporal()");
    expect(advisory?.howToOverride).toContain("parse");
  });

  it("names installTemporal() when scaleXDate() fails on unparsed date-like strings without runtime", () => {
    expect(() =>
      runPipeline(
        gg(
          [
            { x: "1835", y: 1 },
            { x: "2026", y: 2 },
          ],
          aes({ x: "x", y: "y" }),
        )
          .geomLine()
          .scaleXDate()
          .spec(),
        size,
      ),
    ).toThrow(/installTemporal\(\)/);
  });

  it("does not emit temporal-runtime-missing when scaleXDiscrete is explicit", () => {
    const model = runPipeline(
      gg(
        [
          { x: "1835", y: 12 },
          { x: "1900", y: 19 },
          { x: "2026", y: 31 },
        ],
        aes({ x: "x", y: "y" }),
      )
        .geomLine()
        .scaleXDiscrete()
        .spec(),
      size,
    );
    expect(model.advisories.some((entry) => entry.code === "temporal-runtime-missing")).toBe(false);
  });

  it("does not emit temporal-runtime-missing after installTemporal()", () => {
    installTemporal();
    try {
      for (const values of [
        ["2026-03-04", "2026-03-10", "2026-03-18"],
        ["1835", "1900", "2026"],
        ["2026-Q1", "2026-Q3"],
      ]) {
        const model = runPipeline(
          gg(
            values.map((x, index) => ({ x, y: index + 1 })),
            aes({ x: "x", y: "y" }),
          )
            .geomLine()
            .spec(),
          size,
        );
        expect(model.advisories.some((entry) => entry.code === "temporal-runtime-missing")).toBe(
          false,
        );
      }
    } finally {
      resetTemporalRuntimeForTests();
    }
  });
});
