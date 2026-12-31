import type { PageIndexGroup } from "$lib/route-types";
import { pageIndex } from "$lib/routes";

/** Files and sections that the sidebar does not list. */
const DATA_AND_SCHEMA: PageIndexGroup = {
  heading: "Data and schema",
  entries: [
    {
      path: "/schema/v1.json",
      label: "PortableSpec JSON Schema",
      description: "The JSON Schema of a chart spec.",
    },
    {
      path: "/guide/production#defaults-editions",
      label: "Defaults editions",
      description: "How a stored spec keeps its default look.",
    },
    {
      path: "/kyoto-sakura.json",
      label: "Kyoto cherry blossom data",
      description: "The kyotoSakura dataset of @ggts-sh/core/data, as JSON.",
    },
  ],
};

/** The title of the page names the first group. */
export const load = () => ({
  groups: [
    ...pageIndex("reference").map(({ entries }): PageIndexGroup => ({ entries })),
    DATA_AND_SCHEMA,
  ],
});
