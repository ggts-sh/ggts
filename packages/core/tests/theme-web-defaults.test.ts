import { describe, expect, it } from "bun:test";

import { CURRENT_EDITION } from "@ggts-sh/spec";

import { registerAll } from "../src/index.ts";
import { runPipeline } from "../src/pipeline.ts";
import { renderToSVGString } from "../src/render-svg-full.ts";
import { resolveTheme } from "../src/theme.ts";

registerAll();

const rows = [
  { x: 1, y: 1_000_000 },
  { x: 2, y: 2_000_000 },
];
const RUN = { width: 400, height: 300 } as const;
const SYSTEM_SANS =
  'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function chart(edition?: number) {
  return {
    ...(edition !== undefined && { edition }),
    data: { values: rows },
    aes: { x: "x", y: "y" },
    layers: [{ geom: "point" as const }],
    labs: { title: "Revenue", subtitle: "Annual totals", y: "Amount" },
  };
}

describe("web-native appearance editions (#2090, #2091)", () => {
  it("stamps and resolves edition 4 with a system font and readable web defaults", () => {
    expect(CURRENT_EDITION).toBe(4);
    const theme = runPipeline(chart(), RUN).scene.theme;
    expect(theme.fontFamily).toBe(SYSTEM_SANS);
    expect(theme.fontWeight).toBe(400);
    expect(theme.titleWeight).toBe(600);
    expect(theme.subtitleWeight).toBe(400);
    expect(theme.subtitleColor).toBe(theme.axisText);
    expect(theme.captionSize).toBe(11);
    expect(theme.gridX).toBe(false);
    expect(theme.gridY).toBe(true);
    expect(theme.gridDasharray).not.toBe("");
    expect(theme.axisLineX).toBe(true);
  });

  it("keeps editions 1 and 2 on their original default typography", () => {
    const legacy = runPipeline(chart(1), RUN).scene.theme;
    const edition2 = runPipeline(chart(2), RUN).scene.theme;
    expect(legacy.fontFamily).toBe("Helvetica, Arial, sans-serif");
    expect(edition2.fontFamily).toContain("Roboto Condensed");
    expect(edition2.fontWeight).toBe(300);
    expect(edition2.titleWeight).toBe(700);
    expect(edition2.captionSize).toBe(9);
    expect(edition2.gridX).toBe(true);
    expect(edition2.axisLineX).toBe(false);
  });

  it("keeps explicit print-parity themes on their documented tokens", () => {
    expect(resolveTheme("hrbr").fontFamily).toContain("Roboto Condensed");
    expect(resolveTheme("hrbr").fontWeight).toBe(300);
    expect(resolveTheme("hrbr").subtitleColor).toBe(resolveTheme("hrbr").ink);
    expect(resolveTheme("ggplot2").panel).toBe("#ebebeb");
    expect(resolveTheme("bw").showPanelBorder).toBe(true);
    expect(resolveTheme("classic").axisLineX).toBe(true);
    expect(resolveTheme("classic").axisLineY).toBe(true);
  });

  it("uses the custom font profile for headless axis-title clearance", () => {
    const model = runPipeline(
      { ...chart(2), theme: { fontFamily: "Inter, system-ui, sans-serif" } },
      RUN,
    );
    const baseline = runPipeline(
      { ...chart(2), theme: { fontFamily: "Helvetica, Arial, sans-serif" } },
      RUN,
    );
    expect(model.scene.axes.y.titleOffset).toBeGreaterThan(baseline.scene.axes.y.titleOffset!);
  });

  it("defaults subtitleColor to the resolved axisText unless explicitly overridden", () => {
    const derived = runPipeline({ ...chart(), theme: { axisText: "#767676" } }, RUN).scene.theme;
    const explicit = runPipeline(
      { ...chart(), theme: { axisText: "#767676", subtitleColor: "#111111" } },
      RUN,
    ).scene.theme;
    expect(derived.subtitleColor).toBe("#767676");
    expect(explicit.subtitleColor).toBe("#111111");
  });

  it("passes an inherited browser font through to SVG", () => {
    const svg = renderToSVGString({ ...chart(), theme: { fontFamily: "inherit" } }, RUN);
    expect(svg).toContain('font-family="inherit"');
  });

  it("defaults web captions left and print-theme captions right", () => {
    expect(runPipeline(chart(3), RUN).scene.theme.captionAlign).toBe("right");
    expect(runPipeline(chart(), RUN).scene.theme.captionAlign).toBe("left");
    expect(resolveTheme().captionAlign).toBe("left");
    expect(resolveTheme("ggplot2").captionAlign).toBe("right");
    expect(resolveTheme({ captionAlign: "right" }).captionAlign).toBe("right");
    expect(resolveTheme({ name: "ggplot2", captionAlign: "left" }).captionAlign).toBe("left");
  });

  it("renders subtitleColor and tabular numeric defaults in SVG", () => {
    const model = runPipeline({ ...chart(), theme: { subtitleColor: "#5a5a5a" } }, RUN);
    const svg = renderToSVGString({ ...chart(), theme: { subtitleColor: "#5a5a5a" } }, RUN);
    expect(model.scene.theme.subtitleColor).toBe("#5a5a5a");
    expect(svg).toContain('font-variant-numeric="tabular-nums"');
    expect(svg).toContain('fill="var(--gg-subtitleColor, #5a5a5a)"');
  });
});
