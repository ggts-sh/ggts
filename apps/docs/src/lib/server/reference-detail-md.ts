/** Shared prerendered Markdown response helper for `/reference/<section>/<name>.md` routes. */
import { error } from "@sveltejs/kit";

import { docsBuildConfig } from "$lib/server/build-config";
import {
  buildReferenceDetailMarkdown,
  referenceDetailEntries,
  type ReferenceDetailSection,
} from "$scripts/gen-llms/reference-md";

export function detailEntries(section: ReferenceDetailSection): { name: string }[] {
  return referenceDetailEntries()
    .filter((entry) => entry.section === section)
    .map(({ name }) => ({ name }));
}

export function detailResponse(section: ReferenceDetailSection, name: string): Response {
  const markdown = buildReferenceDetailMarkdown(section, name, docsBuildConfig().canonicalBase);
  if (markdown === undefined) error(404, `No reference detail "${section}/${name}".`);
  return new Response(markdown, {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
}
