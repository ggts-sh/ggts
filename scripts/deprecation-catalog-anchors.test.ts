/**
 * Test 13 (#659 slice 2): every DEPRECATION_DIAGNOSTIC_CATALOG-driven docUrl
 * anchor resolves against the rendered upgrading guide. The deprecation-wiring
 * suite only walks JSDoc; runtime advisories would ship a wrong anchor silently.
 */
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { GRAMMAR_DOC_URLS } from "../packages/compose/src/grammar-families.ts";
import { GUIDE_PAGES } from "./guide-files.ts";
import { renderMarkdown } from "./guide-markdown.ts";

const GUIDE_URL_BASE = "https://ggts.sh/guide/";

function guideAnchors(): Map<string, Set<string>> {
  const anchors = new Map<string, Set<string>>();
  for (const page of GUIDE_PAGES) {
    const ids = [...renderMarkdown(page.markdown).matchAll(/<h\d id="([^"]+)"/g)].map(
      (match) => match[1]!,
    );
    anchors.set(page.slug, new Set(ids));
  }
  return anchors;
}

/**
 * Anchors emitted by live runtime advisories this release — deprecation
 * (deprecatedPropDiagnostic) and composition (duplicateScaleChannelDiagnostic,
 * duplicateMergeKeyDiagnostic, duplicatePlotLayerDiagnostic) alike. All ship a
 * docUrl, so all need the anchor to actually resolve.
 * Derived from GRAMMAR_FAMILIES (#785).
 */
const RUNTIME_ADVISORY_URLS = GRAMMAR_DOC_URLS;

const ROOT = join(import.meta.dir, "..");

/**
 * Each guide address that the render pipeline puts in an error or a warning,
 * with its file. An address with a diagnostic code after `#` gives only its page.
 */
function pipelineGuideUrls(): { file: string; slug: string; fragment: string }[] {
  const files = [...new Bun.Glob("packages/core/src/**/*.ts").scanSync(ROOT)];
  return files.flatMap((file) =>
    [
      ...readFileSync(join(ROOT, file), "utf8").matchAll(
        /["`](?:https:\/\/ggts\.sh)?\/guide\/([a-z-]+)(?:#([^"`$]*))?/g,
      ),
    ].map((match) => ({ file, slug: match[1]!, fragment: match[2] ?? "" })),
  );
}

describe("guide addresses in the errors and warnings of the render pipeline", () => {
  it("each address has a page and a heading", () => {
    const anchors = guideAnchors();
    const urls = pipelineGuideUrls();
    expect(urls.length).toBeGreaterThan(5);
    const missing = urls.filter(({ slug, fragment }) => {
      const headings = anchors.get(slug);
      return headings === undefined || (fragment !== "" && !headings.has(fragment));
    });
    expect(missing).toEqual([]);
  });
});

describe("diagnostic catalog runtime docUrl anchors", () => {
  it("every live runtime advisory docUrl anchor resolves in the rendered guide", () => {
    const anchors = guideAnchors();
    for (const url of RUNTIME_ADVISORY_URLS) {
      expect(url).toStartWith(GUIDE_URL_BASE);
      const [slug = "", fragment] = url.slice(GUIDE_URL_BASE.length).split("#");
      expect([...anchors.keys()], `unknown guide page "${slug}"`).toContain(slug);
      if (fragment === undefined) throw new Error(`${url}: missing fragment`);
      expect(
        [...(anchors.get(slug) ?? [])],
        `${url}: anchor #${fragment} missing from guide/${slug}`,
      ).toContain(fragment);
    }
  });
});
