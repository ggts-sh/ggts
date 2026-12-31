import { describe, expect, it, spyOn } from "bun:test";

import { toAuthoringDataRef, toDataRef } from "../src/builder-data.js";

type Input = Parameters<typeof toAuthoringDataRef>[0];
const portable = (rows: Input, calendar: readonly string[] = []) =>
  toDataRef(toAuthoringDataRef(rows), new Set(calendar));

describe("row data copies", () => {
  it("copies rows, clones dates, and leaves the input alone", () => {
    const day = new Date("2024-03-05T06:07:08.000Z");
    const rows = [{ x: 1, day, note: null }, { x: 2 }];
    const snapshot = toAuthoringDataRef(rows) as { values: Record<string, unknown>[] };
    expect(snapshot.values).toEqual(rows);
    expect(snapshot.values[0]).not.toBe(rows[0]);
    expect(snapshot.values[0]!["day"]).not.toBe(day);
    rows[0]!.x = 9;
    day.setTime(0);
    expect(snapshot.values[0]).toEqual({
      x: 1,
      day: new Date("2024-03-05T06:07:08.000Z"),
      note: null,
    });
  });

  it("writes dates as text and keeps the order of the fields", () => {
    const day = new Date("2024-03-05T06:07:08.000Z");
    const result = portable([{ b: 1, day, at: day, a: "t" }], ["day"]);
    expect(JSON.stringify(result)).toBe(
      '{"values":[{"b":1,"day":"2024-03-05","at":"2024-03-05T06:07:08.000Z","a":"t"}]}',
    );
  });

  it("does not share rows between two portable copies", () => {
    const snapshot = toAuthoringDataRef([{ x: 1 }]);
    const [first, second] = [0, 1].map(
      () => toDataRef(snapshot, new Set()) as { values: Record<string, unknown>[] },
    );
    first!.values[0]!["x"] = 5;
    expect(second!.values[0]).toEqual({ x: 1 });
  });

  it("copies own fields only, also one with the name __proto__", () => {
    const row = Object.assign(Object.create({ inherited: 1 }) as object, { x: 1 });
    expect(Object.keys((portable([row]) as { values: object[] }).values[0]!)).toEqual(["x"]);
    const odd = JSON.parse('{"x":1,"__proto__":2}') as Record<string, number>;
    const copy = (portable([odd]) as { values: object[] }).values[0]!;
    expect(Object.keys(copy)).toEqual(["x", "__proto__"]);
    expect(Object.getPrototypeOf(copy)).toBe(Object.prototype);
  });

  it("rejects a row that is null", () => {
    expect(() => toAuthoringDataRef([null] as unknown as Input)).toThrow(TypeError);
  });

  it("makes no list of pairs for each row", () => {
    const rows = Array.from({ length: 50 }, (_, x) => ({ x, y: x }));
    const entries = spyOn(Object, "entries");
    try {
      portable(rows);
      expect(entries.mock.calls.length).toBeLessThan(5);
    } finally {
      entries.mockRestore();
    }
  });

  it("formats each day and each time of day one time, in rows and in columns", () => {
    const days = Array.from({ length: 300 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + (i % 3))));
    const columns = { at: days, day: days };
    const rows = days.map((day) => ({ at: day, day }));
    const text = spyOn(Date.prototype, "toISOString");
    try {
      for (const data of [columns, rows]) {
        text.mockClear();
        const copy = portable(data, ["day"]);
        // Three days and midnight.
        expect(text).toHaveBeenCalledTimes(4);
        const cells =
          "columns" in copy
            ? [copy.columns["at"]![4], copy.columns["day"]![4]]
            : "values" in copy
              ? [copy.values[4]!["at"], copy.values[4]!["day"]]
              : [];
        expect(cells).toEqual(["2024-01-02T00:00:00.000Z", "2024-01-02"]);
      }
    } finally {
      text.mockRestore();
    }
  });

  it("writes the time of a date, also if the date has its own methods", () => {
    const at = [0, 60_000, 1].map((time) =>
      Object.assign(new Date(time), { toISOString: () => "own text", getTime: () => 0 }),
    );
    const text = [
      "1970-01-01T00:00:00.000Z",
      "1970-01-01T00:01:00.000Z",
      "1970-01-01T00:00:00.001Z",
    ];
    expect(toDataRef({ columns: { at } }, new Set())).toEqual({ columns: { at: text } });
  });

  it("rejects a date that is not valid", () => {
    const at = new Date(Number.NaN);
    expect(() => portable([{ at }, { at }])).toThrow(RangeError);
  });
});
