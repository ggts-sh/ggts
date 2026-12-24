import { describe, expect, it, vi } from "vitest";
import type { DataInput, LayerInput, PortableSpec, Scales } from "@ggts-sh/spec";

import { assemblePortableSpec } from "../../src/lib/assembly/assemble.js";

const day = (i: number) => new Date(Date.UTC(2024, 0, 1 + i));
const rows = () => Array.from({ length: 5 }, (_, i) => ({ x: day(i), y: i, g: `g${i}` }));
const columns = () => ({ x: [day(0), day(1)], y: [1, 2] });

function assemble(data: DataInput, drawn: PortableSpec | null = null, scales: Scales = {}) {
  return assemblePortableSpec({
    data,
    aes: { x: "x", y: "y" },
    layers: [{ geom: "point" }],
    scales,
    drawn,
  })!;
}

describe("rows of an assembled plot", () => {
  it.each([
    ["rows", rows],
    ["wrapped rows", () => ({ values: rows() })],
    ["columns", columns],
    ["wrapped columns", () => ({ columns: columns() })],
  ] as const)("keeps the drawn copy for equal data: %s", (_name, data) => {
    const drawn = assemble(data());
    expect(assemble(data(), drawn).data).toBe(drawn.data);
    expect(assemble(data(), drawn)).toEqual(assemble(data()));
  });

  it("copies rows that differ from the drawn rows, also after a change in place", () => {
    const data = rows();
    const drawn = assemble(data);
    for (const change of [
      () => (data[4].y = 50),
      () => data[2].x.setUTCFullYear(2020),
      () => data.push(rows()[0]),
      () => Object.assign(data[1], { more: 1 }),
      () => delete (data[3] as Partial<(typeof data)[0]>).g,
    ]) {
      change();
      const next = assemble(data, drawn);
      expect(next.data).not.toBe(drawn.data);
      expect(next).toEqual(assemble(data));
      expect(next).not.toEqual(drawn);
    }
  });

  it("copies columns, so that a change in place cannot reach the drawn plot", () => {
    const data = columns();
    const drawn = assemble(data);
    data.y[0] = 9;
    expect(drawn.data).toEqual(assemble(columns()).data);
    const next = assemble(data, drawn);
    data.y.push(3);
    expect(next.data).toMatchObject({ columns: { y: [9, 2] } });
  });

  it("reads each date of equal columns one time", () => {
    const drawn = assemble(columns());
    const data = columns();
    const time = vi.spyOn(Date.prototype, "getTime");
    try {
      expect(assemble(data, drawn).data).toBe(drawn.data);
      expect(time).toHaveBeenCalledTimes(2);
    } finally {
      time.mockRestore();
    }
  });

  it("compares only the own fields of a row, as the copy does", () => {
    const drawn = assemble([{ x: 1 }]);
    const getter = {
      get x(): number {
        throw new Error("read an inherited field");
      },
    };
    for (const inherited of [{ x: 1 }, getter]) {
      const row = Object.assign(Object.create(inherited) as { y: number }, { y: 2 });
      expect(assemble([row], drawn).data).toEqual({ values: [{ y: 2 }] });
    }
  });

  it("does not share the reference to a named dataset with the caller", () => {
    const data = { name: "a" };
    const drawn = assemble(data);
    data.name = "b";
    expect(drawn.data).toEqual({ name: "a" });
    expect(assemble(data, drawn).data).toEqual({ name: "b" });
  });

  it("copies equal rows when their dates get another form", () => {
    const drawn = assemble(rows());
    const calendar = { x: { type: "time", temporalKind: "date" } } as Scales;
    const next = assemble(rows(), drawn, calendar);
    expect(next.data).toEqual(assemble(rows(), null, calendar).data);
    expect(next.data).not.toEqual(drawn.data);
  });

  it("copies the rows that several layers share only one time", () => {
    let reads = 0;
    const shared = rows().map((row) => ({
      ...row,
      get y() {
        reads++;
        return row.y;
      },
    }));
    const layer = (geom: "point" | "line", data: unknown) => ({ geom, data }) as LayerInput;
    const spec = assemblePortableSpec({
      data: shared,
      aes: { x: "x", y: "y" },
      layers: [layer("point", shared), layer("line", { values: shared }), layer("line", rows())],
    })!;
    expect(reads).toBe(shared.length);
    expect(spec.layers[0].data).toBe(spec.data);
    expect(spec.layers[1].data).toBe(spec.data);
    expect(spec.layers[2].data).not.toBe(spec.data);
    expect(spec.layers[2].data).toEqual(spec.data);
  });
});
