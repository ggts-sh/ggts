/** `/guide/<slug>.md`: the Markdown copy of a guide, for agents and for `Copy for AI`. */
import { error } from "@sveltejs/kit";

import { GUIDE_PAGES } from "$lib/guide";
import { docsBuildConfig } from "$lib/server/build-config";
import { buildGuideMarkdown, docsDiscoveryFacts } from "$scripts/gen-llms";

import type { EntryGenerator, RequestHandler } from "./$types";

export const prerender = true;

export const entries: EntryGenerator = () => GUIDE_PAGES.map(({ slug }) => ({ slug }));

export const GET: RequestHandler = ({ params }) => {
  const page = GUIDE_PAGES.find(({ slug }) => slug === params.slug);
  if (page === undefined) error(404, `No guide page "${params.slug}".`);
  const facts = docsDiscoveryFacts(docsBuildConfig().canonicalBase);
  return new Response(buildGuideMarkdown(page, facts), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
};
