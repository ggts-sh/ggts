/**
 * Cross-renderer SVG parity tests comparing Svelte SceneView/Batch against
 * core renderToSVGString and mountSceneSvg for gradients, glows, px()
 * formatting, rounded muted opacity, XML escaping, and paint-def updates.
 */
import { fromPartial } from "@total-typescript/shoehorn";
import { describe, expect, it } from "vitest";

import {
  formatFocusOpacity,
  type BatchInteractionMask,
  type PointsBatch,
  type Scene,
  type ThemeTokens,
} from "@ggts-sh/core";
import { runScene } from "@ggts-sh/core/headless";
import { mountSceneSvg } from "@ggts-sh/core/svg-live";
import { aes, fillPaintLinear, gg, glow, strokePaintLinear, type SpecInput } from "@ggts-sh/spec";

import "../../src/lib/host-init.js";
import Batch from "../../src/lib/scene/Batch.svelte";
import SceneView from "../../src/lib/scene/SceneView.svelte";
import { elementsText, markElements } from "../../src/lib/scene/mark-elements.js";
import { modelFor } from "../helpers/model.js";
import { render } from "../helpers/render.js";

const ribbonSpec: SpecInput = gg(
  { x: [1, 2, 3], lo: [1.111, 2.222, 1.555], hi: [3.333, 4.444, 3.666] },
  aes({ x: "x", ymin: "lo", ymax: "hi" }),
)
  .geomRibbon({
    alpha: 0.777,
    outline: "both",
    fillPaint: fillPaintLinear({
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 1,
      stops: [
        { offset: 0, color: "#1f77b4" },
        { offset: 1, color: "#ff7f0e" },
      ],
      fallback: "#1f77b4",
    }),
    strokePaint: strokePaintLinear({
      x1: 0,
      y1: 0,
      x2: 1,
      y2: 0,
      space: "panel",
      stops: [
        { offset: 0, color: "#111111" },
        { offset: 1, color: "#eeeeee" },
      ],
      fallback: "#111111",
    }),
    glow: glow({ color: "#00aaff", radius: 6, opacity: 0.4 }),
  })
  .spec();

const plainRibbonSpec: SpecInput = gg(
  { x: [1, 2, 3], lo: [1.111, 2.222, 1.555], hi: [3.333, 4.444, 3.666] },
  aes({ x: "x", ymin: "lo", ymax: "hi" }),
)
  .geomRibbon({ alpha: 0.777, outline: "both" })
  .spec();

const segmentPaintSpec: SpecInput = gg(
  { x: [0.1234], y: [0.5678], xend: [1.2345], yend: [1.8765] },
  aes({ x: "x", y: "y", xend: "xend", yend: "yend" }),
)
  .geomSegment({
    strokePaint: strokePaintLinear({
      x1: 0,
      y1: 0,
      x2: 1,
      y2: 0,
      space: "panel",
      stops: [
        { offset: 0, color: "#111111" },
        { offset: 1, color: "#eeeeee" },
      ],
      fallback: "#111111",
    }),
    glow: glow({ color: "#00aaff", radius: 5, opacity: 0.5 }),
  })
  .spec();

function normalizeIds(svg: Element, scope: string): string {
  const html = svg.outerHTML.replaceAll(/<!--.*?-->/g, "").replaceAll(/ svelte-[\w-]+/g, "");
  return scope === "" ? html : html.replaceAll(scope, "");
}

function liveElement(scene: Scene, idPrefix: string): SVGSVGElement {
  const host = document.createElement("div");
  const handle = mountSceneSvg(host, scene, { idPrefix });
  const clone = handle.svg.cloneNode(true) as SVGSVGElement;
  handle.destroy();
  return clone;
}

describe("Svelte SVG parity with core static and live renderers (#2304)", () => {
  it("emits namespaced paint defs, gradient refs, and glow filters matching core live SVG", () => {
    for (const spec of [ribbonSpec, segmentPaintSpec]) {
      const model = modelFor(spec, { width: 320, height: 200 });
      const { container } = render(SceneView, { scene: model.scene });
      const svg = container.querySelector("svg.gg-plot")!;
      const defs = svg.querySelector(":scope > defs")!;
      const clipId = defs.querySelector("clipPath")!.id;
      const scope = clipId.replace(/clip-\d+$/, "");
      expect(scope).not.toBe("");

      const live = liveElement(model.scene, scope.slice(0, -1));
      const svelteGradIds = [...defs.querySelectorAll("linearGradient, radialGradient")].map(
        (el) => el.id,
      );
      const liveGradIds = [
        ...live.querySelectorAll("defs linearGradient, defs radialGradient"),
      ].map((el) => el.id);
      expect(svelteGradIds).toEqual(liveGradIds);
      expect(svelteGradIds.length).toBeGreaterThan(0);

      const svelteFilterIds = [...defs.querySelectorAll("filter")].map((el) => el.id);
      const liveFilterIds = [...live.querySelectorAll("defs filter")].map((el) => el.id);
      expect(svelteFilterIds).toEqual(liveFilterIds);
      expect(svelteFilterIds).toHaveLength(1);

      const svelteGlowGroups = [...svg.querySelectorAll("g.gg-batch[filter]")].map((g) =>
        g.getAttribute("filter"),
      );
      const liveGlowGroups = [...live.querySelectorAll("g.gg-batch[filter]")].map((g) =>
        g.getAttribute("filter"),
      );
      expect(svelteGlowGroups).toEqual(liveGlowGroups);

      const sveltePaintAttrs = [...svg.querySelectorAll("[fill^='url('], [stroke^='url(']")].map(
        (el) => [el.getAttribute("fill"), el.getAttribute("stroke")],
      );
      const livePaintAttrs = [...live.querySelectorAll("[fill^='url('], [stroke^='url(']")].map(
        (el) => [el.getAttribute("fill"), el.getAttribute("stroke")],
      );
      expect(sveltePaintAttrs).toEqual(livePaintAttrs);
      expect(sveltePaintAttrs.length).toBeGreaterThan(0);
      model.dispose();
    }
  });

  it("updates paint defs on rerender without dropping clipPath elements", async () => {
    const plainModel = modelFor(plainRibbonSpec, { width: 320, height: 200 });
    const paintedModel = modelFor(ribbonSpec, { width: 320, height: 200 });
    const view = render(SceneView, { scene: plainModel.scene });
    const defs = () => view.container.querySelector("svg.gg-plot > defs")!;
    const clipBefore = defs().querySelector("clipPath")!;
    expect(defs().querySelectorAll("linearGradient, filter")).toHaveLength(0);

    await view.rerender({ scene: paintedModel.scene });
    expect(defs().querySelector("clipPath")).toBe(clipBefore);
    expect(defs().querySelectorAll("linearGradient").length).toBeGreaterThanOrEqual(2);
    expect(defs().querySelectorAll("filter")).toHaveLength(1);

    await view.rerender({ scene: plainModel.scene });
    expect(defs().querySelector("clipPath")).toBe(clipBefore);
    expect(defs().querySelectorAll("linearGradient, filter")).toHaveLength(0);

    plainModel.dispose();
    paintedModel.dispose();
  });

  it("formats coordinates, sizes, widths, and batch opacity with core px() two-decimal parity", () => {
    const scene = runScene(
      {
        data: {
          values: [
            { x: 1.1234, y: 2.3456, label: "A", g: "one" },
            { x: 2.7891, y: 3.9876, label: "B", g: "two" },
          ],
        },
        aes: { x: "x", y: "y", color: "g" },
        layers: [
          { geom: "point", params: { size: 3.4567, alpha: 0.777, shape: "diamond" } },
          {
            geom: "text",
            aes: { label: "label" },
            params: { size: 11.456, alpha: 0.666 },
          },
        ],
      },
      { width: 320.456, height: 200.123 },
    );
    const { container } = render(SceneView, { scene });
    const svg = container.querySelector("svg.gg-plot")!;
    const live = liveElement(scene, "");

    expect(svg.getAttribute("width")).toBe(live.getAttribute("width"));
    expect(svg.getAttribute("height")).toBe(live.getAttribute("height"));
    expect(svg.getAttribute("viewBox")).toBe(live.getAttribute("viewBox"));
    expect(svg.getAttribute("font-size")).toBe(live.getAttribute("font-size"));

    const sveltePanel = svg.querySelector("g.gg-panel")!;
    const livePanel = live.querySelector("g.gg-panel")!;
    expect(sveltePanel.getAttribute("transform")).toBe(livePanel.getAttribute("transform"));

    const svelteClipRect = svg.querySelector("defs clipPath rect")!;
    const liveClipRect = live.querySelector("defs clipPath rect")!;
    expect(svelteClipRect.getAttribute("width")).toBe(liveClipRect.getAttribute("width"));
    expect(svelteClipRect.getAttribute("height")).toBe(liveClipRect.getAttribute("height"));

    const svelteBatches = [...svg.querySelectorAll("g.gg-batch")];
    const liveBatches = [...live.querySelectorAll("g.gg-batch")];
    expect(svelteBatches).toHaveLength(liveBatches.length);
    for (const [i, batchEl] of svelteBatches.entries()) {
      const liveBatch = liveBatches[i];
      expect(batchEl.getAttribute("fill-opacity")).toBe(liveBatch.getAttribute("fill-opacity"));
      expect(batchEl.getAttribute("stroke-opacity")).toBe(liveBatch.getAttribute("stroke-opacity"));
      expect(batchEl.getAttribute("opacity")).toBe(liveBatch.getAttribute("opacity"));
      expect(batchEl.getAttribute("font-size")).toBe(liveBatch.getAttribute("font-size"));
      const svelteMarks = [...batchEl.children];
      const liveMarks = [...liveBatch.children];
      expect(svelteMarks).toHaveLength(liveMarks.length);
      for (const [j, mark] of svelteMarks.entries()) {
        for (const attr of ["d", "x", "y", "cx", "cy", "r", "width", "height", "font-size"]) {
          expect(mark.getAttribute(attr), `batch ${i} mark ${j} ${attr}`).toBe(
            liveMarks[j].getAttribute(attr),
          );
        }
      }
    }
    expect(normalizeIds(svg.querySelector("g.gg-batch.gg-points")!, "")).toBe(
      normalizeIds(live.querySelector("g.gg-batch.gg-points")!, ""),
    );
  });

  it("rounds alpha * interactionMuted to two decimals and keeps 0.997 emitted as 1", () => {
    const theme = fromPartial<ThemeTokens>({
      ink: "#111111",
      accent: "#3366ff",
      paper: "#ffffff",
      interactionMuted: 0.25,
    });
    const batch: PointsBatch = {
      kind: "points",
      layerIndex: 0,
      panelIndex: 0,
      positions: Float32Array.from([10, 20, 30, 40]),
      rowIndex: Uint32Array.from([0, 1]),
      size: 3,
      shape: "circle",
      fill: "#111111",
      alpha: 1,
      alphas: Float32Array.from([0.62, 0.997]),
    };
    const mask: BatchInteractionMask = {
      primitiveCount: 2,
      focusedCount: 1,
      isFocused: (index) => index === 1,
    };
    const { container } = render(Batch, { batch, theme, focusMask: mask });
    const circles = [...container.querySelectorAll("circle")];
    // Index 0 (alpha 0.62f * 0.25 ≈ 0.155 -> "0.16") precedes focused index 1 (alpha 0.997 -> "1").
    expect(circles[0].getAttribute("opacity")).toBe("0.16");
    expect(circles[1].getAttribute("opacity")).toBe("1");
    expect(formatFocusOpacity(0.7, false, 0.25)).toBe("0.18");
  });

  it("matches core escapeXML escaping including > in text and attributes", () => {
    const theme = fromPartial<ThemeTokens>({
      ink: "#111111",
      accent: "#3366ff",
      paper: "#ffffff",
      interactionMuted: 0.36,
    });
    const batch = {
      kind: "glyphs" as const,
      layerIndex: 0,
      panelIndex: 0,
      positions: Float32Array.from([10, 20]),
      rowIndex: Uint32Array.from([0]),
      texts: [`a < b > c & "d"`],
      color: `"<&>"`,
      size: 12,
      anchor: "start" as const,
      alpha: 1,
    };
    const markup = elementsText(markElements(batch, theme), null, theme);
    expect(markup).toContain(`fill="&quot;&lt;&amp;&gt;&quot;"`);
    expect(markup).toContain(`>a &lt; b &gt; c &amp; &quot;d&quot;</text>`);
  });
});
