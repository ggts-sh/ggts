import { THEME_GROUPS, THEME_OPTIONS } from "$lib/catalog/themes";
import {
  paperOf,
  SPECIMEN_INK_OVERRIDES,
  SPECIMEN_TOOLTIP_INK_OVERRIDES,
} from "$lib/theme-specimens/comparison";

/**
 * Page data holds each specimen SVG so the workbench swaps themes without extra
 * requests; the default theme SVG also renders once in the workbench slot and
 * once in the catalog grid on first paint.
 */
const CHARTS = import.meta.glob<string>("$lib/generated/theme-cards/*.svg", {
  eager: true,
  import: "default",
  query: "?raw",
});

function card(name: string) {
  const theme = THEME_OPTIONS.find((option) => option.name === name);
  const file = Object.keys(CHARTS).find((path) => path.endsWith(`/${name}.svg`));
  if (theme === undefined || file === undefined) throw new Error(`No chart for the theme ${name}`);
  const svg = CHARTS[file];
  return {
    ...theme,
    svg,
    paper: paperOf(svg),
    inkOverride: SPECIMEN_INK_OVERRIDES[theme.name],
    tooltipInkOverride: SPECIMEN_TOOLTIP_INK_OVERRIDES[theme.name],
  };
}

export function load() {
  return {
    groups: THEME_GROUPS.map(({ label, themes }) => ({
      label,
      cards: themes.map((name) => card(name)),
    })),
  };
}
