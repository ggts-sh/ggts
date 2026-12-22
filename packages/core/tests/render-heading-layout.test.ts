import { describe, expect, it } from "bun:test";

import type { SpecInput } from "@ggts-sh/spec";

import { MetricsTableMeasurer } from "../src/layout/measure.ts";
import { FONT_METRICS } from "../src/layout/font-metrics.ts";
import { renderToSVGString } from "../src/render-svg-full.ts";
import { runPipeline } from "../src/pipeline.ts";
import { registerAll } from "../src/index.ts";

registerAll();

const RUN = { width: 375, height: 400 } as const;
const LONG_TITLE = "A deliberately long chart title that wraps at narrow viewport widths";
const LONG_SUBTITLE = "A detailed subtitle with enough words to continue onto another line";
const LONG_CAPTION = "Source: a deliberately long attribution that must stay inside the figure";

function chart(theme: SpecInput["theme"], facet?: SpecInput["facet"]): SpecInput {
  return {
    data: {
      values: [
        { x: 1, y: 10, group: "a" },
        { x: 2, y: 20, group: "b" },
      ],
    },
    aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "group" } },
    layers: [{ geom: "point" }],
    labs: { title: LONG_TITLE, subtitle: LONG_SUBTITLE, caption: LONG_CAPTION },
    guides: { color: { type: "legend", position: "top" } },
    theme,
    ...(facet !== undefined && { facet }),
  };
}

function textAttributes(svg: string, className: string) {
  const match = svg.match(new RegExp(`<text class="${className}"([^>]*)>`));
  expect(match).not.toBeNull();
  const attributes = match![1]!;
  return {
    x: Number(attributes.match(/ x="([\d.-]+)"/)?.[1]),
    y: Number(attributes.match(/ y="([\d.-]+)"/)?.[1]),
    anchor: attributes.match(/ text-anchor="([^"]+)"/)?.[1],
  };
}

function headingLines(svg: string, className: string): string[] {
  const match = svg.match(new RegExp(`<text class="${className}"[^>]*>([\\s\\S]*?)</text>`));
  expect(match).not.toBeNull();
  const content = match![1]!;
  const tspans = [...content.matchAll(/<tspan[^>]*>([\s\S]*?)<\/tspan>/g)].map((m) => m[1]!);
  return tspans.length === 0 ? [content] : tspans;
}

function panelY(svg: string): number {
  return Number(svg.match(/class="gg-panel"[^>]*transform="translate\([\d.]+,([\d.]+)\)/)?.[1]);
}

describe("plot heading layout (#2091)", () => {
  it.each([
    ["single panel", undefined],
    ["wrap", { wrap: { field: "group" } }],
  ] as const)(
    "aligns plot headings and captions to the outer figure with facet %s",
    (_label, facet) => {
      const svg = renderToSVGString(
        chart({ titlePosition: "plot", captionPosition: "plot", captionAlign: "left" }, facet),
        RUN,
      );
      expect(textAttributes(svg, "gg-title").x).toBe(4);
      expect(textAttributes(svg, "gg-subtitle").x).toBe(4);
      expect(textAttributes(svg, "gg-caption")).toMatchObject({ x: 4, anchor: "start" });
    },
  );

  it("keeps print-theme captions right aligned and supports panel alignment", () => {
    const svg = renderToSVGString(
      chart({ name: "ggplot2", titlePosition: "panel", captionPosition: "panel" }),
      RUN,
    );
    const model = runPipeline(chart({ name: "ggplot2", captionPosition: "panel" }), RUN);
    const panel = model.scene.panels[0]!;
    const caption = textAttributes(svg, "gg-caption");
    expect(caption.anchor).toBe("end");
    expect(caption.x).toBeCloseTo(
      (panel.allocation?.x ?? panel.x) + (panel.allocation?.width ?? panel.width),
    );
    expect(textAttributes(svg, "gg-title").x).toBe(panel.allocation?.x ?? panel.x);
  });

  it("wraps all headings losslessly inside 375px and clears top legends and panels", () => {
    const spec = chart({ titlePosition: "plot", captionPosition: "plot", captionAlign: "left" });
    const svg = renderToSVGString(spec, RUN);
    const model = runPipeline(spec, RUN);
    const measurer = new MetricsTableMeasurer(FONT_METRICS, model.scene.theme.fontFamily);
    for (const [className, text, fontSize] of [
      ["gg-title", LONG_TITLE, model.scene.theme.titleSize],
      ["gg-subtitle", LONG_SUBTITLE, model.scene.theme.subtitleSize],
      ["gg-caption", LONG_CAPTION, model.scene.theme.captionSize],
    ] as const) {
      const lines = headingLines(svg, className);
      expect(lines.length).toBeGreaterThan(1);
      expect(lines.join("")).toBe(text);
      for (const line of lines) {
        expect(measurer.measureWidth(line, fontSize)).toBeLessThanOrEqual(367);
      }
    }

    const subtitle = textAttributes(svg, "gg-subtitle");
    const subtitleLineCount = headingLines(svg, "gg-subtitle").length;
    const subtitleBottom =
      subtitle.y + (subtitleLineCount - 1) * measurer.measureHeight(model.scene.theme.subtitleSize);
    const legendY = Number(
      svg.match(/class="gg-legend[^>]*transform="translate\([\d.]+,([\d.]+)\)/)?.[1],
    );
    expect(legendY).toBeGreaterThanOrEqual(subtitleBottom);
    expect(panelY(svg)).toBeGreaterThan(subtitleBottom);

    const caption = textAttributes(svg, "gg-caption");
    const captionLineCount = headingLines(svg, "gg-caption").length;
    const captionBottom =
      caption.y + (captionLineCount - 1) * measurer.measureHeight(model.scene.theme.captionSize);
    expect(captionBottom).toBeLessThan(RUN.height);
  });

  it.each(["", "Short title"])("fits panel-aligned subtitles with title %s", (title) => {
    const base = chart({ name: "ggplot2", titlePosition: "panel" });
    const spec = {
      ...base,
      labs: { ...base.labs, title, subtitle: `${LONG_SUBTITLE} with additional detail` },
    };
    const model = runPipeline(spec, RUN);
    const svg = renderToSVGString(spec, RUN);
    const panel = model.scene.panels[0]!;
    const available = RUN.width - (panel.allocation?.x ?? panel.x) - 4;
    const measurer = new MetricsTableMeasurer(FONT_METRICS, model.scene.theme.fontFamily);
    expect(headingLines(svg, "gg-subtitle").length).toBeGreaterThan(1);
    for (const line of headingLines(svg, "gg-subtitle")) {
      expect(measurer.measureWidth(line, model.scene.theme.subtitleSize)).toBeLessThanOrEqual(
        available,
      );
    }
  });

  it("preserves heading whitespace and explicit line breaks", () => {
    const base = chart({ titlePosition: "plot" });
    const svg = renderToSVGString({ ...base, labs: { ...base.labs, title: "  A  B\nC  " } }, RUN);
    expect(headingLines(svg, "gg-title")).toEqual(["  A  B", "C  "]);
  });

  it("wraps panel-aligned headings within the space beside the panel origin", () => {
    const spec = chart({ name: "ggplot2", titlePosition: "panel", captionPosition: "panel" });
    const model = runPipeline(spec, RUN);
    const svg = renderToSVGString(spec, RUN);
    const panel = model.scene.panels[0]!;
    const panelX = panel.allocation?.x ?? panel.x;
    const available = RUN.width - panelX - 4;
    const measurer = new MetricsTableMeasurer(FONT_METRICS, model.scene.theme.fontFamily);
    expect(headingLines(svg, "gg-title").length).toBeGreaterThan(1);
    for (const line of headingLines(svg, "gg-title")) {
      expect(measurer.measureWidth(line, model.scene.theme.titleSize)).toBeLessThanOrEqual(
        available,
      );
    }
  });
});
