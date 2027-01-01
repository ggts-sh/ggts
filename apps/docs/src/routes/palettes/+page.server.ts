import { isColorblindSafe, type PaletteRow } from "$lib/catalog/palette-chooser";
import { CATEGORICAL_PALETTES } from "$lib/catalog/themes";
import { paletteSvg } from "$lib/theme-specimens/static-svg";

export function load() {
  const rows: PaletteRow[] = CATEGORICAL_PALETTES.map(({ name, label, colors }) => ({
    name,
    label,
    colors,
    colorblindSafe: isColorblindSafe(name),
  }));
  return { rows, staticChart: paletteSvg(rows[0]) };
}
