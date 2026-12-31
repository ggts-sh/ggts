/** The colors of the docs site, read from `apps/docs/src/styles/tokens.css`. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const CSS = readFileSync(
  join(import.meta.dir, "..", "apps", "docs", "src", "styles", "tokens.css"),
  "utf8",
);

const BLOCKS = {
  light: /\n:root \{([^}]*)\}/,
  dark: /\n:root\[data-theme="dark"\] \{([^}]*)\}/,
} as const;

/** `siteColor("light", "ink")` is the hex value of `--site-ink` in light mode. */
export function siteColor(mode: keyof typeof BLOCKS, name: string): string {
  const block = BLOCKS[mode].exec(CSS)?.[1] ?? "";
  const value = new RegExp(`--site-${name}: (#[0-9a-f]{6});`).exec(block)?.[1];
  if (value === undefined) throw new Error(`tokens.css has no ${mode} color --site-${name}`);
  return value;
}
