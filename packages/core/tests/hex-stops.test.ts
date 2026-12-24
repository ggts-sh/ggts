import { expect, it } from "bun:test";

import { hexStops } from "../src/scales/hex-stops.ts";

it("unpacks each six-digit color in order and keeps its case", () => {
  expect(hexStops("260d40FFffFF000000")).toEqual(["#260d40", "#FFffFF", "#000000"]);
});
