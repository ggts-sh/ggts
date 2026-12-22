import { describe, expect, it } from "vitest";

import GeomHline from "../../src/lib/geoms/GeomHline.svelte";
import GeomRule from "../../src/lib/geoms/GeomRule.svelte";
import GeomVline from "../../src/lib/geoms/GeomVline.svelte";
import SingleGeomPlot from "../fixtures/SingleGeomPlot.svelte";
import { render } from "../helpers/render.js";

const rows = [
  { x: 1, y: 10 },
  { x: 2, y: 20 },
  { x: 3, y: 15 },
  { x: 4, y: 25 },
];

describe("annotation rule labels (Svelte scene parity)", () => {
  it("renders labels and halos from GeomRule, GeomHline, and GeomVline props", () => {
    for (const c of [
      {
        Component: GeomRule,
        geomProps: { yintercept: 15, label: "Rule label", labelAlign: "center" },
        text: "Rule label",
      },
      {
        Component: GeomHline,
        geomProps: { yintercept: 12, label: "Horizontal label", halo: "#f8fafc" },
        text: "Horizontal label",
      },
      {
        Component: GeomVline,
        geomProps: { xintercept: 2, label: "Vertical label", labelOffset: 6 },
        text: "Vertical label",
      },
    ]) {
      const { container } = render(SingleGeomPlot, {
        Geom: c.Component,
        geomProps: c.geomProps,
        data: rows,
        aes: { x: "x", y: "y" },
      });
      const label = container.querySelector(".gg-glyphs text");
      expect(label?.textContent).toBe(c.text);
      if (c.geomProps.halo !== undefined) {
        expect(label?.getAttribute("paint-order")).toBe("stroke");
        expect(label?.getAttribute("stroke")).toBe("#f8fafc");
      }
    }
  });
});
