import { error } from "@sveltejs/kit";

import { GUIDE_PAGES } from "$lib/guide";
import { guideChartHtml } from "$lib/guide-charts";
import { docsBuildConfig } from "$lib/server/build-config";
import { renderMarkdown } from "$scripts/guide-markdown";

import type { EntryGenerator, PageServerLoad } from "./$types";

/** Prerender every markdown guide chapter from the shared catalog. */
export const entries: EntryGenerator = () => GUIDE_PAGES.map((p) => ({ slug: p.slug }));

export const load: PageServerLoad = ({ params }) => {
  const page = GUIDE_PAGES.find((p) => p.slug === params.slug);
  if (page === undefined) {
    error(404, `No guide page "${params.slug}".`);
  }
  return {
    page: { slug: page.slug, title: page.title, description: page.description },
    html: renderMarkdown(page.markdown, docsBuildConfig().base, guideChartHtml()),
  };
};
