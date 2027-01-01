import { PROJECT_PROMPT } from "$scripts/agent-quickstart";

import { FEATURED_EXAMPLES, galleryCatalog } from "$lib/catalog/gallery";
import { EXAMPLES } from "$lib/examples-manifest";
import { kyotoCharts, themeCharts, transferCharts } from "$lib/home/static-charts";

/** The page has static charts, so the browser loads no chart code for the first view. */
export function load() {
  return {
    prompt: PROJECT_PROMPT,
    kyoto: kyotoCharts(),
    transfer: transferCharts(),
    themes: themeCharts(),
    examples: galleryCatalog(EXAMPLES)
      .slice(0, FEATURED_EXAMPLES.length)
      .map(({ id, title, previewPath, paper }) => ({ id, title, previewPath, paper })),
  };
}
