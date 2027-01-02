/** `/skill/<path>`: raw Markdown copy of `@ggts-sh/skill` documents. */
import { error } from "@sveltejs/kit";

import { SKILL_FILES } from "$lib/server/skill-files";

import type { EntryGenerator, RequestHandler } from "./$types";

export const prerender = true;

export const entries: EntryGenerator = () => SKILL_FILES.map(({ path }) => ({ path }));

export const GET: RequestHandler = ({ params }) => {
  const file = SKILL_FILES.find(({ path }) => path === params.path);
  if (file === undefined) error(404, `No skill file "${params.path}".`);
  return new Response(file.markdown, {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
};
