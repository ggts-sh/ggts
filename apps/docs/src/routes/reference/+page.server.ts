import { pageIndex } from "$lib/routes";

const GRAMMAR_ORDER = [
  "/reference/geoms",
  "/reference/stats",
  "/reference/positions",
  "/reference/scales",
  "/reference/facets",
  "/reference/coords",
] as const;

/** Grammar ontology cards (with 30x30 pictograms) first, then the remaining entries in sidebar order. */
export const load = () => {
  const all = pageIndex("reference").flatMap((group) => group.entries);
  const byPath = new Map(all.map((entry) => [entry.path, entry]));
  const grammarSet = new Set<string>(GRAMMAR_ORDER);
  const grammar = GRAMMAR_ORDER.map((path) => {
    const entry = byPath.get(path);
    if (entry === undefined) throw new Error(`Missing reference index entry for ${path}`);
    return {
      ...entry,
      slug: path.slice("/reference/".length),
    };
  });
  const rest = all.filter((entry) => !grammarSet.has(entry.path));
  return {
    grammar,
    groups: [{ heading: "Guides, appearance, and tooling", entries: rest }],
  };
};
