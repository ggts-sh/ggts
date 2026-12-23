import { expect, it } from "bun:test";
import { aes, gg } from "@ggts-sh/spec";

import { sameSourceRows } from "../src/semantic-keys-resolve.js";
import { runPipeline } from "../src/index.js";

const rows = Array.from({ length: 30 }, (_, i) => ({ id: `row ${i}`, x: i, y: (i * 7) % 30 }));
const mapping = aes({ x: "x", y: "y", label: "id" });

it("finds the same rows in two sizes of one chart", () => {
  const spec = gg(rows, mapping).geomPoint().geomLine().spec();
  const marks = (width: number) => runPipeline(spec, { width, height: 320 }).scene.batches;
  expect(sameSourceRows(marks(120), marks(300))).toBe(true);
});

it("ignores the helper points of a curved path, whose number depends on the size", () => {
  const spec = gg(rows, mapping).geomLine().coordRadial().spec();
  const marks = (width: number) => runPipeline(spec, { width, height: width }).scene.batches;
  const [small, large] = [marks(120), marks(900)];
  expect(small[0]!.rowIndex.length).not.toBe(large[0]!.rowIndex.length);
  expect(sameSourceRows(small, large)).toBe(true);
  const rowIndex = large[0]!.rowIndex.toReversed();
  expect(sameSourceRows(small, [{ ...large[0]!, rowIndex }])).toBe(false);
});

it("finds other rows when a size hides labels or a mark reads another row", () => {
  const spec = gg(rows, mapping).geomText({ checkOverlap: true }).spec();
  const marks = (width: number) => runPipeline(spec, { width, height: 320 }).scene.batches;
  const wide = marks(300);
  expect(sameSourceRows(marks(120), wide)).toBe(false);
  expect(sameSourceRows(wide, marks(320))).toBe(true);
  const rowIndex = wide[0]!.rowIndex.toReversed();
  expect(sameSourceRows(wide, [{ ...wide[0]!, rowIndex }])).toBe(false);
});
