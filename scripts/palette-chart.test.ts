import { describe, expect, it } from "bun:test";

import { renderToSVGString } from "@ggts-sh/core";

import type { PaletteRow } from "../apps/docs/src/lib/catalog/palette-chooser.ts";
import { SEQUENTIAL_RAMP_ROWS } from "../apps/docs/src/lib/catalog/sequential-ramps.ts";
import { CATEGORICAL_PALETTES } from "../apps/docs/src/lib/catalog/themes.ts";
import { paletteChart } from "../apps/docs/src/lib/theme-specimens/palette-chart.ts";
import { paletteSvg } from "../apps/docs/src/lib/theme-specimens/static-svg.ts";

/** The colors of the bars from the top to the bottom. */
function barColors(row: PaletteRow, reverse = false): string[] {
  const svg = renderToSVGString(paletteChart({ row, reverse, paper: "light" }), {
    width: 560,
    height: 400,
  });
  const marks = svg.slice(svg.indexOf('class="gg-marks"'));
  return [...marks.matchAll(/<rect [^>]*fill="(#\w+)"/g)].map(([, color]) => color!.toLowerCase());
}

describe("the chart on the Palettes page", () => {
  it("has a bar for each color of a palette, in the order of the palette", () => {
    for (const row of CATEGORICAL_PALETTES) {
      const colors = row.colors.map((color) => color.toLowerCase());
      expect(barColors(row), row.name).toEqual(colors);
      expect(barColors(row, true), row.name).toEqual(colors.toReversed());
    }
  });

  it("draws each ramp", () => {
    for (const row of SEQUENTIAL_RAMP_ROWS) {
      expect(paletteSvg(row), row.name).toContain("Maunga Whau");
    }
  });
});
