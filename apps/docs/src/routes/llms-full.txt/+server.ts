/**
 * `/llms-full.txt`: the text of the `@ggts-sh/skill` package, every diagnostic,
 * and every example with its spec and its component source.
 */
import type { PortableSpec } from "@ggts-sh/spec";

import type { LlmsFullExample } from "$scripts/gen-llms";
import { buildLlmsFull, docsDiscoveryFacts, pruneSpecData } from "$scripts/gen-llms";

import { EXAMPLES } from "$lib/examples-manifest";
import { indexExampleModulesById, requireExampleModule } from "$lib/example-module-index";
import { docsBuildConfig } from "$lib/server/build-config";
import { SKILL_FILES } from "$lib/server/skill-files";

export const prerender = true;

const specs = import.meta.glob<{ default: PortableSpec }>("$examples/*/*/spec.ts", {
  eager: true,
});
const svelteSources = import.meta.glob<string>("$examples/*/*/Example.svelte", {
  query: "?raw",
  import: "default",
  eager: true,
});
const reactSources = import.meta.glob<string>("$examples/*/*/Example.tsx", {
  query: "?raw",
  import: "default",
  eager: true,
});

// Module-scoped id maps: O(n) once per table, O(1) per EXAMPLE (was O(n²)).
const specsById = indexExampleModulesById(specs, "spec.ts");
const svelteSourcesById = indexExampleModulesById(svelteSources, "Example.svelte");
const reactSourcesById = indexExampleModulesById(reactSources, "Example.tsx");

export function GET(): Response {
  const config = docsBuildConfig();
  const examples: LlmsFullExample[] = EXAMPLES.map((entry) => {
    const full = requireExampleModule(
      specsById,
      entry.id,
      "spec.ts",
      "llms-full: example module",
    ).default;
    // Cap inline data so one 10k-row example cannot dominate the corpus.
    const { spec, prunedRows } = pruneSpecData(full, 20);
    const reactSource = reactSourcesById.get(entry.id);
    return {
      ...entry,
      specJSON: JSON.stringify(spec, null, 2),
      prunedRows,
      ...(reactSource === undefined ? {} : { reactSource }),
      svelteSource: requireExampleModule(
        svelteSourcesById,
        entry.id,
        "Example.svelte",
        "llms-full: example module",
      ),
    };
  });
  return new Response(
    buildLlmsFull(SKILL_FILES, examples, docsDiscoveryFacts(config.canonicalBase)),
    {
      headers: { "content-type": "text/plain; charset=utf-8" },
    },
  );
}
