import { describe, expect, it } from "bun:test";

import { aes, gg, type PortableSpec } from "@ggts-sh/spec";

import { renderToSVGString } from "../src/render-svg-full.ts";
import { resolveTheme } from "../src/theme.ts";

const size = { width: 320, height: 200 };
const halo = { halo: true, haloWidth: 4, haloColor: "#f8fafc" };
const rows = { x: [1], y: [2], label: ["A"] };
const mapping = aes({ x: "x", y: "y", label: "label" });

function glyphsGroup(svg: string): string {
  return svg.match(/<g class="gg-batch gg-glyphs"[\s\S]*?<\/g>/)?.[0] ?? "";
}

function textSpec(theme?: PortableSpec["theme"]): PortableSpec {
  return {
    ...gg(rows, mapping).geomText({ halo: true }).spec(),
    ...(theme === undefined ? {} : { theme }),
  };
}

describe("text halo SVG rendering", () => {
  it("renders explicit halos for text, label, and sf_text", () => {
    const point = JSON.stringify({ type: "Point", coordinates: [1, 2] });
    const specs = [
      gg(rows, mapping).geomText(halo).spec(),
      gg(rows, mapping).geomLabel(halo).spec(),
      gg({ geometry: [point], label: ["A"] }, aes({ label: "label" }))
        .geomSfText(halo)
        .spec(),
    ];

    for (const spec of specs) {
      const group = glyphsGroup(renderToSVGString(spec, size));
      expect(group, spec.layers[0]?.geom).toContain('paint-order="stroke"');
      expect(group, spec.layers[0]?.geom).toContain('stroke-linejoin="round"');
      expect(group, spec.layers[0]?.geom).toContain('stroke="#f8fafc"');
      expect(group, spec.layers[0]?.geom).toContain('stroke-width="4"');
    }
  });

  it("uses the panel color and default width for ThemeDark", () => {
    const group = glyphsGroup(renderToSVGString(textSpec("dark"), size));
    expect(group).toContain(`stroke="var(--gg-panel, ${resolveTheme("dark").panel})"`);
    expect(group).toContain('stroke-width="3"');
  });

  it("tracks tinted panel and paper colors", () => {
    const panel = glyphsGroup(
      renderToSVGString(textSpec({ name: "light", panel: "#eef2ff" }), size),
    );
    expect(panel).toContain('stroke="var(--gg-panel, #eef2ff)"');

    const paper = glyphsGroup(
      renderToSVGString(textSpec({ name: "light", panel: "none", paper: "#fff7ed" }), size),
    );
    expect(paper).toContain('stroke="var(--gg-paper, #fff7ed)"');
  });

  it("falls back to white when panel and paper are transparent", () => {
    const group = glyphsGroup(
      renderToSVGString(textSpec({ name: "light", panel: "none", paper: "none" }), size),
    );
    expect(group).toContain('stroke="#ffffff"');
  });

  it("omits halo paint when disabled", () => {
    const svg = renderToSVGString(
      gg(rows, mapping)
        .geomText({ ...halo, halo: false })
        .spec(),
      size,
    );
    const group = glyphsGroup(svg);
    expect(group).not.toContain("paint-order");
    expect(group).not.toContain("stroke-linejoin");
    expect(group).not.toContain("stroke-width");
  });
});
