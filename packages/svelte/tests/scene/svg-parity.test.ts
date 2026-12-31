/**
 * Cross-renderer SVG parity tests comparing Svelte SceneView/Batch against
 * core renderToSVGString (static SVG) and mountSceneSvg (core live SVG) for
 * linear/radial gradients, glows, px() formatting across all mark kinds,
 * rounded muted opacity, XML escaping, mode="marks" paint scoping, and SSR
 * hydration reconciliation.
 */
import { fromPartial } from "@total-typescript/shoehorn";
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";

import { formatFocusOpacity } from "@ggts-sh/core/internal";
import {
  renderToSVGString,
  runPipeline,
  type GlyphsBatch,
  type PointsBatch,
  type RectsBatch,
  type Scene,
  type ThemeTokens,
  type BatchInteractionMask,
} from "@ggts-sh/core";
import { mountSceneSvg } from "@ggts-sh/core/svg-live";
import {
  aes,
  fillPaintLinear,
  fillPaintRadial,
  gg,
  glow,
  strokePaintLinear,
  type SpecInput,
} from "@ggts-sh/spec";

import "../../src/lib/host-init.js";
import Batch from "../../src/lib/scene/Batch.svelte";
import SceneView from "../../src/lib/scene/SceneView.svelte";
import { hydrateSsrFixture } from "../helpers/hydration.js";
import { render } from "../helpers/render.js";

const SIZE = { width: 320, height: 200 } as const;

const linearFill = fillPaintLinear({
  x1: 0,
  y1: 0,
  x2: 0,
  y2: 1,
  stops: [
    { offset: 0, color: "#1f77b4" },
    { offset: 1, color: "#ff7f0e" },
  ],
  fallback: "#1f77b4",
});

const radialFill = fillPaintRadial({
  cx: 0.5,
  cy: 0.5,
  r: 0.5,
  stops: [
    { offset: 0, color: "#ff0000" },
    { offset: 1, color: "#0000ff" },
  ],
  fallback: "#880088",
});

const linearStroke = strokePaintLinear({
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
});

const ribbonSpec: SpecInput = gg(
  { x: [1, 2, 3], lo: [1.111, 2.222, 1.555], hi: [3.333, 4.444, 3.666] },
  aes({ x: "x", ymin: "lo", ymax: "hi" }),
)
  .geomRibbon({
    alpha: 0.777,
    outline: "both",
    fillPaint: linearFill,
    strokePaint: linearStroke,
    glow: glow({ color: "#00aaff", radius: 6, opacity: 0.4 }),
  })
  .spec();

const radialRibbonSpec: SpecInput = gg(
  { x: [1, 2, 3], lo: [1, 2, 1.5], hi: [3, 4, 3.5] },
  aes({ x: "x", ymin: "lo", ymax: "hi" }),
)
  .geomRibbon({
    fillPaint: radialFill,
    glow: glow({ color: "#00ffaa", radius: 4, opacity: 0.5 }),
  })
  .spec();

const plainRibbonSpec: SpecInput = gg(
  { x: [1, 2, 3], lo: [1.111, 2.222, 1.555], hi: [3.333, 4.444, 3.666] },
  aes({ x: "x", ymin: "lo", ymax: "hi" }),
)
  .geomRibbon({ alpha: 0.777, outline: "both" })
  .spec();

const strokedLinePaintSpec: SpecInput = gg(
  { x: [1, 2, 3], y: [1.234, 2.345, 1.987] },
  aes({ x: "x", y: "y" }),
)
  .geomLine({
    strokePaint: linearStroke,
    glow: glow({ color: "#aa00ff", radius: 3, opacity: 0.6 }),
  })
  .spec();

const segmentPaintSpec: SpecInput = gg(
  { x: [0.1234], y: [0.5678], xend: [1.2345], yend: [1.8765] },
  aes({ x: "x", y: "y", xend: "xend", yend: "yend" }),
)
  .geomSegment({
    strokePaint: linearStroke,
    glow: glow({ color: "#00aaff", radius: 5, opacity: 0.5 }),
  })
  .spec();

const COMPARED_ATTRS = [
  "d",
  "x",
  "y",
  "cx",
  "cy",
  "r",
  "x1",
  "y1",
  "x2",
  "y2",
  "width",
  "height",
  "font-size",
  "stroke-width",
  "stroke-dasharray",
  "rx",
  "ry",
  "fill-rule",
  "filter",
  "stroke",
  "fill",
  "opacity",
  "fill-opacity",
  "stroke-opacity",
] as const;

function normalizeScope(value: string | null, scope: string): string | null {
  if (value === null) return null;
  return scope === "" ? value : value.replaceAll(scope, "");
}

function parseStaticSvg(spec: SpecInput, size: { width: number; height: number }): SVGSVGElement {
  const doc = new DOMParser().parseFromString(renderToSVGString(spec, size), "image/svg+xml");
  return doc.documentElement as unknown as SVGSVGElement;
}

function liveElement(scene: Scene, idPrefix: string): SVGSVGElement {
  const host = document.createElement("div");
  const handle = mountSceneSvg(host, scene, { idPrefix });
  const clone = handle.svg.cloneNode(true) as SVGSVGElement;
  handle.destroy();
  return clone;
}

function assertBatchesMatch(
  svelteSvg: Element,
  refSvg: Element,
  svelteScope: string,
  refScope: string,
): void {
  const svelteBatches = [...svelteSvg.querySelectorAll("g.gg-batch")];
  const refBatches = [...refSvg.querySelectorAll("g.gg-batch")];
  expect(svelteBatches).toHaveLength(refBatches.length);
  for (const [i, svelteBatch] of svelteBatches.entries()) {
    const refBatch = refBatches[i];
    for (const attr of ["fill-opacity", "stroke-opacity", "opacity", "font-size", "filter"]) {
      expect(
        normalizeScope(svelteBatch.getAttribute(attr), svelteScope),
        `batch ${i} ${attr}`,
      ).toBe(normalizeScope(refBatch.getAttribute(attr), refScope));
    }
    const svelteMarks = [...svelteBatch.children];
    const refMarks = [...refBatch.children];
    expect(svelteMarks).toHaveLength(refMarks.length);
    for (const [j, svelteMark] of svelteMarks.entries()) {
      const refMark = refMarks[j];
      expect(svelteMark.tagName).toBe(refMark.tagName);
      for (const attr of COMPARED_ATTRS) {
        expect(
          normalizeScope(svelteMark.getAttribute(attr), svelteScope),
          `batch ${i} mark ${j} ${attr}`,
        ).toBe(normalizeScope(refMark.getAttribute(attr), refScope));
      }
      expect(svelteMark.textContent).toBe(refMark.textContent);
    }
  }
}

describe("Svelte SVG parity with core static and live renderers (#2304)", () => {
  it.each([
    ["linear ribbon + stroke + glow", ribbonSpec],
    ["radial ribbon + glow", radialRibbonSpec],
    ["stroked line + strokePaint + glow", strokedLinePaintSpec],
    ["segment + strokePaint + glow", segmentPaintSpec],
  ])("emits matching paint defs, gradient refs, and glow filters for %s", (_name, spec) => {
    const model = runPipeline(spec, SIZE);
    const { container } = render(SceneView, { scene: model.scene });
    const svg = container.querySelector("svg.gg-plot")!;
    const defs = svg.querySelector(":scope > defs")!;
    const scope = defs.querySelector("clipPath")!.id.replace(/clip-\d+$/, "");
    expect(scope).not.toBe("");

    const staticSvg = parseStaticSvg(spec, SIZE);
    const live = liveElement(model.scene, scope.slice(0, -1));

    const gradIds = (root: Element, s: string) =>
      [...root.querySelectorAll("defs linearGradient, defs radialGradient")].map((el) =>
        normalizeScope(el.id, s),
      );
    const filterIds = (root: Element, s: string) =>
      [...root.querySelectorAll("defs filter")].map((el) => normalizeScope(el.id, s));

    expect(gradIds(svg, scope)).toEqual(gradIds(staticSvg, ""));
    expect(gradIds(svg, scope)).toEqual(gradIds(live, scope));
    expect(gradIds(svg, scope).length).toBeGreaterThan(0);

    expect(filterIds(svg, scope)).toEqual(filterIds(staticSvg, ""));
    expect(filterIds(svg, scope)).toEqual(filterIds(live, scope));
    expect(filterIds(svg, scope)).toHaveLength(1);

    assertBatchesMatch(svg, staticSvg, scope, "");
    assertBatchesMatch(svg, live, scope, scope);
    model.dispose();
  });

  it("updates paint defs on rerender without dropping clipPath elements", async () => {
    const plainModel = runPipeline(plainRibbonSpec, SIZE);
    const paintedModel = runPipeline(ribbonSpec, SIZE);
    const radialModel = runPipeline(radialRibbonSpec, SIZE);
    const view = render(SceneView, { scene: plainModel.scene });
    const defs = () => view.container.querySelector("svg.gg-plot > defs")!;
    const clipBefore = defs().querySelector("clipPath")!;
    expect(defs().querySelectorAll("linearGradient, radialGradient, filter")).toHaveLength(0);

    await view.rerender({ scene: paintedModel.scene });
    expect(defs().querySelector("clipPath")).toBe(clipBefore);
    expect(defs().querySelectorAll("linearGradient")).toHaveLength(2);
    expect(defs().querySelectorAll("filter")).toHaveLength(1);

    await view.rerender({ scene: radialModel.scene });
    expect(defs().querySelector("clipPath")).toBe(clipBefore);
    expect(defs().querySelectorAll("linearGradient")).toHaveLength(0);
    expect(defs().querySelectorAll("radialGradient")).toHaveLength(1);
    expect(defs().querySelectorAll("filter")).toHaveLength(1);

    await view.rerender({ scene: plainModel.scene });
    expect(defs().querySelector("clipPath")).toBe(clipBefore);
    expect(defs().querySelectorAll("linearGradient, radialGradient, filter")).toHaveLength(0);

    plainModel.dispose();
    paintedModel.dispose();
    radialModel.dispose();
  });

  it("scopes mode=marks paint defs to its batch subset only", () => {
    const spec: SpecInput = gg(
      { x: [1, 2, 3], lo: [1, 2, 1.5], hi: [3, 4, 3.5], y: [2, 3, 2.5] },
      aes({ x: "x", ymin: "lo", ymax: "hi" }),
    )
      .geomRibbon({ fillPaint: linearFill })
      .geomPoint({ aes: { y: "y" } })
      .spec();
    const model = runPipeline(spec, SIZE);
    const pointOnly = model.scene.batches.filter((b) => b.kind === "points");
    expect(pointOnly.length).toBeGreaterThan(0);

    const { container } = render(SceneView, {
      scene: model.scene,
      mode: "marks",
      batches: pointOnly,
    });
    expect(container.querySelectorAll("defs linearGradient, defs filter")).toHaveLength(0);
    model.dispose();
  });

  it("formats all mark kinds and root/panel/clip attrs with core px() parity", () => {
    const theme = fromPartial<ThemeTokens>({
      ink: "#111111",
      accent: "#3366ff",
      paper: "#ffffff",
      panel: "#fafafa",
      fontFamily: "sans-serif",
      fontSize: 11.456,
      fontWeight: 400,
      interactionMuted: 0.25,
    });
    const base = { layerIndex: 0, panelIndex: 0, alpha: 0.777 };
    const rects: RectsBatch = {
      ...base,
      kind: "rects",
      rects: Float32Array.from([1.126, 2.346, 10.567, 20.891]),
      rowIndex: Uint32Array.from([0]),
      fill: "#123456",
      stroke: "#654321",
      strokeWidth: 1.346,
      linetype: "dashed",
      alphas: Float32Array.from([0.556]),
    };
    const glyphs: GlyphsBatch = {
      ...base,
      layerIndex: 1,
      kind: "glyphs",
      positions: Float32Array.from([40.126, 50.678]),
      repelAnchors: Float32Array.from([10.126, 20.678]),
      rowIndex: Uint32Array.from([0]),
      texts: [`a < b > c & "d"`],
      color: `"<&>"`,
      size: 11.456,
      sizes: Float32Array.from([12.346]),
      anchor: "middle",
      halo: true,
      haloWidth: 2.678,
      leaderWidth: 1.236,
      boxWidths: Float32Array.from([24.567]),
      boxHeights: Float32Array.from([14.236]),
      boxRadius: 2.346,
      boxPadding: 2.126,
      boxFill: "#fff",
      boxStroke: "#000",
      boxStrokeWidth: 0.786,
      alphas: Float32Array.from([0.666]),
    };
    const points: PointsBatch = {
      ...base,
      layerIndex: 2,
      kind: "points",
      positions: Float32Array.from([12.346, 23.456, 34.567, 45.678]),
      rowIndex: Uint32Array.from([0, 1]),
      shape: "circle",
      shapeIndexes: Uint8Array.from([3, 6]), // diamond, circle-open
      size: 3.456,
      sizes: Float32Array.from([3.456, 4.567]),
      fill: "#4269d0",
    };
    const scene = fromPartial<Scene>({
      width: 320.456,
      height: 200.123,
      title: "",
      subtitle: "",
      caption: "",
      axes: { x: { title: "" }, y: { title: "" } },
      legends: [],
      theme: {
        ...theme,
        gridX: false,
        gridY: false,
        showPanelBorder: false,
      },
      panels: [
        {
          id: "p0",
          x: 12.346,
          y: 23.456,
          width: 100.678,
          height: 80.234,
          strip: "",
          axisX: null,
          axisY: null,
          grid: { x: [], y: [] },
        },
      ],
      batches: [rects, glyphs, points],
    });
    const { container } = render(SceneView, { scene });
    const svg = container.querySelector("svg.gg-plot")!;
    const live = liveElement(scene, "");

    expect(svg.getAttribute("width")).toBe(live.getAttribute("width"));
    expect(svg.getAttribute("height")).toBe(live.getAttribute("height"));
    expect(svg.getAttribute("viewBox")).toBe(live.getAttribute("viewBox"));
    expect(svg.getAttribute("font-size")).toBe(live.getAttribute("font-size"));
    expect(svg.querySelector("g.gg-panel")!.getAttribute("transform")).toBe(
      live.querySelector("g.gg-panel")!.getAttribute("transform"),
    );
    expect(svg.querySelector("defs clipPath rect")!.getAttribute("width")).toBe(
      live.querySelector("defs clipPath rect")!.getAttribute("width"),
    );
    expect(svg.querySelector("defs clipPath rect")!.getAttribute("height")).toBe(
      live.querySelector("defs clipPath rect")!.getAttribute("height"),
    );
    assertBatchesMatch(svg, live, "", "");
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

  it("reconciles stale SSR paint defs on hydration without dropping clipPath", async () => {
    const model = runPipeline(ribbonSpec, SIZE);
    const target = document.createElement("div");
    target.innerHTML = `<svg class="gg-plot"><defs><clipPath id="c-clip-0"><rect width="10" height="10"/></clipPath><linearGradient id="stale-grad"><stop offset="0" stop-color="#000"/></linearGradient></defs></svg>`;
    const stop = hydrateSsrFixture(SceneView, target, { scene: model.scene });
    flushSync();
    const defs = target.querySelector("defs")!;
    expect(defs.querySelector("#stale-grad")).toBeNull();
    expect(defs.querySelectorAll("linearGradient")).toHaveLength(2);
    expect(defs.querySelectorAll("filter")).toHaveLength(1);
    expect(defs.querySelectorAll("clipPath")).toHaveLength(1);
    await stop();
    model.dispose();
  });
});
