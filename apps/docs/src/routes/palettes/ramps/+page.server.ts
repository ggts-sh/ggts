import { SEQUENTIAL_RAMP_ROWS } from "$lib/catalog/sequential-ramps";
import { paletteSvg } from "$lib/theme-specimens/static-svg";

export function load() {
  return { rows: SEQUENTIAL_RAMP_ROWS, staticChart: paletteSvg(SEQUENTIAL_RAMP_ROWS[0]) };
}
