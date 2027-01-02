/** Markdown endpoints for `/reference.md`, `/reference/<section>.md`, and detail pages. */
import { describe, expect, it } from "bun:test";

import { NAVIGATION } from "../../apps/docs/src/lib/catalog/navigation.ts";
import { markdownOutsideFences } from "../gen-llms.ts";
import {
  REFERENCE_SECTION_SLUGS,
  buildReferenceDetailMarkdown,
  buildReferenceIndexMarkdown,
  buildReferenceSectionMarkdown,
  referenceDetailEntries,
} from "./reference-md.ts";

const BASE = "https://preview.example";

describe("reference Markdown feeds", () => {
  it("builds /reference.md with every NAVIGATION.reference .md link and absolute URLs", () => {
    const md = buildReferenceIndexMarkdown(BASE);
    expect(md.startsWith("# Reference\n")).toBe(true);
    for (const group of NAVIGATION.reference) {
      for (const entry of group.entries) {
        expect(md, entry.path).toContain(`(${BASE}${entry.path}.md)`);
      }
    }
    expect(markdownOutsideFences(md)).not.toMatch(/\]\(\//);
    expect(md).not.toMatch(/https:\/\/github\.com\/ggts-sh\/ggts\/blob\//);
  });

  it("builds clean Markdown for every Reference section slug", () => {
    for (const entry of NAVIGATION.reference.flatMap((group) => group.entries)) {
      if (!entry.path.startsWith("/reference/")) continue;
      const slug = entry.path.slice("/reference/".length);
      expect(REFERENCE_SECTION_SLUGS as readonly string[]).toContain(slug);
    }

    for (const slug of REFERENCE_SECTION_SLUGS) {
      const md = buildReferenceSectionMarkdown(slug, BASE);
      expect(md, slug).toBeDefined();
      expect(md!.startsWith("# "), slug).toBe(true);
      expect(markdownOutsideFences(md!), slug).not.toMatch(/\]\(\//);
      expect(md!, slug).not.toContain("ggplot2's");
      expect(md!, slug).not.toContain("ggplot2’s");
      expect(md!, slug).not.toMatch(/ggsvelte|v0\.1|planned for R1/i);
      if (slug === "schema") {
        expect(md!).toContain(`(${BASE}/schema/v1.json)`);
      } else {
        expect(md!, slug).not.toMatch(/^>.*\/schema\/v1\.json/m);
      }
    }

    expect(buildReferenceSectionMarkdown("geoms", BASE)).toContain(
      `(${BASE}/reference/geoms/point.md)`,
    );
    expect(buildReferenceSectionMarkdown("facets", BASE)).toContain("FacetWrap");
    expect(buildReferenceSectionMarkdown("interactions", BASE)).toContain(
      `(${BASE}/guide/interaction-reference.md#legendfocus)`,
    );
    expect(buildReferenceSectionMarkdown("themes", BASE)).toContain("ThemeMinimal");
    expect(buildReferenceSectionMarkdown("palettes", BASE)).toContain("observable10");
    expect(buildReferenceSectionMarkdown("cli", BASE)).toContain("--width");
    expect(buildReferenceSectionMarkdown("cli", BASE)).toContain(
      "host-only; not a PortableSpec field",
    );
    expect(buildReferenceSectionMarkdown("schema", BASE)).toContain(`(${BASE}/reference/cli.md)`);
    expect(buildReferenceSectionMarkdown("unknown", BASE)).toBeUndefined();
    expect(buildReferenceSectionMarkdown("toString", BASE)).toBeUndefined();
    expect(buildReferenceSectionMarkdown("constructor", BASE)).toBeUndefined();
  });

  it("builds clean Markdown for every Reference detail entry", () => {
    const entries = referenceDetailEntries();
    expect(entries.length).toBeGreaterThan(200);
    for (const { section, name } of entries) {
      const md = buildReferenceDetailMarkdown(section, name, BASE);
      expect(md, `${section}/${name}`).toBeDefined();
      expect(md!.startsWith("# "), `${section}/${name}`).toBe(true);
      expect(markdownOutsideFences(md!), `${section}/${name}`).not.toMatch(/\]\(\//);
      expect(md!, `${section}/${name}`).not.toContain("ggsvelte");
    }
    expect(buildReferenceDetailMarkdown("geoms", "point", BASE)).toContain("GeomPoint");
    expect(buildReferenceDetailMarkdown("stats", "count", BASE)).toContain("stat count");
    expect(buildReferenceDetailMarkdown("positions", "stack", BASE)).toContain("position stack");
    expect(buildReferenceDetailMarkdown("scales", "x_continuous", BASE)).toContain(
      "ScaleXContinuous",
    );
    expect(buildReferenceDetailMarkdown("guides", "legend", BASE)).toContain("GuideLegend");
    expect(buildReferenceDetailMarkdown("coords", "flip", BASE)).toContain("CoordFlip");
    expect(buildReferenceDetailMarkdown("geoms", "missing", BASE)).toBeUndefined();
    expect(buildReferenceDetailMarkdown("unknown", "point", BASE)).toBeUndefined();
    expect(buildReferenceDetailMarkdown("toString", "point", BASE)).toBeUndefined();
  });
});
