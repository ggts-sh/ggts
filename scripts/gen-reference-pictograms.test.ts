/** Tests for the dogfooded 30x30px ggts Reference pictograms generator and committed artifacts. */
import { describe, expect, it } from "bun:test";
import { join } from "node:path";

import { COORD_REFERENCE } from "../packages/spec/src/coord-reference.ts";
import { KNOWN_GEOMS, KNOWN_POSITIONS, KNOWN_STATS } from "../packages/spec/src/schema-catalog.ts";
import { scaleReferencePrimaries } from "../packages/spec/src/scale-reference.ts";
import { GRAMMAR_SECTION_SLUGS, referencePictogramArtifacts } from "./gen-reference-pictograms.ts";
import { COORD_PICTOGRAMS } from "../apps/docs/src/lib/generated/reference-pictograms/coords.ts";
import { FACET_PICTOGRAMS } from "../apps/docs/src/lib/generated/reference-pictograms/facets.ts";
import { GEOM_PICTOGRAMS } from "../apps/docs/src/lib/generated/reference-pictograms/geoms.ts";
import { POSITION_PICTOGRAMS } from "../apps/docs/src/lib/generated/reference-pictograms/positions.ts";
import { SCALE_PICTOGRAMS } from "../apps/docs/src/lib/generated/reference-pictograms/scales.ts";
import { SECTION_PICTOGRAMS } from "../apps/docs/src/lib/generated/reference-pictograms/sections.ts";
import { STAT_PICTOGRAMS } from "../apps/docs/src/lib/generated/reference-pictograms/stats.ts";

const REPO_ROOT = join(import.meta.dir, "..");

function scaleLinePath(slug: string): string | undefined {
  return /<path d="([^"]+)"/.exec(SCALE_PICTOGRAMS[slug]!)?.[1];
}

function assertValidPictogram(key: string, svg: string): void {
  expect(svg, key).toMatch(/^<svg\b/);
  expect(svg, key).toContain('width="30"');
  expect(svg, key).toContain('height="30"');
  expect(svg, key).toContain('class="gg-plot"');
  expect(svg, key).toContain('aria-hidden="true"');
  expect(svg, key).not.toContain('role="img"');
  expect(svg, key).not.toContain("<title>");
  expect(svg, key).toMatch(/<\/svg>$/);
}

describe("dogfooded reference pictograms (#2410)", () => {
  it("keeps committed generated pictogram modules in sync with the generator", async () => {
    await referencePictogramArtifacts(REPO_ROOT).check();
  });

  it("emits 30x30 ggts SVG pictograms for all 6 grammar sections, facets, coords, positions, stats, geoms, and primary scales", () => {
    expect(Object.keys(SECTION_PICTOGRAMS).toSorted()).toEqual(
      [...GRAMMAR_SECTION_SLUGS].toSorted(),
    );
    expect(Object.keys(FACET_PICTOGRAMS).toSorted()).toEqual(["grid", "wrap"]);
    expect(Object.keys(COORD_PICTOGRAMS).toSorted()).toEqual(
      Object.keys(COORD_REFERENCE).toSorted(),
    );
    expect(Object.keys(POSITION_PICTOGRAMS).toSorted()).toEqual([...KNOWN_POSITIONS].toSorted());
    expect(Object.keys(STAT_PICTOGRAMS).toSorted()).toEqual([...KNOWN_STATS].toSorted());
    expect(Object.keys(GEOM_PICTOGRAMS).toSorted()).toEqual([...KNOWN_GEOMS].toSorted());
    expect(Object.keys(SCALE_PICTOGRAMS).toSorted()).toEqual(
      scaleReferencePrimaries()
        .map((entry) => entry.slug)
        .toSorted(),
    );

    const allGroups: Readonly<Record<string, Readonly<Record<string, string>>>> = {
      sections: SECTION_PICTOGRAMS,
      facets: FACET_PICTOGRAMS,
      coords: COORD_PICTOGRAMS,
      positions: POSITION_PICTOGRAMS,
      stats: STAT_PICTOGRAMS,
      geoms: GEOM_PICTOGRAMS,
      scales: SCALE_PICTOGRAMS,
    };
    const seenIds = new Map<string, string>();
    for (const [group, map] of Object.entries(allGroups)) {
      for (const [name, svg] of Object.entries(map)) {
        const key = `${group}/${name}`;
        assertValidPictogram(key, svg);
        for (const match of svg.matchAll(/\bid="([^"]+)"/g)) {
          const id = match[1]!;
          expect(
            seenIds.get(id),
            `duplicate SVG id ${id} in ${key} and ${seenIds.get(id)}`,
          ).toBeUndefined();
          seenIds.set(id, key);
        }
        const marks = svg.slice(svg.indexOf("gg-marks"));
        expect(
          /<(?:circle|rect|path|line|polygon|polyline|text)\b/.test(marks),
          `${key} must render marks or axes`,
        ).toBe(true);
      }
    }

    for (const [key, svg] of [
      ["sections/geoms", SECTION_PICTOGRAMS["geoms"]!],
      ["sections/coords", SECTION_PICTOGRAMS["coords"]!],
      ["geoms/blank", GEOM_PICTOGRAMS["blank"]!],
      ["geoms/hline", GEOM_PICTOGRAMS["hline"]!],
      ["geoms/vline", GEOM_PICTOGRAMS["vline"]!],
      ["geoms/rule", GEOM_PICTOGRAMS["rule"]!],
      ["geoms/abline", GEOM_PICTOGRAMS["abline"]!],
      ["coords/cartesian", COORD_PICTOGRAMS["cartesian"]!],
      ["coords/flip", COORD_PICTOGRAMS["flip"]!],
    ] as const) {
      expect(svg, `${key} should render structural axes`).toContain('class="gg-axis');
    }

    expect(SCALE_PICTOGRAMS["color_grey"]).not.toContain("var(--site-accent)");
    expect(SCALE_PICTOGRAMS["color_continuous"]).not.toContain("var(--site-muted)");
    expect(scaleLinePath("x_log10")).toBeDefined();
    expect(scaleLinePath("x_sqrt")).toBeDefined();
    expect(scaleLinePath("x_continuous")).toBeDefined();
    expect(scaleLinePath("x_log10")).not.toBe(scaleLinePath("x_continuous"));
    expect(scaleLinePath("x_sqrt")).not.toBe(scaleLinePath("x_continuous"));
    expect(scaleLinePath("x_log10")).not.toBe(scaleLinePath("x_sqrt"));
  });
});
