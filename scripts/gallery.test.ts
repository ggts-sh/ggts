import { describe, expect, test } from "bun:test";

import {
  FEATURED_EXAMPLES,
  INTERNAL_GALLERY_FIXTURES,
  galleryCatalog,
  toGalleryEntry,
  type GalleryEntry,
} from "../apps/docs/src/lib/catalog/gallery.js";
import {
  filterGallery,
  parseGalleryFilter,
  rankRelatedExamples,
  serializeGalleryFilter,
  type GalleryFilter,
} from "../apps/docs/src/lib/gallery-filter.js";
import { EXAMPLE_TASKS, EXAMPLES } from "../examples/manifest.js";

const EXPECTED_EXCLUDED = [
  "blank/axes-only",
  "blank/domain-expand",
  "col/long-labels",
  "col/mixed-outlier-labels",
  "crossbar/boxes",
  "errorbar/caps",
  "jitter/spread",
  "label/basic",
  "linerange/stems",
  "pointrange/midpoints",
  "qq/cloud",
  "qq_line/match",
  "rug/ticks",
  "spoke/rays",
  "step/stairs",
  "text/labels",
] as const;

const PUBLIC_EXAMPLES = EXAMPLES.filter((entry) => !INTERNAL_GALLERY_FIXTURES.has(entry.id));
const ENTRIES = galleryCatalog(EXAMPLES);
const ALL: GalleryFilter = { query: "", task: "", tag: "" };

function ids(filter: Partial<GalleryFilter>): string[] {
  return filterGallery(ENTRIES, { ...ALL, ...filter }).map((entry) => entry.id);
}

describe("gallery catalog", () => {
  test("excludes internal fixtures and keeps the remaining examples once, featured first", () => {
    const catalog = ENTRIES.map((entry) => entry.id);
    expect([...INTERNAL_GALLERY_FIXTURES].toSorted()).toEqual([...EXPECTED_EXCLUDED]);
    for (const id of EXPECTED_EXCLUDED) {
      expect(catalog).not.toContain(id);
    }
    expect(catalog.slice(0, 6)).toEqual([...FEATURED_EXAMPLES]);
    expect(FEATURED_EXAMPLES).not.toContain("boxplot/violin");
    expect(FEATURED_EXAMPLES).not.toContain("sf/labels");
    expect(catalog.toSorted()).toEqual(PUBLIC_EXAMPLES.map((entry) => entry.id).toSorted());
    expect(catalog).toHaveLength(EXAMPLES.length - EXPECTED_EXCLUDED.length);
  });

  test("gives each example its preview, dimensions, embedded-title flag, and paper color", () => {
    const byId = new Map(ENTRIES.map((entry) => [entry.id, entry]));
    for (const entry of ENTRIES) {
      expect(entry.previewPath).toBe(`/previews/${entry.id.replaceAll("/", "-")}-light.png`);
      expect(entry.previewWidth).toBeGreaterThan(0);
      expect(entry.previewHeight).toBeGreaterThan(0);
    }
    expect(byId.get("hex/basic")?.paper).toBe("#ffffff");
    expect(byId.get("line/multi-series")?.paper).toBe("#d5e4eb");
    expect(Number.parseInt(byId.get("point/abline-identity")!.paper.slice(1, 3), 16)).toBeLessThan(
      64,
    );
    expect(byId.get("tile/heatmap")).toMatchObject({ previewWidth: 1200, previewHeight: 380 });
    expect(byId.get("interaction/legend-focus")).toMatchObject({
      previewWidth: 960,
      previewHeight: 310,
    });
    expect(byId.get("path/trajectory")).toMatchObject({ previewWidth: 960, previewHeight: 718 });
    expect(byId.get("interaction/linked-views")).toMatchObject({
      previewWidth: 640,
      previewHeight: 736,
    });
    expect(byId.get("showcase/kyoto-sakura")?.hasEmbeddedTitle).toBe(false);
    expect(byId.get("tile/heatmap")?.hasEmbeddedTitle).toBe(true);
  });
});

describe("gallery filter", () => {
  test("puts each public example in the group of one task", () => {
    const grouped = EXAMPLE_TASKS.flatMap((task) => ids({ task }));
    expect(grouped).toHaveLength(PUBLIC_EXAMPLES.length);
    expect(new Set(grouped).size).toBe(PUBLIC_EXAMPLES.length);
    expect(ids({ task: "Maps" })).toContain("path/trajectory");
    expect(ids({ task: "Trends" })).toContain("line/multi-series");
    expect(ids({ task: "Rankings" })).toContain("bar/horizontal");
    expect(ids({ task: "Interactions" })).toContain("interaction/linked-views");
  });

  test("finds an example by words from its id, title, description, task, or tags", () => {
    expect(ids({})).toHaveLength(PUBLIC_EXAMPLES.length);
    expect(ids({ query: "  MULTI-series\t line " })).toContain("line/multi-series");
    expect(ids({ query: "choropleth maps" })).toEqual(["map/choropleth", "polygon/regions"]);
    expect(ids({ query: "no such chart" })).toEqual([]);
    for (const { id, name } of ENTRIES) expect(ids({ query: name })).toContain(id);
  });

  test("applies the task, the tag, and the query together", () => {
    const found = filterGallery(ENTRIES, { query: "stack", task: "Rankings", tag: "palette" });
    expect(found.map((entry) => entry.id)).toEqual(["bar/stacked"]);
  });

  test("reads and writes the address, and keeps its other parameters", () => {
    const params = new URLSearchParams("vr=1&q=old&task=maps&category=bar");
    const filter: GalleryFilter = { query: "legend", task: "Rankings", tag: "fill" };
    const written = serializeGalleryFilter(filter, params);
    expect(written.toString()).toBe("vr=1&q=legend&task=rankings&tag=fill");
    expect(parseGalleryFilter(written, ENTRIES)).toEqual({ filter, unknown: false });
    expect(serializeGalleryFilter(ALL, written).toString()).toBe("vr=1");
    expect(parseGalleryFilter(new URLSearchParams(), ENTRIES)).toEqual({
      filter: ALL,
      unknown: false,
    });
  });

  test("ignores a task or a tag that no example has, and says so", () => {
    for (const search of ["task=lines&q=legend", "tag=nope&q=legend", "category=bar&q=legend"]) {
      expect(parseGalleryFilter(new URLSearchParams(search), ENTRIES)).toEqual({
        filter: { ...ALL, query: "legend" },
        unknown: true,
      });
    }
  });
});

function related(id: string, entries = ENTRIES, limit?: number): string[] {
  return rankRelatedExamples(id, entries, limit).map((entry) => entry.id);
}

function fixture(id: string, category: string, tags: string[]): GalleryEntry {
  return { ...ENTRIES[0]!, id, category, tags };
}

describe("related examples", () => {
  test("gives three other examples, with the same category first", () => {
    for (const { id } of ENTRIES) {
      const found = related(id);
      expect(found).toHaveLength(3);
      expect(found).not.toContain(id);
    }
    expect(related("bar/stacked")[0]).toStartWith("bar/");
    expect(related("interaction/linked-views")[0]).toStartWith("interaction/");
  });

  test("returns only public related examples when given a hidden internal fixture", () => {
    const hidden = EXAMPLES.find((entry) => entry.id === "blank/axes-only")!;
    const found = related("blank/axes-only", [...ENTRIES, toGalleryEntry(hidden)]);
    expect(found).toHaveLength(3);
    for (const id of found) {
      expect(INTERNAL_GALLERY_FIXTURES.has(id)).toBe(false);
    }
  });

  test("adds one point for each shared tag and two for the category, and keeps ties in order", () => {
    const entries = [
      fixture("none", "point", []),
      fixture("current", "bar", ["a", "b", "c"]),
      fixture("category", "bar", []),
      fixture("two tags", "point", ["a", "b"]),
      fixture("three tags", "point", ["a", "b", "c"]),
    ];
    expect(related("current", entries, 4)).toEqual(["three tags", "category", "two tags", "none"]);
  });
});
