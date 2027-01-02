import { pageIndex } from "$lib/routes";

const GRAMMAR_SLUGS = new Set([
  "/reference/geoms",
  "/reference/stats",
  "/reference/positions",
  "/reference/scales",
  "/reference/facets",
  "/reference/coords",
]);

/** Reference sections in sidebar order, with pictogram slugs for the 6 grammar entries. */
export const load = () => ({
  entries: pageIndex("reference")
    .flatMap((group) => group.entries)
    .map((entry) => ({
      ...entry,
      pictogram: GRAMMAR_SLUGS.has(entry.path) ? entry.path.slice("/reference/".length) : null,
    })),
});
