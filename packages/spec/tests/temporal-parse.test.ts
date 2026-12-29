/**
 * Value-level temporal parsing characterization (named engines + dispatcher).
 * Exact format: temporal-parse-format.test.ts.
 * Column inference: temporal-column.test.ts. Authoring helpers: temporal-helpers.test.ts.
 */
import { describe, expect, it, spyOn } from "bun:test";

// The main entry of the package gives the native Temporal when there is one.
import { Temporal as PolyfillTemporal } from "temporal-polyfill/implementation";

import { temporalImplementation, timezoneValidationFailure } from "../src/temporal-parse-core.ts";
import { ensureTemporalPolyfill } from "../src/temporal-polyfill.ts";
import { temporalIntervalTicks } from "../src/temporal-ticks.ts";
import { parseTemporal, parseTemporalColumn } from "../src/temporal.ts";

describe("strict temporal parsing", () => {
  it("rejects blank strings for explicit epoch parsers", () => {
    for (const value of ["", " ", "\t", "\n"] as const) {
      expect(parseTemporal(value, { epoch: "seconds" })).toMatchObject({ ok: false });
      expect(parseTemporal(value, { epoch: "milliseconds" })).toMatchObject({ ok: false });
    }
  });

  it("accepts Gregorian leap dates and rejects calendar overflow", () => {
    expect(parseTemporal("2000-02-29", "iso")).toMatchObject({
      ok: true,
      kind: "date",
      precision: "date",
    });
    expect(parseTemporal("1900-02-29", "iso")).toMatchObject({ ok: false });
    expect(parseTemporal("2024-02-30", "iso")).toMatchObject({ ok: false });
    expect(parseTemporal("2024-13-01", "iso")).toMatchObject({ ok: false });
  });

  it.each(["0000-02-29", "0000-03-01", "0099-12-31", "0100-01-01", "1970-01-01", "9999-12-31"])(
    "reads the year of %s as it stands",
    (date) => {
      const expected = new Date(0);
      const [year, month, day] = date.split("-").map(Number) as [number, number, number];
      expected.setUTCFullYear(year, month - 1, day);
      expect(parseTemporal(date, "iso")).toMatchObject({ ok: true, epochMs: expected.getTime() });
    },
  );

  it("accepts exactly the documented ISO forms", () => {
    const time = Date.UTC(2024, 1, 29, 12, 34);
    const forms: [string, number, string][] = [
      ["2024-02-29", Date.UTC(2024, 1, 29), "date"],
      ["0001-01-01", new Date("0001-01-01").getTime(), "date"],
      ["2024-02-29T12:34", time, "minute"],
      ["2024-02-29 12:34Z", time, "minute"],
      ["2024-02-29T12:34:56", time + 56_000, "second"],
      ["2024-02-29T12:34:56+0230", time + 56_000 - 9_000_000, "second"],
      ["2024-02-29T12:34-02:30", time + 9_000_000, "minute"],
      ["2024-02-29T12:34:56.7", time + 56_700, "millisecond"],
      ["2024-02-29T12:34:56.78Z", time + 56_780, "millisecond"],
      ["2024-02-29 12:34:56.789123456+00:00", time + 56_789, "millisecond"],
    ];
    for (const [text, epochMs, precision] of forms)
      expect({ text, ...parseTemporal(text, "iso") }).toEqual({
        text,
        ok: true,
        epochMs,
        kind: precision === "date" ? "date" : "datetime",
        precision: precision as "date",
      });
    const strict = "expected strict ISO YYYY-MM-DD with an optional time and offset";
    const rejected = `|2024|2024-2-29|2024/02/29|24-02-29|2024-02-29T|2024-02-29Z
      |2024-02-29T12|2024-02-29T12:3|2024-02-29t12:34|2024-02-29T12.34|2024-02-29T12:34:|2024-02-29T12:34:5
      |2024-02-29T12:34:56.|2024-02-29T12:34:56,7|2024-02-29T12:34:56.1234567890|2024-02-29T12:34.5
      |2024-02-29T12:34:56z|2024-02-29T12:34:56 Z|2024-02-29T12:34:56ZZ|2024-02-29T12:34:56+2
      |2024-02-29T12:34:56+02|2024-02-29T12:34:56+02:3|2024-02-29T12:34:56+02:300|202a-02-29|2024-0 -29
      |+024-02-29|2024-02-29T-1:34|2024-02-29T12:34:5e|-2024-02-29`.split(/\n? *\|/);
    for (const text of rejected)
      expect({ text, ...parseTemporal(text, "iso") }).toEqual({ text, ok: false, reason: strict });
    expect(parseTemporal("2024-02-29T12:34+25:00", "iso")).toEqual({
      ok: false,
      reason: "invalid UTC offset",
    });
  });

  it("reads usual timestamps without a regular expression for each value", () => {
    const texts = Array.from({ length: 50 }, (_, i) => new Date(i * 90_061_001).toISOString());
    const exec = spyOn(RegExp.prototype, "exec");
    try {
      for (const text of texts) {
        expect(parseTemporal(text, "iso")).toMatchObject({ epochMs: Date.parse(text) });
        expect(parseTemporal(text.slice(0, 19), "iso")).toMatchObject({ ok: true });
        expect(parseTemporal(text.slice(0, 10), "iso")).toMatchObject({ ok: true });
      }
      expect(exec.mock.calls.length).toBeLessThan(50);
    } finally {
      exec.mockRestore();
    }
  });

  it("sets no Date object for each value", () => {
    const setters = spyOn(Date.prototype, "setUTCFullYear");
    try {
      expect(parseTemporal("2024-03-10T01:02:03", "iso")).toMatchObject({ ok: true });
      expect(setters).not.toHaveBeenCalled();
    } finally {
      setters.mockRestore();
    }
  });

  it.each(["native", "polyfill"])("builds no %s Temporal object for each local time", (kind) => {
    const native = Object.getOwnPropertyDescriptor(globalThis, "Temporal")!;
    if (kind === "polyfill") {
      ensureTemporalPolyfill();
      Reflect.deleteProperty(globalThis, "Temporal");
    }
    const built = spyOn(temporalImplementation().PlainDateTime, "from");
    try {
      // The clocks change on 12 March, less than a day after the block of the last hours.
      const local = Array.from({ length: 70 * 24 }, (_, hour) => Date.UTC(2023, 0, 1, hour));
      const values = local.map((ms) => new Date(ms).toISOString().slice(0, 19));
      const { semantic } = parseTemporalColumn(values, "iso", { timezone: "America/New_York" });
      expect(Array.from(semantic)).toEqual(local.map((ms) => ms + 5 * 3_600_000));
      // One for each block of 4 days, and all cells of a block near the change.
      expect(built.mock.calls.length).toBeLessThan(18 + 2 * 96);
    } finally {
      built.mockRestore();
      Object.defineProperty(globalThis, "Temporal", native);
    }
  });

  it("keeps the offsets of a zone while another zone is in use", () => {
    const { Instant } = temporalImplementation();
    const instants = spyOn(Instant, "fromEpochMilliseconds");
    try {
      const values = Array.from({ length: 400 }, (_, i) =>
        new Date(Date.UTC(2021, 0, 1, 0, i * 30 * 60)).toISOString().slice(0, 19),
      );
      const parse = () =>
        ["Asia/Tokyo", "Europe/London"].map(
          (timezone) =>
            parseTemporalColumn(values, "iso", { timezone, disambiguation: "compatible" }).semantic,
        );
      const first = parse();
      expect(instants).toHaveBeenCalled();
      instants.mockClear();
      expect(parse()).toEqual(first);
      expect(instants).not.toHaveBeenCalled();
    } finally {
      instants.mockRestore();
    }
  });

  it("sees two changes within a week when a page installs the polyfill as Temporal", () => {
    const native = Object.getOwnPropertyDescriptor(globalThis, "Temporal")!;
    Object.defineProperty(globalThis, "Temporal", { value: PolyfillTemporal, configurable: true });
    try {
      const hours = Array.from({ length: 24 }, (_, hour) => {
        const local = new Date(Date.UTC(2000, 9, 8, hour)).toISOString().slice(0, 19);
        return parseTemporal(local, "iso", { timezone: "America/Recife" });
      });
      // The clocks skip the first hour of 8 October, and go back a week later.
      expect(hours[0]!.ok).toBe(false);
      expect(hours[23]).toMatchObject({ ok: true, epochMs: Date.UTC(2000, 9, 9, 1) });
    } finally {
      Object.defineProperty(globalThis, "Temporal", native);
    }
  });

  it.each([
    ["America/New_York", "2024-03-01"],
    ["America/New_York", "2024-10-25"],
    // Two changes that cancel after 7 days.
    ["America/Recife", "2000-10-01"],
    // The zone skips 30 December 2011.
    ["Pacific/Apia", "2011-12-20"],
    ["Australia/Lord_Howe", "2024-03-30"],
    // An offset with seconds.
    ["Europe/Amsterdam", "1937-06-20"],
  ])("agrees with Temporal for each half hour in %s from %s", (timezone, start) => {
    const { PlainDateTime } = temporalImplementation();
    for (const disambiguation of ["reject", "compatible", "earlier", "later"] as const) {
      for (let step = 0; step < 20 * 48; step++) {
        const local = new Date(Date.parse(start) + step * 1_800_000).toISOString().slice(0, 19);
        let expected: object = { ok: false };
        try {
          const zoned = PlainDateTime.from(local).toZonedDateTime(timezone, {
            disambiguation,
          });
          expected = { ok: true, epochMs: zoned.epochMilliseconds };
        } catch {}
        const actual = parseTemporal(local, "iso", { timezone, disambiguation });
        if (!Bun.deepMatch(expected, actual)) expect([local, actual]).toEqual([local, expected]);
      }
    }
  });

  it("parses timezone-less timestamps as UTC and validates offsets", () => {
    const utc = parseTemporal("2024-03-10T01:02:03.456", "iso");
    expect(utc).toMatchObject({ ok: true, kind: "datetime", precision: "millisecond" });
    if (utc.ok) expect(utc.epochMs).toBe(Date.UTC(2024, 2, 10, 1, 2, 3, 456));

    const offset = parseTemporal("2024-03-10T01:02:03+02:30", "iso");
    expect(offset).toMatchObject({ ok: true });
    if (offset.ok) expect(offset.epochMs).toBe(Date.UTC(2024, 2, 9, 22, 32, 3));

    expect(parseTemporal("2024-03-10T01:02:03+24:00", "iso")).toMatchObject({ ok: false });
    expect(parseTemporal("2024-03-10T24:00:00Z", "iso")).toMatchObject({ ok: false });
  });

  describe("md — month-day without a year", () => {
    // The reference year is 2000 because it is a leap year: Feb 29 has to be
    // representable, and partsToEpoch rejects it in any other year.
    const REFERENCE_YEAR = 2000;

    it("resolves a bare month-day into the reference year", () => {
      expect(parseTemporal("04-05", "md")).toMatchObject({
        ok: true,
        kind: "date",
        precision: "date",
        epochMs: Date.UTC(REFERENCE_YEAR, 3, 5),
      });
    });

    it("accepts the ISO recurring-date spelling and slash separators", () => {
      for (const value of ["--04-05", "04/05", "4-5"] as const) {
        expect(parseTemporal(value, "md")).toMatchObject({
          ok: true,
          epochMs: Date.UTC(REFERENCE_YEAR, 3, 5),
        });
      }
    });

    it("takes the month and day from a full date and discards the year", () => {
      // The whole point of the kind: two observations 1189 years apart that
      // fell on the same calendar day must land on the same instant. The old
      // reference-year column projected day-of-year instead, so 0812-04-01
      // (a leap year) came out as 2 April.
      const ancient = parseTemporal("0812-04-01", "md");
      const modern = parseTemporal("2001-04-01", "md");
      expect(ancient).toMatchObject({ ok: true, epochMs: Date.UTC(REFERENCE_YEAR, 3, 1) });
      expect(modern).toMatchObject({ ok: true, epochMs: Date.UTC(REFERENCE_YEAR, 3, 1) });
    });

    it("keeps 29 February, which is why the reference year is a leap year", () => {
      expect(parseTemporal("02-29", "md")).toMatchObject({
        ok: true,
        epochMs: Date.UTC(REFERENCE_YEAR, 1, 29),
      });
      expect(parseTemporal("1812-02-29", "md")).toMatchObject({
        ok: true,
        epochMs: Date.UTC(REFERENCE_YEAR, 1, 29),
      });
    });

    it("rejects calendar overflow and anything carrying a time", () => {
      for (const value of ["13-01", "02-30", "00-10", "04-00", "04-05T12:00", "2024"] as const) {
        expect(parseTemporal(value, "md")).toMatchObject({ ok: false });
      }
    });
  });

  it("supports period, ordered-date, timestamp, exact-format, and epoch parsers", () => {
    expect(parseTemporal("2024", "year")).toMatchObject({ ok: true, precision: "year" });
    expect(parseTemporal("2024-07", "ym")).toMatchObject({ ok: true, precision: "month" });
    expect(parseTemporal("07-2024", "my")).toMatchObject({ ok: true, precision: "month" });
    expect(parseTemporal("2024-Q3", "yq")).toMatchObject({ ok: true, precision: "quarter" });
    expect(parseTemporal("31/12/2024", "dmy")).toMatchObject({ ok: true });
    expect(parseTemporal("2024.31.12", "ydm")).toMatchObject({ ok: true });
    expect(parseTemporal("12/31/2024 23:59", "mdy_hm")).toMatchObject({
      ok: true,
      precision: "minute",
    });
    expect(parseTemporal("31/12/2024 23:59:58", "dmy_hms")).toMatchObject({
      ok: true,
      precision: "second",
    });
    expect(parseTemporal("31|12|2024", { format: "%d|%m|%Y" })).toMatchObject({ ok: true });
    expect(parseTemporal("2024-01-01+02:00", { format: "%Y-%m-%d%z" })).toMatchObject({
      ok: true,
      kind: "datetime",
      precision: "date",
      epochMs: Date.UTC(2023, 11, 31, 22),
    });
    expect(parseTemporal(1_700_000_000, { epoch: "seconds" })).toMatchObject({
      ok: true,
      epochMs: 1_700_000_000_000,
    });
    expect(parseTemporal(1_700_000_000_000, { epoch: "milliseconds" })).toMatchObject({
      ok: true,
      epochMs: 1_700_000_000_000,
    });
  });

  it("rejects DST gaps/folds by default and supports explicit disambiguation", () => {
    expect(
      parseTemporal("2024-03-10T02:30:00", "iso", {
        timezone: "America/New_York",
      }),
    ).toMatchObject({ ok: false });
    expect(
      parseTemporal("2024-03-10T02:30:00", "iso", {
        timezone: "America/New_York",
        disambiguation: "later",
      }),
    ).toMatchObject({ ok: true, epochMs: Date.parse("2024-03-10T07:30:00.000Z") });
    expect(
      parseTemporal("2024-11-03T01:30:00", "iso", {
        timezone: "America/New_York",
      }),
    ).toMatchObject({ ok: false });
    expect(
      parseTemporal("2024-11-03T01:30:00", "iso", {
        timezone: "America/New_York",
        disambiguation: "earlier",
      }),
    ).toMatchObject({ ok: true, epochMs: Date.parse("2024-11-03T05:30:00.000Z") });
    expect(
      parseTemporal("2024-11-03T01:30:00", "iso", {
        timezone: "America/New_York",
        disambiguation: "later",
      }),
    ).toMatchObject({ ok: true, epochMs: Date.parse("2024-11-03T06:30:00.000Z") });
    expect(parseTemporal("2024-01-01", "iso", { timezone: "Not/A_Zone" })).toMatchObject({
      ok: false,
    });
    expect(parseTemporal("2024-01-01T00:00:00Z", "iso", { timezone: "Not/A_Zone" })).toMatchObject({
      ok: false,
    });
  });

  it("keeps date precision in UTC while applying zones to datetimes", () => {
    const year = parseTemporal("2024", "year", { timezone: "Asia/Tokyo" });
    expect(year).toMatchObject({ ok: true, kind: "date", epochMs: Date.UTC(2024, 0, 1) });
    const datetime = parseTemporal("2024-01-01T00:00:00", "iso", {
      timezone: "Asia/Tokyo",
    });
    expect(datetime).toMatchObject({
      ok: true,
      kind: "datetime",
      epochMs: Date.UTC(2023, 11, 31, 15),
    });
  });

  it("uses timezone options during automatic classification and whole-column parsing", () => {
    const parsed = parseTemporalColumn(["2024-03-10T01:30:00", "2024-03-10T02:30:00"], "auto", {
      timezone: "America/New_York",
      disambiguation: "later",
    });
    expect(parsed.decision).toMatchObject({ status: "temporal", parser: "iso" });
    expect([...parsed.semantic]).toEqual([
      Date.parse("2024-03-10T06:30:00.000Z"),
      Date.parse("2024-03-10T07:30:00.000Z"),
    ]);
  });
});

describe("timezoneValidationFailure (hot-path cache)", () => {
  it("treats undefined and UTC aliases as valid without a failure object", () => {
    expect(timezoneValidationFailure()).toBeNull();
    expect(timezoneValidationFailure("UTC")).toBeNull();
    expect(timezoneValidationFailure("Etc/UTC")).toBeNull();
    expect(timezoneValidationFailure("Z")).toBeNull();
  });

  it("accepts a real IANA zone and rejects an unknown one with a stable message", () => {
    expect(timezoneValidationFailure("America/New_York")).toBeNull();
    const failure = timezoneValidationFailure("Not/A_Zone");
    expect(failure).toMatchObject({
      ok: false,
      reason: 'invalid or unsupported timezone "Not/A_Zone"',
    });
  });

  it("returns the same failure object on repeated invalid-zone checks (no per-row alloc)", () => {
    const first = timezoneValidationFailure("Not/A_Zone");
    const second = timezoneValidationFailure("Not/A_Zone");
    expect(first).not.toBeNull();
    expect(second).toBe(first);
  });

  it("keeps parseTemporal results aligned with the validator for aliases and invalid zones", () => {
    for (const timezone of ["UTC", "Etc/UTC", "Z"] as const) {
      expect(parseTemporal("2024-01-01", "iso", { timezone })).toMatchObject({ ok: true });
    }
    const once = parseTemporal("2024-01-01", "iso", { timezone: "Not/A_Zone" });
    const twice = parseTemporal("2024-01-01", "iso", { timezone: "Not/A_Zone" });
    expect(once).toMatchObject({
      ok: false,
      reason: 'invalid or unsupported timezone "Not/A_Zone"',
    });
    expect(twice).toBe(once);
  });
});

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

      // Calendar tick alignment across DST spring-forward and fall-back matches PolyfillTemporal.
      const min = Date.parse("2024-03-08T00:00:00Z");
      const max = Date.parse("2024-03-13T00:00:00Z");
      for (const interval of ["6 hours", "1 day", "1 week", "1 month", "1 year"] as const) {
        const rangeMax =
          interval === "1 year"
            ? Date.parse("2027-01-02T00:00:00Z")
            : interval === "1 month"
              ? Date.parse("2024-08-01T00:00:00Z")
              : max;
        const intlTicks = temporalIntervalTicks(min, rangeMax, interval, {
          kind: "datetime",
          timezone: "America/New_York",
        });
        Object.defineProperty(globalThis, "Temporal", {
          value: PolyfillTemporal,
          configurable: true,
        });
        const polyTicks = temporalIntervalTicks(min, rangeMax, interval, {
          kind: "datetime",
          timezone: "America/New_York",
        });
        Reflect.deleteProperty(globalThis, "Temporal");
        expect(intlTicks, interval).toEqual(polyTicks);
      }
    } finally {
      if (native !== undefined) Object.defineProperty(globalThis, "Temporal", native);
    }
  });
});
