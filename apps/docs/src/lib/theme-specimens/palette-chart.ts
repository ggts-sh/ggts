/** The chart of a palette or a ramp. The live chart and the static chart use this function. */
import {
  aes,
  type CATEGORICAL_SCHEME_NAMES,
  gg,
  type PortableSpec,
  type SEQUENTIAL_SCHEME_NAMES,
} from "@ggts-sh/spec";

import { rampDomain, type PaletteRow, type RampType } from "../catalog/palette-chooser.js";
import { districts, heights } from "./data.js";

export interface PaletteChartOptions {
  readonly row: PaletteRow;
  readonly reverse: boolean;
  readonly paper: "light" | "dark";
}

const GRID_METRES = 40;

function heightAt(column: number, row: number): number {
  const line = heights.at(Math.min(heights.length - 1, Math.max(0, row)))!;
  return line.at(Math.min(line.length - 1, Math.max(0, column)))!;
}

/** The compass direction of the slope, downhill, in degrees from north. */
function slopeDirection(column: number, row: number): number {
  const east = heightAt(column - 1, row) - heightAt(column + 1, row);
  const north = heightAt(column, row - 1) - heightAt(column, row + 1);
  return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
}

const MIDDLE_METRES = 140;

/** Each type of ramp has data that suits it: a height, a difference, or a direction. */
const SURVEYS = {
  Sequential: { subtitle: "Height above sea level", unit: "Metres", value: heightAt },
  Diverging: {
    subtitle: `Height above or below ${String(MIDDLE_METRES)} m`,
    unit: "Metres",
    value: (column: number, row: number) => heightAt(column, row) - MIDDLE_METRES,
  },
  Cyclic: { subtitle: "Direction of the slope", unit: "Degrees", value: slopeDirection },
};

function rampChart(row: PaletteRow, type: RampType, reverse: boolean, paper: "light" | "dark") {
  const survey = SURVEYS[type === "Multi-sequential" ? "Diverging" : type];
  const cells = heights.flatMap((line, y) =>
    line.map((_, x) => ({
      east: x * GRID_METRES,
      north: y * GRID_METRES,
      value: survey.value(x, y),
    })),
  );
  const domain = rampDomain(type);
  return gg(cells, aes({ x: "east", y: "north", fill: "value" }))
    .geomRaster()
    .coord({ type: "fixed" })
    .scales({
      fill: {
        type: "sequential",
        scheme: row.name as (typeof SEQUENTIAL_SCHEME_NAMES)[number],
        reverse,
        ...(domain === undefined ? {} : { domain }),
      },
    })
    .theme(paper)
    .labs({
      title: "Maunga Whau, a volcano in Auckland",
      subtitle: survey.subtitle,
      x: "Metres east",
      y: "Metres north",
      fill: survey.unit,
    })
    .spec();
}

/** A bar for each color of a palette, or a map of a volcano for a ramp. */
export function paletteChart({ row, reverse, paper }: PaletteChartOptions): PortableSpec {
  if (row.type !== undefined) return rampChart(row, row.type, reverse, paper);
  if (row.colors.length > districts.length) {
    throw new Error(`The data has no bar for each color of ${row.name}`);
  }
  return gg(
    districts.slice(0, row.colors.length),
    aes({ x: "district", y: "deaths", fill: "district" }),
  )
    .geomCol({ width: 0.75 })
    .coord("flip")
    .scales({
      // The first color is at the top.
      x: { reverse: true },
      fill: {
        type: "ordinal",
        scheme: row.name as (typeof CATEGORICAL_SCHEME_NAMES)[number],
        reverse,
      },
    })
    .guides({ fill: { type: "none" } })
    .theme(paper)
    .labs({
      title: "Cholera deaths per 10,000 people",
      subtitle: "Districts of London, 1848–49",
      x: "",
      y: "",
    })
    .spec();
}
