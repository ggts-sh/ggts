/** `/llms.txt`: the index of the documentation for agents. */
import { buildLlmsIndex, docsDiscoveryFacts } from "$scripts/gen-llms";

import { EXAMPLES } from "$lib/examples-manifest";
import { docsBuildConfig } from "$lib/server/build-config";
import { GUIDE_PAGES } from "$lib/guide";

export const prerender = true;

export function GET(): Response {
  const config = docsBuildConfig();
  return new Response(
    buildLlmsIndex(GUIDE_PAGES, EXAMPLES, docsDiscoveryFacts(config.canonicalBase)),
    {
      headers: { "content-type": "text/plain; charset=utf-8" },
    },
  );
}
