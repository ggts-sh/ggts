import { PROJECT_PROMPT } from "$scripts/agent-quickstart";

import { FEATURED_EXAMPLES, galleryCatalog } from "$lib/catalog/gallery";
import { EXAMPLES } from "$lib/examples-manifest";
import { kyotoCharts, themeCharts, transferCharts } from "$lib/home/static-charts";

/** The page has static charts, so the browser loads no chart code for the first view. */
export function load() {
  const catalog = galleryCatalog(EXAMPLES);
  return {
    prompt: PROJECT_PROMPT,
    kyoto: kyotoCharts(),
    transfer: transferCharts(),
    themes: themeCharts(),
    examples: FEATURED_EXAMPLES.map(({ id }) => {
      const entry = catalog.find((candidate) => candidate.id === id);
      if (entry === undefined) throw new Error(`The gallery has no example ${id}`);
      const { title, previewPath, vrWidth = 640, vrHeight = 400 } = entry;
      return { id, title, previewPath, width: vrWidth, height: vrHeight };
    }),
  };
}
