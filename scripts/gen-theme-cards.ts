/**
 * Writes the chart of each card on the Themes page. The page has the charts in the
 * HTML, because an image file cannot use the chart typeface of the site.
 *
 *   bun scripts/gen-theme-cards.ts
 *   bun scripts/gen-theme-cards.ts --check
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { THEME_OPTIONS } from "../apps/docs/src/lib/catalog/themes.js";
import { themeCardSvg } from "../apps/docs/src/lib/theme-specimens/static-svg.js";

const DIRECTORY = resolve(import.meta.dir, "../apps/docs/src/lib/generated/theme-cards");
const REGENERATE = "Run: bun run theme:cards:gen";

const cards = new Map(
  THEME_OPTIONS.map(({ name, scheme }) => [`${name}.svg`, themeCardSvg(name, scheme)]),
);

if (process.argv.includes("--check")) {
  const files = new Set(existsSync(DIRECTORY) ? readdirSync(DIRECTORY) : []);
  for (const file of files) {
    if (!cards.has(file)) throw new Error(`No theme has the card ${file}. ${REGENERATE}`);
  }
  for (const [file, svg] of cards) {
    if (!files.has(file)) throw new Error(`The card ${file} is missing. ${REGENERATE}`);
    if (readFileSync(join(DIRECTORY, file), "utf8") !== svg) {
      throw new Error(`The card ${file} is old. ${REGENERATE}`);
    }
  }
  console.log("The theme cards are current.");
} else {
  rmSync(DIRECTORY, { recursive: true, force: true });
  mkdirSync(DIRECTORY, { recursive: true });
  for (const [file, svg] of cards) writeFileSync(join(DIRECTORY, file), svg);
  console.log(`Wrote ${String(cards.size)} theme cards.`);
}
