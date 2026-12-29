/**
 * Parity tests for the built-in Intl.DateTimeFormat Temporal fallback
 * (`packages/spec/src/temporal-polyfill.ts`) against `temporal-polyfill`.
 */
import { describe, expect, it } from "bun:test";
import { Temporal as PolyfillTemporal } from "temporal-polyfill/implementation";

import { structuralGateErrors } from "../src/structural-gate.ts";
import { temporalImplementation } from "../src/temporal-parse-core.ts";
import { ensureTemporalPolyfill } from "../src/temporal-polyfill.ts";
import { temporalIntervalTicks } from "../src/temporal-ticks.ts";
import { parseTemporal } from "../src/temporal.ts";

describe("Intl Temporal fallback parity against temporal-polyfill", () => {
  it("matches temporal-polyfill across DST transitions, sub-minute offsets, skipped days, year 0, and ticks when globalThis.Temporal is absent", () => {
    const native = Object.getOwnPropertyDescriptor(globalThis, "Temporal");
    ensureTemporalPolyfill();
    Reflect.deleteProperty(globalThis, "Temporal");
    try {
      const impl = temporalImplementation();
      expect(impl).not.toBe(PolyfillTemporal);

      const cases: readonly [string, string][] = [
        ["America/New_York", "2024-03-10T02:30:00"],
        ["America/New_York", "2024-11-03T01:30:00"],
        ["America/Recife", "2000-10-08T00:30:00"],
        ["Pacific/Apia", "2011-12-30T12:00:00"],
        ["Australia/Lord_Howe", "2024-10-06T02:15:00"],
        ["Australia/Lord_Howe", "2024-04-07T01:45:00"],
        ["Europe/Amsterdam", "1937-06-25T12:00:00"],
        ["Europe/Amsterdam", "1937-07-01T00:00:10"],
        ["Europe/Amsterdam", "0000-01-01T12:00:00"],
        ["Europe/Amsterdam", "0001-01-01T12:00:00"],
        ["+05:30", "2024-06-15T10:20:30.456"],
        ["-0400", "2024-06-15T10:20:30"],
      ];
      for (const [timezone, local] of cases) {
        for (const disambiguation of ["reject", "compatible", "earlier", "later"] as const) {
          let expected: number | "ERR" = "ERR";
          try {
            expected = PolyfillTemporal.PlainDateTime.from(local).toZonedDateTime(timezone, {
              disambiguation,
            }).epochMilliseconds;
          } catch {}
          const actual = parseTemporal(local, "iso", { timezone, disambiguation });
          if (expected === "ERR") {
            expect(actual.ok, `${timezone} ${local} ${disambiguation}`).toBe(false);
          } else {
            expect(actual, `${timezone} ${local} ${disambiguation}`).toMatchObject({
              ok: true,
              epochMs: expected,
            });
          }
        }
      }

      // Raw ZonedDateTime.from rejects non-IANA/invalid offsets identically to Temporal.
      for (const badZone of ["Not/A_Zone", "", "Z", "+05:30:00", "+25:00"]) {
        expect(() =>
          impl.ZonedDateTime.from({ timeZone: badZone, year: 2000, month: 1, day: 1, hour: 12 }),
        ).toThrow();
      }

      // Instant bounds, -00:00 sign, and PlainDateTime validation / constraining.
      expect(
        Object.is(
          impl.Instant.fromEpochMilliseconds(0).toZonedDateTimeISO("-00:00").offsetNanoseconds,
          0,
        ),
      ).toBe(true);
      expect(() => impl.Instant.fromEpochMilliseconds(8_640_000_000_000_001)).toThrow(RangeError);
      expect(
        impl.Instant.fromEpochMilliseconds(8_640_000_000_000_000).toZonedDateTimeISO("UTC")
          .offsetNanoseconds,
      ).toBe(0);
      expect(() => impl.PlainDateTime.from("2024-02-30T12:00:00")).toThrow(RangeError);
      expect(impl.PlainDateTime.from({ year: 2024, month: 2, day: 30 }).day).toBe(29);
      expect(impl.PlainDateTime.from("+002024-01-01T12:00:00").year).toBe(2024);

      // Direct structuralGateErrors honors full named/zoned/period parsers once ensureTemporalPolyfill ran.
      expect(
        structuralGateErrors({
          scales: {
            size: { type: "binned", parse: "ymd", breaks: ["2024/01/01", "2024/06/01"] },
            alpha: {
              type: "binned",
              parse: "iso",
              timezone: "America/New_York",
              breaks: ["2024-01-01T00:00:00", "2024-06-01T00:00:00"],
            },
            linewidth: { type: "binned", temporalKind: "date", breaks: ["2024-Q1", "2024-Q2"] },
          },
        }),
      ).toEqual([]);

      // Calendar tick alignment across DST spring-forward and fall-back matches PolyfillTemporal.
      const tickRanges: readonly [
        string,
        string,
        "6 hours" | "1 day" | "1 week" | "1 month" | "1 year",
      ][] = [
        ["2024-03-08T00:00:00Z", "2024-03-13T00:00:00Z", "6 hours"],
        ["2024-03-08T00:00:00Z", "2024-03-13T00:00:00Z", "1 day"],
        ["2024-11-01T00:00:00Z", "2024-11-06T00:00:00Z", "6 hours"],
        ["2024-11-01T00:00:00Z", "2024-11-06T00:00:00Z", "1 day"],
        ["2024-03-01T00:00:00Z", "2024-04-01T00:00:00Z", "1 week"],
        ["2024-03-08T00:00:00Z", "2024-08-01T00:00:00Z", "1 month"],
        ["2024-03-08T00:00:00Z", "2027-01-02T00:00:00Z", "1 year"],
      ];
      for (const [startIso, endIso, interval] of tickRanges) {
        const min = Date.parse(startIso);
        const max = Date.parse(endIso);
        const intlTicks = temporalIntervalTicks(min, max, interval, {
          kind: "datetime",
          timezone: "America/New_York",
        });
        let polyTicks: number[];
        Object.defineProperty(globalThis, "Temporal", {
          value: PolyfillTemporal,
          configurable: true,
        });
        try {
          polyTicks = temporalIntervalTicks(min, max, interval, {
            kind: "datetime",
            timezone: "America/New_York",
          });
        } finally {
          Reflect.deleteProperty(globalThis, "Temporal");
        }
        expect(intlTicks, `${startIso} ${interval}`).toEqual(polyTicks);
      }
    } finally {
      if (native !== undefined) Object.defineProperty(globalThis, "Temporal", native);
    }
  });
});
