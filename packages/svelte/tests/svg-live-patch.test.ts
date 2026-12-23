/**
 * Browser DOM behavior tests for the @ggts-sh/core/svg-live positional
 * patcher (#1471 Angle 1). Real browser semantics (setAttribute,
 * MutationObserver) across chromium/firefox/webkit.
 *
 * Every parity test renders the updated scene to a fresh SVG string and
 * asserts the patched subtree is isEqualNode-equivalent to the fresh parse:
 * patching must be observably identical to the old render+swap path on every
 * in-skeleton update, and the skeleton root must never be replaced
 * (listeners/state survive). Write-count tests use MutationObserver to prove
 * compare-before-write: unchanged channels must not be touched at all.
 */
import { beforeAll, describe, expect, test } from "vitest";

import { runScene, type Scene } from "@ggts-sh/core/headless";
import {
  registerBasicAreas,
  registerBasicBars,
  registerBasicLines,
  registerBasicPoints,
  registerFiniteStyle,
  registerNumericStyle,
  registerOrdinalColor,
} from "@ggts-sh/core/headless/register";
import { mountSceneSvg } from "@ggts-sh/core/svg-live";
import type { SpecInput } from "@ggts-sh/spec/portable";

import { freshContainer, freshSvg, observedWrites } from "./helpers/svg-live.js";

const W = 800;
const H = 500;

interface ScatterData {
  x: Float64Array;
  y: Float64Array;
  cls: string[];
}

function scatter(n: number): ScatterData {
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const cls: string[] = [];
  for (let i = 0; i < n; i++) {
    x[i] = (i % 100) / 10;
    y[i] = ((i * 7) % 97) / 10;
    cls.push(`c${i % 6}`);
  }
  return { x, y, cls };
}

function scatterSpec(data: ScatterData): SpecInput {
  return {
    data: { columns: data },
    aes: { x: "x", y: "y", color: "cls" },
    layers: [{ geom: "point", params: { size: 1.5, alpha: 0.7 } }],
  };
}

interface SeriesData {
  x: Float64Array;
  y: Float64Array;
  series: string[];
}

function series(perSeries: number, seriesCount: number): SeriesData {
  const n = perSeries * seriesCount;
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const s: string[] = [];
  for (let si = 0; si < seriesCount; si++) {
    for (let i = 0; i < perSeries; i++) {
      const j = si * perSeries + i;
      x[j] = i / (perSeries - 1);
      y[j] = Math.sin(i / 50 + si) * 5 + si * 2;
      s[j] = `s${si}`;
    }
  }
  return { x, y, series: s };
}

function lineSpec(data: SeriesData): SpecInput {
  return {
    data: { columns: data },
    aes: { x: "x", y: "y", color: "series", group: "series" },
    layers: [{ geom: "line" }],
  };
}

interface BarsData {
  category: string[];
  value: number[];
  stack: string[];
}

function bars(categories: number, stacks: number): BarsData {
  const category: string[] = [];
  const value: number[] = [];
  const stack: string[] = [];
  for (let c = 0; c < categories; c++) {
    for (let s = 0; s < stacks; s++) {
      category.push(`cat${c}`);
      value.push(((c * 31 + s * 17) % 23) + 1);
      stack.push(`stk${s}`);
    }
  }
  return { category, value, stack };
}

function barsSpec(data: BarsData): SpecInput {
  return {
    data: { columns: data },
    aes: { x: "category", y: "value", fill: "stack" },
    layers: [{ geom: "col", position: "stack" }],
  };
}

function perturbScatter(d: ScatterData, bump: number): ScatterData {
  const y = Float64Array.from(d.y, (v) => v + bump);
  const cls = [...d.cls.slice(1), d.cls[0]];
  return { x: d.x, y, cls };
}

function perturbSeries(d: SeriesData, bump: number): SeriesData {
  return { ...d, y: Float64Array.from(d.y, (v) => v + bump) };
}

beforeAll(() => {
  registerBasicPoints();
  registerBasicLines();
  registerBasicAreas();
  registerBasicBars();
  registerOrdinalColor();
  registerFiniteStyle();
  registerNumericStyle();
});

describe("svg-live patch parity", () => {
  test("scatter update: patched subtree equals fresh render; root preserved", () => {
    const a = scatter(200);
    const b = perturbScatter(a, 0.9);
    const sceneA = runScene(scatterSpec(a), { width: W, height: H });
    const sceneB = runScene(scatterSpec(b), { width: W, height: H });
    const container = freshContainer();
    const live = mountSceneSvg(container, sceneA);
    const rootBefore = container.querySelector("svg")!;
    const circBefore = container.querySelector("circle")!;
    live.update(sceneB);
    expect(container.querySelector("svg")).toBe(rootBefore);
    expect(container.querySelector("circle")).toBe(circBefore);
    expect(rootBefore.isEqualNode(freshSvg(sceneB))).toBe(true);
    live.destroy();
    container.remove();
  });

  test("wrapped heading update preserves the root and matches a fresh render", () => {
    const base: SpecInput = {
      data: { values: [{ x: 1, y: 2 }] },
      aes: { x: { field: "x" }, y: { field: "y" } },
      layers: [{ geom: "point" }],
      labs: {
        title:
          "A deliberately long chart title with alpha words that wraps at narrow viewport widths",
        subtitle: "A detailed subtitle with enough words to continue onto another line",
        caption: "Source: a deliberately long attribution that must stay inside the figure",
      },
      theme: { titlePosition: "plot", captionPosition: "plot", captionAlign: "left" },
    };
    const run = { width: 375, height: 400 } as const;
    const sceneA = runScene(base, run);
    const sceneB = runScene(
      {
        ...base,
        labs: {
          ...base.labs,
          title:
            "A deliberately long chart title with omega words that wraps at narrow viewport widths",
        },
      },
      run,
    );
    const container = freshContainer();
    const live = mountSceneSvg(container, sceneA);
    const rootBefore = container.querySelector("svg")!;
    expect(rootBefore.querySelectorAll("text.gg-title > tspan").length).toBeGreaterThan(1);
    live.update(sceneB);
    expect(container.querySelector("svg")).toBe(rootBefore);
    expect(rootBefore.isEqualNode(freshSvg(sceneB))).toBe(true);
    live.destroy();
    container.remove();
  });

  test("line update: parity; identical update writes nothing", () => {
    const a = series(500, 3);
    const moved = perturbSeries(a, 0.9);
    const sceneA = runScene(lineSpec(a), { width: W, height: H });
    const waved = {
      ...moved,
      y: Float64Array.from(moved.y, (v, i) => v + Math.sin((i + 1) * 0.17) * 3),
    };
    const sceneMoved = runScene(lineSpec(waved), { width: W, height: H });
    const container = freshContainer();
    const live = mountSceneSvg(container, sceneA);
    const svg = container.querySelector("svg")!;
    const xAxisBefore = svg.querySelector(".gg-axis-x")!;
    const axisTitleBefore = svg.querySelector(".gg-axis-title")!;
    const legendBefore = svg.querySelector(".gg-legend")!;
    const dBefore = Array.from(svg.querySelectorAll("path")).map((p) => p.getAttribute("d"));
    live.update(sceneMoved);
    const dAfter = Array.from(svg.querySelectorAll("path")).map((p) => p.getAttribute("d"));
    expect(dAfter.some((d, i) => d !== dBefore[i])).toBe(true);
    expect(container.querySelector("svg")).toBe(svg);
    expect(svg.querySelector(".gg-axis-x")).toBe(xAxisBefore);
    expect(svg.querySelector(".gg-axis-title")).toBe(axisTitleBefore);
    expect(svg.querySelector(".gg-legend")).toBe(legendBefore);
    expect(svg.isEqualNode(freshSvg(sceneMoved))).toBe(true);
    // Identical-data update: zero writes anywhere in the subtree.
    const sceneMovedAgain = runScene(lineSpec(waved), { width: W, height: H });
    expect(
      observedWrites(svg, () => {
        live.update(sceneMovedAgain);
      }),
    ).toBe(0);
    live.destroy();
    container.remove();
  });

  test("scatter identical update: zero writes; fill-only update leaves cx alone", () => {
    const a = scatter(120);
    const sceneA = runScene(scatterSpec(a), { width: W, height: H });
    const container = freshContainer();
    const live = mountSceneSvg(container, sceneA);
    const svg = container.querySelector("svg")!;
    expect(
      observedWrites(svg, () => {
        live.update(runScene(scatterSpec(a), { width: W, height: H }));
      }),
    ).toBe(0);
    // Fill-only change: keep the first-appearance domain order anchored by
    // rows 0..5 (c0..c5), flip tail rows c0→c1. Row 0 keeps its fill; row 6
    // (c0) changes. A full rotation would leave colorIndexes identical
    // (domain order follows first appearance), proving nothing.
    const cls = [...a.cls];
    for (let i = 6; i < cls.length; i++) if (cls[i] === "c0") cls[i] = "c1";
    const recolored: ScatterData = { ...a, cls };
    const sceneRecolor = runScene(scatterSpec(recolored), { width: W, height: H });
    const circles = svg.querySelectorAll(".gg-marks circle");
    const row0 = circles[0];
    const row6 = circles[6];
    const cxBefore = row6.getAttribute("cx");
    const fill0Before = row0.getAttribute("fill");
    const fill6Before = row6.getAttribute("fill");
    const writes = observedWrites(svg, () => {
      live.update(sceneRecolor);
    });
    expect(row6.getAttribute("cx")).toBe(cxBefore);
    expect(row0.getAttribute("fill")).toBe(fill0Before);
    expect(row6.getAttribute("fill")).not.toBe(fill6Before);
    expect(writes).toBeLessThanOrEqual(2 * a.x.length);
    expect(svg.isEqualNode(freshSvg(sceneRecolor))).toBe(true);
    live.destroy();
    container.remove();
  });

  test("bars update: parity through rect patcher", () => {
    const a = bars(50, 4);
    const b: BarsData = { ...a, value: a.value.map((v) => v + 2) };
    const sceneA = runScene(barsSpec(a), { width: W, height: H });
    const sceneB = runScene(barsSpec(b), { width: W, height: H });
    const container = freshContainer();
    const live = mountSceneSvg(container, sceneA);
    const svg = container.querySelector("svg")!;
    live.update(sceneB);
    expect(svg.isEqualNode(freshSvg(sceneB))).toBe(true);
    live.destroy();
    container.remove();
  });

  test("chrome update: ticks, grid lines and titles keep their elements", () => {
    const scene = (max: number, y: string): Scene =>
      runScene(
        {
          data: { columns: { x: [0, 1, 2], y: [0, 1, max] } },
          aes: { x: "x", y: "y" },
          layers: [{ geom: "point" }],
          labs: { y },
        },
        { width: W, height: H },
      );
    const container = freshContainer();
    const live = mountSceneSvg(container, scene(4, "one"));
    const svg = container.querySelector("svg")!;
    const chrome = (): Element[] =>
      Array.from(svg.querySelectorAll(".gg-axis *, .gg-grid *, .gg-axis-title"));
    const before = chrome();
    // The same tick count, other labels, and markup characters in the title.
    const sceneB = scene(8, 'a < b & "c" &lt;');
    live.update(sceneB);
    expect(svg.isEqualNode(freshSvg(sceneB))).toBe(true);
    expect(chrome().every((el, i) => el === before[i])).toBe(true);
    // Another tick count draws the axis again.
    const sceneC = scene(7, "one");
    expect(sceneC.panels[0]!.axisY!.length).not.toBe(sceneB.panels[0]!.axisY!.length);
    live.update(sceneC);
    expect(container.querySelector("svg")).toBe(svg);
    expect(svg.isEqualNode(freshSvg(sceneC))).toBe(true);
    live.destroy();
    container.remove();
  });

  test("opacity that rounds to 1 stays emitted when alphas appear in place", () => {
    // Devin Review #1662: alphaAttr omits only raw alpha === 1; 0.997 still
    // emits opacity="1". Patcher and fallback attrs must share that rule.
    const a = scatter(1e3);
    const sceneA = runScene(scatterSpec(a), { width: W, height: H });
    const raw = runScene(scatterSpec(a), { width: W, height: H });
    const sceneB: Scene = {
      ...raw,
      batches: raw.batches.map((batch) =>
        batch.kind === "points"
          ? {
              ...batch,
              alphas: new Float32Array(batch.positions.length / 2).fill(0.997),
            }
          : batch,
      ),
    };
    const container = freshContainer();
    const live = mountSceneSvg(container, sceneA);
    const svg = container.querySelector("svg")!;
    live.update(sceneB);
    // Same count/signature: positional patch, NOT a remount.
    expect(container.querySelector("svg")).toBe(svg);
    expect(svg.querySelector(".gg-points circle")?.getAttribute("opacity")).toBe("1");
    expect(svg.isEqualNode(freshSvg(sceneB))).toBe(true);
    live.destroy();
    container.remove();
  });

  test("area update: parity through path patcher (fill branch)", () => {
    const a = series(200, 2);
    const b = perturbSeries(a, 1.5);
    const spec = (d: SeriesData): SpecInput => ({
      data: { columns: d },
      aes: { x: "x", y: "y", fill: "series", group: "series" },
      layers: [{ geom: "area", position: "identity" }],
    });
    const sceneA = runScene(spec(a), { width: W, height: H });
    const sceneB = runScene(spec(b), { width: W, height: H });
    const container = freshContainer();
    const live = mountSceneSvg(container, sceneA);
    const svg = container.querySelector("svg")!;
    live.update(sceneB);
    expect(svg.isEqualNode(freshSvg(sceneB))).toBe(true);
    live.destroy();
    container.remove();
  });

  test("row-count change: remount fallback replaces root with fresh render", () => {
    const a = scatter(100);
    const b = scatter(150);
    const sceneA = runScene(scatterSpec(a), { width: W, height: H });
    const sceneB = runScene(scatterSpec(b), { width: W, height: H });
    const container = freshContainer();
    const live = mountSceneSvg(container, sceneA);
    const rootBefore = container.querySelector("svg")!;
    live.update(sceneB);
    const rootAfter = container.querySelector("svg")!;
    expect(rootAfter).not.toBe(rootBefore);
    expect(rootAfter.isEqualNode(freshSvg(sceneB))).toBe(true);
    expect(rootAfter.querySelectorAll(".gg-marks circle").length).toBe(150);
    live.destroy();
    container.remove();
  });

  test("data-mapped shape mode change per mark: parity via exact diff fallback", () => {
    // circle (fill mode) vs circle-open (stroke mode): same <circle> tag, but
    // the fill/stroke attr sets differ — exercises the per-mark exact-diff
    // fallback without a tag change (a tag change correctly remounts). Both
    // scenes carry the same two-value domain (a single-value domain would
    // elide the legend, changing the skeleton).
    const base = scatter(60);
    const a = {
      ...base,
      shape: Array.from({ length: 60 }, (_, i) => (i % 2 === 0 ? "circle" : "circle-open")),
    };
    const b = {
      ...perturbScatter(base, 0.5),
      shape: Array.from({ length: 60 }, (_, i) => (i % 2 === 0 ? "circle-open" : "circle")),
    };
    const specShape = (d: ScatterData & { shape: string[] }): SpecInput => ({
      data: { columns: d },
      aes: { x: "x", y: "y", color: "cls", shape: "shape" },
      layers: [{ geom: "point" }],
    });
    const sceneA = runScene(specShape(a), { width: W, height: H });
    const sceneB = runScene(specShape(b), { width: W, height: H });
    const container = freshContainer();
    const live = mountSceneSvg(container, sceneA);
    const svg = container.querySelector("svg")!;
    const rootBefore = svg;
    live.update(sceneB);
    expect(container.querySelector("svg")).toBe(rootBefore);
    expect(svg.isEqualNode(freshSvg(sceneB))).toBe(true);
    live.destroy();
    container.remove();
  });

  test("point alpha toggle: opacity attr appears and is removed at 1", () => {
    // Same spec throughout (aes.alpha mapped); values toggle across the
    // omission boundary. Domain [0.5, 1] is held stable in both scenes (a
    // degenerate single-value domain maps mid-range and never reaches 1):
    // solid maps 1→range-max (attr omitted) and 0.5→mid (attr present);
    // faded swaps the assignment per row parity.
    const a = scatter(40);
    const specA = (d: ScatterData & { alpha: number[] }): SpecInput => ({
      data: { columns: d },
      aes: { x: "x", y: "y", color: "cls", alpha: "alpha" },
      layers: [{ geom: "point" }],
    });
    const solid = { ...a, alpha: a.x.map((_, i) => (i % 2 === 0 ? 1 : 0.5)) };
    const faded = { ...a, alpha: a.x.map((_, i) => (i % 2 === 0 ? 0.5 : 1)) };
    const sceneA = runScene(specA(solid), { width: W, height: H });
    const sceneB = runScene(specA(faded), { width: W, height: H });
    const container = freshContainer();
    const live = mountSceneSvg(container, sceneA);
    const svg = container.querySelector("svg")!;
    const circles = svg.querySelectorAll(".gg-marks circle");
    const even = circles[0];
    const odd = circles[1];
    expect(even.getAttribute("opacity")).toBeNull();
    expect(odd.getAttribute("opacity")).not.toBeNull();
    live.update(sceneB);
    expect(even.getAttribute("opacity")).not.toBeNull();
    expect(odd.getAttribute("opacity")).toBeNull();
    expect(svg.isEqualNode(freshSvg(sceneB))).toBe(true);
    const sceneC = runScene(specA(solid), { width: W, height: H });
    live.update(sceneC);
    expect(even.getAttribute("opacity")).toBeNull();
    expect(odd.getAttribute("opacity")).not.toBeNull();
    expect(svg.isEqualNode(freshSvg(sceneC))).toBe(true);
    live.destroy();
    container.remove();
  });

  test("point constant alpha updates patch fill-opacity and stroke-opacity without group opacity (#2072)", () => {
    const a = scatter(40);
    const specWithAlpha = (alpha: number): SpecInput => ({
      data: { columns: a },
      aes: { x: "x", y: "y", color: "cls" },
      layers: [{ geom: "point", params: { size: 3, alpha } }],
    });
    const scene08 = runScene(specWithAlpha(0.8), { width: W, height: H });
    const scene04 = runScene(specWithAlpha(0.4), { width: W, height: H });
    const scene10 = runScene(specWithAlpha(1), { width: W, height: H });
    const scene02 = runScene(specWithAlpha(0.2), { width: W, height: H });
    const container = freshContainer();
    const live = mountSceneSvg(container, scene08);
    const svg = container.querySelector("svg")!;
    const group = svg.querySelector(".gg-points")!;
    expect(group.getAttribute("opacity")).toBeNull();
    expect(group.getAttribute("fill-opacity")).toBe("0.8");
    expect(group.getAttribute("stroke-opacity")).toBe("0.8");

    live.update(scene04);
    expect(container.querySelector("svg")).toBe(svg);
    expect(group.getAttribute("opacity")).toBeNull();
    expect(group.getAttribute("fill-opacity")).toBe("0.4");
    expect(group.getAttribute("stroke-opacity")).toBe("0.4");
    expect(svg.isEqualNode(freshSvg(scene04))).toBe(true);

    live.update(scene10);
    expect(group.getAttribute("opacity")).toBeNull();
    expect(group.getAttribute("fill-opacity")).toBeNull();
    expect(group.getAttribute("stroke-opacity")).toBeNull();
    expect(svg.isEqualNode(freshSvg(scene10))).toBe(true);

    live.update(scene02);
    expect(group.getAttribute("opacity")).toBeNull();
    expect(group.getAttribute("fill-opacity")).toBe("0.2");
    expect(group.getAttribute("stroke-opacity")).toBe("0.2");
    expect(svg.isEqualNode(freshSvg(scene02))).toBe(true);

    live.destroy();
    container.remove();
  });

  test("destroy clears the container", () => {
    const sceneA = runScene(scatterSpec(scatter(10)), { width: W, height: H });
    const container = freshContainer();
    const live = mountSceneSvg(container, sceneA);
    expect(container.querySelector("svg")).not.toBeNull();
    live.destroy();
    expect(container.querySelector("svg")).toBeNull();
    container.remove();
  });
});
