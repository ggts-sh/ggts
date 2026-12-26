/**
 * Polyfill-free ISO/UTC parser, shared constants/rules, and timezone cache
 * invalidation tests for `@ggts-sh/spec/temporal-core`.
 */
import { describe, expect, it, spyOn } from "bun:test";

import {
  MONTH_DAY_REFERENCE_YEAR,
  UTC_TIMEZONE_ALIASES,
  isLeapYear,
  kindReducesFullValue,
  timezoneValidationFailure,
} from "../src/temporal-parse-core.ts";
import { isoEpochMs, parseIsoUtc } from "../src/temporal-parse.ts";

describe("timezoneValidationFailure (implementation swap invalidation)", () => {
  it("invalidates cached zone validity when globalThis.Temporal swaps", () => {
    const native = Object.getOwnPropertyDescriptor(globalThis, "Temporal");
    const zone = "Test/Swap_Zone";
    const rejecting = {
      ZonedDateTime: {
        from() {
          throw new RangeError("unsupported zone");
        },
      },
    };
    const accepting = {
      ZonedDateTime: {
        from() {
          return {};
        },
      },
    };
    try {
      Object.defineProperty(globalThis, "Temporal", { value: rejecting, configurable: true });
      expect(timezoneValidationFailure(zone)).toMatchObject({
        ok: false,
        reason: `invalid or unsupported timezone "${zone}"`,
      });
      Object.defineProperty(globalThis, "Temporal", { value: accepting, configurable: true });
      expect(timezoneValidationFailure(zone)).toBeNull();
      Object.defineProperty(globalThis, "Temporal", { value: rejecting, configurable: true });
      expect(timezoneValidationFailure(zone)).toMatchObject({
        ok: false,
        reason: `invalid or unsupported timezone "${zone}"`,
      });
    } finally {
      if (native === undefined) Reflect.deleteProperty(globalThis, "Temporal");
      else Object.defineProperty(globalThis, "Temporal", native);
    }
  });
});

describe("parseIsoUtc (polyfill-free fast-reject ISO/UTC parser)", () => {
  it("parses date, datetime, fraction, and offset forms with exact kind and precision", () => {
    expect(parseIsoUtc("2024-03-05")).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 2, 5),
      kind: "date",
      precision: "date",
    });
    expect(parseIsoUtc("2024-03-05 06:07")).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 2, 5, 6, 7),
      kind: "datetime",
      precision: "minute",
    });
    expect(parseIsoUtc("2024-03-05T06:07+02:00")).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 2, 5, 6, 7) - 2 * 3_600_000,
      kind: "datetime",
      precision: "minute",
    });
    expect(parseIsoUtc("2024-03-05T06:07:08")).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 2, 5, 6, 7, 8),
      kind: "datetime",
      precision: "second",
    });
    expect(parseIsoUtc("2024-03-05T06:07:08.5")).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 2, 5, 6, 7, 8, 500),
      kind: "datetime",
      precision: "millisecond",
    });
    expect(parseIsoUtc("2024-03-05T06:07:08.12")).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 2, 5, 6, 7, 8, 120),
      kind: "datetime",
      precision: "millisecond",
    });
    expect(parseIsoUtc("2024-03-05T06:07:08.123456789")).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 2, 5, 6, 7, 8, 123),
      kind: "datetime",
      precision: "millisecond",
    });
    expect(parseIsoUtc("2024-03-05T06:07:08Z")).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 2, 5, 6, 7, 8),
      kind: "datetime",
      precision: "second",
    });
    expect(parseIsoUtc("2024-03-05T06:07:08+02:00")).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 2, 5, 6, 7, 8) - 2 * 3_600_000,
      kind: "datetime",
      precision: "second",
    });
    expect(parseIsoUtc("2024-03-05T06:07:08-0230")).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 2, 5, 6, 7, 8) + 2.5 * 3_600_000,
      kind: "datetime",
      precision: "second",
    });
    expect(parseIsoUtc("0099-01-01")).toEqual({
      ok: true,
      epochMs: new Date(0).setUTCFullYear(99, 0, 1),
      kind: "date",
      precision: "date",
    });
  });

  it("rejects out-of-range fields, invalid leap days, and non-ISO strings", () => {
    for (const invalid of [
      "2024-13-01",
      "2024-02-30",
      "2024-03-05T24:00",
      "2024-03-05T06:60",
      "2024-03-05T06:07:08+25:00",
      "2024-03-05T06:07:08+02:60",
      "2024-03-05T06:07:08.",
      "2024-03-05T06:07:08.1234567890",
      "2024-03-05x06:07",
      "not a date",
      "2024/03/05",
      "1900-02-29",
      "2023-02-29",
      "2024-04-31",
    ]) {
      expect(parseIsoUtc(invalid).ok, invalid).toBe(false);
      expect(isoEpochMs(invalid), invalid).toBeUndefined();
    }
    expect(parseIsoUtc("2024-02-29T12:34+25:00")).toEqual({
      ok: false,
      reason: "invalid UTC offset",
    });
    expect(isoEpochMs("2024-03-05T06:07:08.123456789")).toBe(Date.UTC(2024, 2, 5, 6, 7, 8, 123));
    expect(parseIsoUtc("0000-02-29")).toEqual({
      ok: true,
      epochMs: new Date(0).setUTCFullYear(0, 1, 29),
      kind: "date",
      precision: "date",
    });
    expect(parseIsoUtc("2000-02-29")).toEqual({
      ok: true,
      epochMs: Date.UTC(2000, 1, 29),
      kind: "date",
      precision: "date",
    });
  });

  it("rejects short and non-digit-leading strings without regex or Date work", () => {
    const exec = spyOn(RegExp.prototype, "exec");
    const utc = spyOn(Date, "UTC");
    const setters = spyOn(Date.prototype, "setUTCFullYear");
    try {
      for (const value of ["s0", "s12", "abc", "2024", "2024-03", "x2024-03-05", ""]) {
        expect(parseIsoUtc(value).ok, value).toBe(false);
      }
      expect(exec).not.toHaveBeenCalled();
      expect(utc).not.toHaveBeenCalled();
      expect(setters).not.toHaveBeenCalled();
    } finally {
      exec.mockRestore();
      utc.mockRestore();
      setters.mockRestore();
    }
  });

  it("uses integer calendar validation with no Date allocations", () => {
    const OriginalDate = globalThis.Date;
    const setters = spyOn(OriginalDate.prototype, "setUTCFullYear");
    let constructed = 0;
    const GuardedDate = new Proxy(OriginalDate, {
      construct(target, args, newTarget) {
        constructed += 1;
        return Reflect.construct(target, args, newTarget) as Date;
      },
    });
    globalThis.Date = GuardedDate;
    try {
      expect(parseIsoUtc("2024-03-10T01:02:03")).toEqual({
        ok: true,
        epochMs: OriginalDate.UTC(2024, 2, 10, 1, 2, 3),
        kind: "datetime",
        precision: "second",
      });
      expect(parseIsoUtc("2024-02-29").ok).toBe(true);
      expect(parseIsoUtc("2023-02-29").ok).toBe(false);
      expect(constructed).toBe(0);
      expect(setters).not.toHaveBeenCalled();
    } finally {
      globalThis.Date = OriginalDate;
      setters.mockRestore();
    }
  });

  it("works when globalThis.Temporal is absent", () => {
    const native = Object.getOwnPropertyDescriptor(globalThis, "Temporal");
    Reflect.deleteProperty(globalThis, "Temporal");
    try {
      expect(parseIsoUtc("2024-03-05T06:07:08.5Z")).toEqual({
        ok: true,
        epochMs: Date.UTC(2024, 2, 5, 6, 7, 8, 500),
        kind: "datetime",
        precision: "millisecond",
      });
    } finally {
      if (native !== undefined) Object.defineProperty(globalThis, "Temporal", native);
    }
  });
});

describe("shared temporal constants and rules", () => {
  it("exports MONTH_DAY_REFERENCE_YEAR, UTC_TIMEZONE_ALIASES, isLeapYear, and kindReducesFullValue", () => {
    expect(MONTH_DAY_REFERENCE_YEAR).toBe(2000);
    expect([...UTC_TIMEZONE_ALIASES]).toEqual(["UTC", "Etc/UTC", "Z"]);
    expect(isLeapYear(0)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2023)).toBe(false);
    expect(kindReducesFullValue("time")).toBe(true);
    expect(kindReducesFullValue("monthDay")).toBe(true);
    expect(kindReducesFullValue("date")).toBe(false);
    expect(kindReducesFullValue("datetime")).toBe(false);
    expect(kindReducesFullValue()).toBe(false);
  });
});
