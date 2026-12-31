import { THEME_GROUPS, THEME_OPTIONS } from "$lib/catalog/themes";
import { paperOf } from "$lib/theme-specimens/comparison";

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
  return { ...theme, svg, paper: paperOf(svg) };
}

export function load() {
  return {
    groups: THEME_GROUPS.map(({ label, themes }) => ({
      label,
      cards: themes.map((name) => card(name)),
    })),
  };
}
