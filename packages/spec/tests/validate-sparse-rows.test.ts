import { expect, it } from "bun:test";

import { validate } from "../src/index.js";

const spec = (values: Record<string, unknown>[], xField = "x") => ({
  data: { values },
  aes: { x: { field: xField }, y: { field: "y" } },
  layers: [{ geom: "point" }],
});

/** Rows that each have one field that no other row has. */
const sparseRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ x: i, y: i, [`only${i}`]: 1 }));

it("reads only the cells that sparse rows have", () => {
  let reads = 0;
  const rows = sparseRows(300).map(
    (row) =>
      new Proxy(row, {
        get(target, key, receiver) {
          reads++;
          return Reflect.get(target, key, receiver) as unknown;
        },
      }),
  );
  expect(validate(spec(rows), {}).ok).toBe(true);
  // 900 cells. A read of each field in each row takes 90,600.
  expect(reads).toBeLessThan(10_000);
});

it("reports sparse rows above the byte limit without a table of all their cells", () => {
  const n = 5000;
  const result = validate(spec(sparseRows(n)), {});
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.errors.map((error) => error.code)).toEqual(["validation-limit"]);
  const many = validate(spec(sparseRows(n)), { limits: { maxRows: 10 } });
  expect(many.ok).toBe(false);
  if (!many.ok) expect(many.errors[0]!.message).toContain(`Inline data has ${n} rows`);
});

it("finds a field with the name of an object method", () => {
  const rows = [
    { constructor: 1, y: 1 },
    { constructor: 2, y: 2 },
  ];
  expect(validate(spec(rows as never, "constructor"), {}).ok).toBe(true);
});

it("treats a missing cell as null, also when objects inherit that name", () => {
  const rows = [{ toString: 1, y: 1 }, { y: 2 }, { toString: 3, y: 3 }];
  const result = validate(spec(rows, "toString"), { lint: true });
  expect(result.ok).toBe(true);
});
