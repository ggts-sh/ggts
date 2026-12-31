/** The guide pages, read from disk. For scripts and tests; the docs build uses `$lib/guide`. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { guidePages, type GuidePage } from "./guide-pages";

const GUIDE_DIR = join(import.meta.dir, "..", "apps", "docs", "src", "content", "guide");

export const GUIDE_PAGES: readonly GuidePage[] = guidePages((slug) =>
  readFileSync(join(GUIDE_DIR, `${slug}.md`), "utf8"),
);

export function guideMarkdown(slug: string): string {
  const page = GUIDE_PAGES.find((entry) => entry.slug === slug);
  if (page === undefined) throw new Error(`No guide "${slug}"`);
  return page.markdown;
}
