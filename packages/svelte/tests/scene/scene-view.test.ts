/**
 * SceneView ARIA surface (role / aria-label / aria-hidden by mode).
 * Axis has no aria of its own — role/label live on the SVG root here.
 * Focus-mask projection maps full-scene masks onto mark batch subsets by
 * identity (shared with resolveBatchFocusMasks).
 */
import { describe, expect, it } from "vitest";

import type { BatchInteractionMask, Scene } from "@ggts-sh/core";
import { runPipeline, sceneLabel } from "@ggts-sh/core";
import { aes, gg, guideLegend, guideNone } from "@ggts-sh/spec";

import SceneView from "../../src/lib/scene/SceneView.svelte";
import "../../src/lib/host-init.js";
import { modelFor } from "../helpers/model.js";
import { render } from "../helpers/render.js";

const rows = [
  { x: 1, y: 10, cls: "a" },
  { x: 2, y: 20, cls: "b" },
];

function liveScene(): { scene: Scene; dispose: () => void } {
  const model = modelFor(
    gg(rows, aes({ x: "x", y: "y", color: "cls" }))
      .geomPoint()
      .labs({ title: "Plot title", caption: "Plot caption" })
      .spec(),
  );
  return {
    scene: model.scene,
    dispose() {
      model.dispose();
    },
  };
}

/** Two layers → two scene batches (points + paths) for mask index alignment. */
function multiLayerScene(): { scene: Scene; dispose: () => void } {
  const model = modelFor(
    gg(rows, aes({ x: "x", y: "y", color: "cls" }))
      .geomPoint()
      .geomLine()
      .spec(),
  );
  return {
    scene: model.scene,
    dispose() {
      model.dispose();
    },
  };
}

function focusFirstPrimitive(): BatchInteractionMask {
  return {
    primitiveCount: 2,
    focusedCount: 1,
    isFocused: (index) => index === 0,
  };
}

describe("SceneView ARIA surface", () => {
  it("full mode: role=img, aria-label from sceneLabel, no aria-hidden", () => {
    const { scene, dispose } = liveScene();
    const { container } = render(SceneView, { scene, mode: "full" });
    const svg = container.querySelector("svg.gg-plot");
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("role")).toBe("img");
    expect(svg?.getAttribute("aria-label")).toBe(sceneLabel(scene));
    expect(svg?.hasAttribute("aria-hidden")).toBe(false);
    expect(svg?.querySelector("title")?.textContent).toBe(sceneLabel(scene));
    dispose();
  });

  it("chrome-bottom mode: role=img with aria-label (sandwich bottom is the named surface)", () => {
    const { scene, dispose } = liveScene();
    const { container } = render(SceneView, { scene, mode: "chrome-bottom" });
    const svg = container.querySelector("svg.gg-plot");
    expect(svg?.getAttribute("role")).toBe("img");
    expect(svg?.getAttribute("aria-label")).toBe(sceneLabel(scene));
    expect(svg?.hasAttribute("aria-hidden")).toBe(false);
    expect(svg?.classList.contains("gg-svg-chrome-bottom")).toBe(true);
    dispose();
  });

  it("marks mode: role=presentation and aria-hidden (decorative mark slice)", () => {
    const { scene, dispose } = liveScene();
    const { container } = render(SceneView, { scene, mode: "marks" });
    const svg = container.querySelector("svg.gg-plot");
    expect(svg?.getAttribute("role")).toBe("presentation");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.hasAttribute("aria-label")).toBe(false);
    expect(svg?.querySelector("title")).toBeNull();
    expect(svg?.classList.contains("gg-svg-marks")).toBe(true);
    dispose();
  });

  it("chrome-top mode: role=presentation and aria-hidden (top chrome is decorative)", () => {
    const { scene, dispose } = liveScene();
    const { container } = render(SceneView, { scene, mode: "chrome-top" });
    const svg = container.querySelector("svg.gg-plot");
    expect(svg?.getAttribute("role")).toBe("presentation");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.hasAttribute("aria-label")).toBe(false);
    expect(svg?.classList.contains("gg-svg-chrome-top")).toBe(true);
    dispose();
  });

  it("full mode: SVG root uses tabular numerals", () => {
    const { scene, dispose } = liveScene();
    const { container } = render(SceneView, { scene, mode: "full" });
    const svg = container.querySelector<SVGSVGElement>("svg.gg-plot");
    expect(svg?.style.fontVariantNumeric).toBe("tabular-nums");
    dispose();
  });

  it("renders caption text when scene.caption is non-empty (drawTop modes)", () => {
    const { scene, dispose } = liveScene();
    expect(scene.caption).toBe("Plot caption");
    const { container } = render(SceneView, { scene, mode: "full" });
    const caption = container.querySelector("text.gg-caption");
    expect(caption?.textContent).toBe("Plot caption");
    expect(caption?.getAttribute("text-anchor")).toBe("start");
    dispose();
  });

  it("renders the same wrapped heading geometry as the core scene", () => {
    const model = modelFor(
      gg(rows, aes({ x: "x", y: "y" }))
        .geomPoint()
        .labs({
          title: "A deliberately long chart title that wraps at narrow viewport widths",
          subtitle: "A detailed subtitle with enough words to continue onto another line",
          caption: "Source: a deliberately long attribution that must stay inside the figure",
        })
        .theme({
          titlePosition: "plot",
          captionPosition: "plot",
          captionAlign: "left",
        })
        .spec(),
    );
    const { container } = render(SceneView, {
      scene: model.scene,
      mode: "full",
    });
    expect(container.querySelectorAll("text.gg-title > tspan").length).toBeGreaterThan(1);
    expect(container.querySelectorAll("text.gg-subtitle > tspan").length).toBeGreaterThan(1);
    expect(container.querySelectorAll("text.gg-caption > tspan").length).toBeGreaterThan(1);
    expect(container.querySelector("text.gg-title")?.getAttribute("x")).toBe("4");
    expect(container.querySelector("text.gg-caption")?.getAttribute("text-anchor")).toBe("start");
    model.dispose();
  });

  it("paints subtitles with subtitleColor while title and caption stay on ink", () => {
    const { scene, dispose } = liveScene();
    const subtitleScene = {
      ...scene,
      subtitle: "Plot subtitle",
      theme: { ...scene.theme, subtitleColor: "#5a5a5a" },
    };
    const { container } = render(SceneView, {
      scene: subtitleScene,
      mode: "full",
    });
    expect(container.querySelector("text.gg-title")?.getAttribute("fill")).toBe(
      `var(--gg-ink, ${scene.theme.ink})`,
    );
    expect(container.querySelector("text.gg-subtitle")?.getAttribute("fill")).toBe(
      "var(--gg-subtitleColor, #5a5a5a)",
    );
    expect(container.querySelector("text.gg-caption")?.getAttribute("fill")).toBe(
      `var(--gg-ink, ${scene.theme.ink})`,
    );
    dispose();
  });
});

describe("SceneView focus-mask projection", () => {
  it("applies full-scene masks by batch identity on a marks subset", () => {
    const { scene, dispose } = multiLayerScene();
    expect(scene.batches.length).toBe(2);
    const points = scene.batches[0];
    const paths = scene.batches[1];
    const mask = focusFirstPrimitive();
    // Full-scene masks: focus only the path layer (index 1).
    const focusMasks: (BatchInteractionMask | null)[] = [null, mask];

    const { container } = render(SceneView, {
      scene,
      mode: "marks",
      // Subset is reverse of scene order — must not use subset index.
      batches: [paths, points],
      focusMasks,
    });

    const pathMarks = container.querySelectorAll(".gg-batch.gg-paths [data-gg-focused]");
    const pointMarks = container.querySelectorAll(".gg-batch.gg-points [data-gg-focused]");
    // Paths carry the mask (focused attrs present); points had null mask.
    expect(pathMarks.length).toBeGreaterThan(0);
    expect(pointMarks.length).toBe(0);
    dispose();
  });

  it("short-circuits when focusMasks is empty (no data-gg-focused attrs)", () => {
    const { scene, dispose } = multiLayerScene();
    const { container } = render(SceneView, {
      scene,
      mode: "full",
      focusMasks: [],
    });
    expect(container.querySelectorAll("[data-gg-focused]").length).toBe(0);
    dispose();
  });
});

describe("SceneView panel chrome branches", () => {
  it("draws minor grid lines when scales publish minorBreaks", () => {
    const model = modelFor(
      gg(rows, aes({ x: "x", y: "y" }))
        .geomPoint()
        .scaleXContinuous({ minorBreaks: [1.5] })
        .scaleYContinuous({ minorBreaks: [15] })
        .spec(),
    );
    const panel = model.scene.panels[0];
    expect(panel?.grid.minorX?.length).toBeGreaterThan(0);
    expect(panel?.grid.minorY?.length).toBeGreaterThan(0);

    const { container } = render(SceneView, {
      scene: model.scene,
      mode: "full",
    });
    const minor = container.querySelector("g.gg-grid-minor");
    expect(minor).not.toBeNull();
    expect(minor?.querySelectorAll("line").length).toBeGreaterThan(0);
    model.dispose();
  });

  it("clips left facet strips with a side-band clipPath", () => {
    const facetRows = [
      { x: 1, y: 10, g: "alpha" },
      { x: 2, y: 20, g: "beta" },
    ];
    const model = modelFor(
      gg(facetRows, aes({ x: "x", y: "y" }))
        .geomPoint()
        .facet({
          wrap: { field: "g", levels: ["alpha", "beta"] },
          strip: { position: "left" },
        })
        .spec(),
    );
    expect(model.scene.panels.every((p) => p.stripPosition === "left")).toBe(true);
    expect(model.scene.panels[0]?.strip).toBe("alpha");

    const { container } = render(SceneView, {
      scene: model.scene,
      mode: "full",
    });
    const strip = container.querySelector("g.gg-strip");
    expect(strip).not.toBeNull();
    // Left/right strips set clip:true so rotated labels stay in the band.
    expect(strip?.getAttribute("clip-path")).toMatch(/^url\(#/);
    const clipId = strip?.getAttribute("clip-path")?.match(/url\(#([^)]+)\)/)?.[1];
    expect(clipId).toBeTruthy();
    expect(container.querySelector(`clipPath#${CSS.escape(clipId!)}`)).not.toBeNull();
    model.dispose();
  });

  it("paints facet strips using --gg-stripFill and --gg-stripText tokens", () => {
    const facetRows = [
      { x: 1, y: 10, g: "alpha" },
      { x: 2, y: 20, g: "beta" },
    ];
    const model = modelFor(
      gg(facetRows, aes({ x: "x", y: "y" }))
        .geomPoint()
        .facet({ wrap: "g" })
        .theme("clean")
        .spec(),
    );

    const { container } = render(SceneView, {
      scene: model.scene,
      mode: "full",
    });
    const strip = container.querySelector("g.gg-strip");
    expect(strip?.querySelector("rect")?.getAttribute("fill")).toBe("var(--gg-stripFill, #f0f2f4)");
    expect(strip?.querySelector("text")?.getAttribute("fill")).toBe("var(--gg-stripText, #262626)");
    model.dispose();
  });

  it("renders a continuous size scatter legend as sized circles rather than a gradient ramp", () => {
    const bubbleRows = [
      { x: 1, y: 2, vol: 10 },
      { x: 2, y: 5, vol: 50 },
      { x: 3, y: 8, vol: 100 },
    ];
    const model = modelFor(
      gg(bubbleRows, aes({ x: "x", y: "y", size: "vol" }))
        .geomPoint()
        .labs({ title: "Bubble volume", x: "X", y: "Y", size: "Volume" })
        .spec(),
    );

    const { container } = render(SceneView, {
      scene: model.scene,
      mode: "full",
    });
    const legend = container.querySelector("g.gg-legend-size");
    expect(legend).not.toBeNull();
    expect(legend?.querySelector("linearGradient")).toBeNull();
    expect(legend?.querySelector(".gg-legend-ramp")).toBeNull();
    const radii = Array.from(legend?.querySelectorAll(".gg-legend-key circle") ?? []).map(
      (circle) => Number(circle.getAttribute("r")),
    );
    expect(radii.length).toBeGreaterThanOrEqual(3);
    expect(new Set(radii).size).toBe(radii.length);
    for (let i = 1; i < radii.length; i++) {
      expect(radii[i]).toBeGreaterThan(radii[i - 1]);
    }
    model.dispose();
  });

  it("keeps >= 12px rendered browser clearance between horizontal legend labels and next keys (#2056)", async () => {
    const scenarios = [
      {
        fontFamily: '"Mona Sans", "DejaVu Sans", sans-serif',
        labels: ["Opposite party (●)", "Same party (◆)", "Third party (▲)"],
      },
      {
        fontFamily: '"DejaVu Sans", sans-serif',
        labels: ["Andalusia (solid)", "Spain (dashed)", "Europe (dotted)"],
      },
      {
        fontFamily: 'Inter, "DejaVu Sans", sans-serif',
        labels: ["Opposite party (●)", "Same party (◆)"],
      },
    ];

    await document.fonts.ready;
    for (const scenario of scenarios) {
      const data = scenario.labels.map((group, index) => ({
        x: index + 1,
        y: index + 2,
        group,
      }));
      const model = runPipeline(
        gg(data, aes({ x: "x", y: "y", color: "group" }))
          .geomPoint()
          .guides({
            color: guideLegend({ position: "bottom", direction: "horizontal" }),
          })
          .labs({ color: "" })
          .theme({
            fontFamily: scenario.fontFamily,
            fontSize: 11.5,
            axisTextSize: 11.5,
          })
          .spec(),
        { width: 640, height: 240 },
      );

      const { container, unmount } = render(SceneView, {
        scene: model.scene,
        mode: "full",
      });
      const legend = container.querySelector("g.gg-legend-horizontal");
      expect(legend).not.toBeNull();
      const labels = Array.from(legend?.querySelectorAll(".gg-legend-label") ?? []);
      const keys = Array.from(legend?.querySelectorAll(".gg-legend-key, .gg-legend-swatch") ?? []);
      expect(labels).toHaveLength(scenario.labels.length);
      expect(keys).toHaveLength(scenario.labels.length);

      let checkedPairs = 0;
      for (let i = 0; i + 1 < labels.length; i++) {
        const currentLabel = labels[i];
        const nextLabel = labels[i + 1];
        expect(
          currentLabel.getAttribute("y"),
          `${scenario.fontFamily}: items should remain on one horizontal row`,
        ).toBe(nextLabel.getAttribute("y"));
        const labelRect = currentLabel.getBoundingClientRect();
        const nextKeyRect = keys[i + 1].getBoundingClientRect();
        expect(
          nextKeyRect.left - labelRect.right,
          `${scenario.fontFamily}: clearance after "${scenario.labels[i]}"`,
        ).toBeGreaterThanOrEqual(12);
        checkedPairs++;
      }
      expect(checkedPairs).toBe(scenario.labels.length - 1);

      unmount();
      model.dispose();
    }
  });
});

describe("SceneView repelled glyphs", () => {
  it("draws leaders outside the panel clip without unclipping sibling marks", () => {
    const data = [
      { year: 2023, value: 10, series: "Alpha series" },
      { year: 2024, value: 10.1, series: "Alpha series" },
      { year: 2023, value: 10.04, series: "Beta series" },
      { year: 2024, value: 10.095, series: "Beta series" },
    ];
    const model = modelFor(
      gg(data, aes({ x: "year", y: "value", color: "series" }))
        .geomLine()
        .geomText({
          stat: "manual",
          fun: "last",
          aes: { label: "series" },
          position: "repel",
          positionParams: { leader: true },
          anchor: "start",
          dx: 6,
        })
        .guides({ color: guideNone() })
        .spec(),
    );

    const { container } = render(SceneView, {
      scene: model.scene,
      mode: "full",
    });
    expect(container.querySelectorAll(".gg-repel-leader").length).toBeGreaterThan(0);
    expect(container.querySelector(".gg-marks")?.getAttribute("clip-path")).toBeNull();
    expect(container.querySelector(".gg-batch.gg-paths")?.getAttribute("clip-path")).toMatch(
      /^url\(#/,
    );
    expect(container.querySelector(".gg-batch.gg-glyphs")?.getAttribute("clip-path")).toBeNull();
    model.dispose();
  });
});
