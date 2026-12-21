import { describe, expect, it } from "vitest";

import { inspectGuideAxes } from "../../src/lib/inspection/inspect-guide-axes.js";

const cases: readonly {
  mode: Parameters<typeof inspectGuideAxes>[0];
  flipped: boolean;
  vertical: boolean;
  horizontal: boolean;
}[] = [
  { mode: "exact", flipped: false, vertical: false, horizontal: false },
  { mode: "exact", flipped: true, vertical: false, horizontal: false },
  { mode: "x", flipped: false, vertical: true, horizontal: false },
  { mode: "x", flipped: true, vertical: false, horizontal: true },
  { mode: "y", flipped: false, vertical: false, horizontal: true },
  { mode: "y", flipped: true, vertical: true, horizontal: false },
  { mode: "xy", flipped: false, vertical: true, horizontal: true },
  { mode: "xy", flipped: true, vertical: true, horizontal: true },
  { mode: "none", flipped: false, vertical: false, horizontal: false },
  { mode: "none", flipped: true, vertical: false, horizontal: false },
];

describe("inspectGuideAxes", () => {
  it.each(cases)(
    "$mode flipped=$flipped → vertical=$vertical horizontal=$horizontal",
    ({ mode, flipped, vertical, horizontal }) => {
      expect(inspectGuideAxes(mode, flipped)).toMatchObject({ vertical, horizontal });
    },
  );

  it.each([false, true])(
    "reads screen x on the vertical guide and screen y on the horizontal one (flipped=%s)",
    (flipped) => {
      expect(inspectGuideAxes("xy", flipped)).toMatchObject({
        verticalAxis: flipped ? "y" : "x",
        horizontalAxis: flipped ? "x" : "y",
      });
    },
  );
});
