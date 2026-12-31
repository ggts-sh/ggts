/** The guide pages of the site. Their sources are the Markdown files in `src/content/guide`. */
import { guidePages, type GuidePage } from "$scripts/guide-pages";

const sources = import.meta.glob<string>("../content/guide/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const GUIDE_PAGES: readonly GuidePage[] = guidePages((slug) => {
  const source = sources[`../content/guide/${slug}.md`];
  if (source === undefined) throw new Error(`No guide source for "${slug}"`);
  return source;
});
