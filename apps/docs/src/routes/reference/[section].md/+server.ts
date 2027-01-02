/** `/reference/<section>.md`: Markdown copy of each Reference section page. */
import { error } from "@sveltejs/kit";

import { docsBuildConfig } from "$lib/server/build-config";
import {
  REFERENCE_SECTION_SLUGS,
  buildReferenceSectionMarkdown,
} from "$scripts/gen-llms/reference-md";

import type { EntryGenerator, RequestHandler } from "./$types";

export const prerender = true;

export const entries: EntryGenerator = () =>
  REFERENCE_SECTION_SLUGS.map((section) => ({ section }));

export const GET: RequestHandler = ({ params }) => {
  const markdown = buildReferenceSectionMarkdown(params.section, docsBuildConfig().canonicalBase);
  if (markdown === undefined) error(404, `No reference section "${params.section}".`);
  return new Response(markdown, {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
};
