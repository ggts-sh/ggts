/** `/reference.md`: Markdown index of all Reference sections. */
import { docsBuildConfig } from "$lib/server/build-config";
import { buildReferenceIndexMarkdown } from "$scripts/gen-llms/reference-md";

export const prerender = true;

export function GET(): Response {
  const config = docsBuildConfig();
  return new Response(buildReferenceIndexMarkdown(config.canonicalBase), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
}
