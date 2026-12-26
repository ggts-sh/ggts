import { describe, expect, it, spyOn } from "bun:test";
import type { PortableSpec } from "@ggts-sh/spec";
import { fromAny } from "@total-typescript/shoehorn";

import { preparePipeline, runPipeline } from "../src/index.js";
import * as setupRunTheme from "../src/pipeline/setup-run-theme.js";

const SIZES = [
  { width: 640, height: 400 },
  { width: 90, height: 60 },
  { width: 640, height: 400 },
];

function countedPlot(facet: boolean) {
  const work = { reads: 0 };
  const values = Array.from({ length: 30 }, (_, i) => ({
    x: i,
    get y() {
      work.reads++;
      return (i * 7) % 11;
    },
    g: `group ${i % 3}`,
  }));
  const spec: PortableSpec = {
    edition: 2026,
    data: { values },
    aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "g" } },
    layers: [{ geom: "point" }, { geom: "smooth" }],
    ...(facet && { facet: { wrap: "g" } }),
  };
  return { spec, work };
}

describe("preparePipeline", () => {
  it.each([false, true])("builds each size without a read of the rows (facets: %p)", (facet) => {
    const { spec, work } = countedPlot(facet);
    const atSize = preparePipeline(spec, {});
    const runIds: number[] = [];
    const warnings: number[] = [];
    for (const size of SIZES) {
      const want = runPipeline(spec, size);
      work.reads = 0;
      const model = atSize(size);
      expect(work.reads).toBe(0);
      expect(model.scene).toEqual(want.scene);
      expect(model.warnings).toEqual(want.warnings);
      expect(model.advisories).toEqual(want.advisories);
      expect(model.guidePlans).toEqual(want.guidePlans);
      expect(model.domains).toEqual(want.domains);
      expect(model.scales.state).toEqual(want.scales.state);
      runIds.push(model.runId);
      warnings.push(model.warnings.length);
      // A chart disposes the model that it replaces. The next size must still have its data.
      model.dispose();
    }
    expect(new Set(runIds).size).toBe(SIZES.length);
    // The small size adds a warning. It must not stay for the next size.
    expect(warnings[1]).toBeGreaterThan(warnings[0]!);
    expect(warnings[2]).toBe(warnings[0]);
  });

  it("gives candidates and rows after an earlier size is disposed", () => {
    const { spec } = countedPlot(false);
    const atSize = preparePipeline(spec, {});
    atSize(SIZES[1]!).dispose();
    const model = atSize(SIZES[0]!);
    const want = runPipeline(spec, SIZES[0]!);
    expect(model.candidates.length).toBe(want.candidates.length);
    expect(model.candidates.nearest(300, 200, { mode: "auto" })?.id).toBe(
      want.candidates.nearest(300, 200, { mode: "auto" })?.id,
    );
    expect(model.row(4)).toEqual(want.row(4));
  });

  it("builds each theme, legend title, and guide without a read of the rows", () => {
    const { spec, work } = countedPlot(true);
    const baseLabs = { color: "Legend title" };
    const atSize = preparePipeline(
      {
        ...spec,
        labs: baseLabs,
        guides: { color: { type: "legend", title: "Base guide title" } },
      },
      {},
    );
    const looks = [
      {
        labs: {
          title: "Title",
          subtitle: "Two",
          caption: "Three",
          x: "X",
          y: "Y",
          color: "Renamed lab",
        },
      },
      {
        labs: { color: "Lab title" },
        guides: {
          color: { type: "legend" as const, title: "Guide wins", position: "bottom" as const },
        },
      },
      {
        labs: { color: "" },
      },
      {
        guides: { color: { type: "none" as const } },
      },
      { labs: baseLabs, theme: "dark" as const },
      { labs: baseLabs, theme: { name: "sparkline" as const, titleSize: 30 } },
      {},
    ];
    for (const look of looks) {
      const want = runPipeline({ ...spec, ...look }, SIZES[0]!);
      work.reads = 0;
      const model = atSize(SIZES[0]!, look);
      expect(work.reads).toBe(0);
      expect(model.scene).toEqual(want.scene);
      expect(model.warnings).toEqual(want.warnings);
      expect(model.advisories).toEqual(want.advisories);
      expect(model.guidePlans).toEqual(want.guidePlans);
      const colorPlan = model.guidePlans.find((plan) => plan.aesthetic === "color");
      expect(colorPlan).toBeDefined();
      const expectedTitle =
        (look.guides?.color?.type === "legend" ? look.guides.color.title : undefined) ??
        look.labs?.color ??
        "g";
      expect(colorPlan!.title).toBe(expectedTitle);
      const colorLegend = model.scene.legends.find((legend) => legend.scale === "color");
      if (colorLegend !== undefined) expect(colorLegend.title).toBe(expectedTitle);
    }
    expect(() => atSize(SIZES[0]!, fromAny({ theme: "no such theme" }))).toThrow("no such theme");
  });

  it("enforces strict replace semantics and preserves explicit title signals for legend merging", () => {
    const rows = [
      { x: 1, y: 2, cohort: "Control" },
      { x: 2, y: 4, cohort: "Treatment" },
    ];
    const spec: PortableSpec = {
      edition: 2026,
      data: { values: rows },
      aes: {
        x: { field: "x" },
        y: { field: "y" },
        color: { field: "cohort" },
        shape: { field: "cohort" },
      },
      layers: [{ geom: "point" }],
      theme: "dark",
      labs: { color: "Color cohort", shape: "Shape cohort" },
      guides: { color: { type: "legend", position: "bottom" } },
    };
    const atSize = preparePipeline(spec, {});

    // Omitting theme, labs, and guides resets all three instead of inheriting from the base spec.
    const cleared = atSize(SIZES[0]!, {});
    const clearedWant = runPipeline(
      { edition: spec.edition, data: spec.data, aes: spec.aes, layers: spec.layers },
      SIZES[0]!,
    );
    expect(cleared.scene).toEqual(clearedWant.scene);
    expect(cleared.guidePlans).toEqual(clearedWant.guidePlans);
    expect(cleared.scene.legends).toHaveLength(1);
    expect(cleared.scene.legends[0]?.aesthetics).toEqual(["color", "shape"]);

    // Explicit empty-string title on secondary aesthetic prevents merging with color.
    const splitByEmptyTitle = atSize(SIZES[0]!, {
      labs: { color: "Cohort", shape: "" },
    });
    expect(splitByEmptyTitle.scene.legends).toHaveLength(2);
    expect(splitByEmptyTitle.guidePlans.find((p) => p.aesthetic === "color")?.title).toBe("Cohort");
    expect(splitByEmptyTitle.guidePlans.find((p) => p.aesthetic === "shape")?.title).toBe("");

    // Explicit guide title on secondary aesthetic splits; removing it merges again.
    const splitByGuide = atSize(SIZES[0]!, {
      labs: { color: "Cohort" },
      guides: { shape: { type: "legend", title: "Marker" } },
    });
    expect(splitByGuide.scene.legends).toHaveLength(2);
    expect(splitByGuide.guidePlans.find((p) => p.aesthetic === "shape")?.title).toBe("Marker");
    const mergedAgain = atSize(SIZES[0]!, { labs: { color: "Cohort" } });
    expect(mergedAgain.scene.legends).toHaveLength(1);
    expect(mergedAgain.scene.legends[0]?.title).toBe("Cohort");
  });

  it("computes forced-identity legends and guidePlans downstream from PlotLook without reading rows", () => {
    const work = { reads: 0 };
    const values = [
      {
        get x() {
          work.reads++;
          return 1;
        },
        y: 2,
        c: "#ff0000",
        f: "#00ff00",
        s: "circle",
        lt: "solid",
        sz: 4,
        lw: 1.5,
        al: 0.4,
      },
      {
        get x() {
          work.reads++;
          return 2;
        },
        y: 3,
        c: "#0000ff",
        f: "#ffff00",
        s: "square",
        lt: "dashed",
        sz: 8,
        lw: 3,
        al: 0.9,
      },
    ];
    const spec: PortableSpec = {
      edition: 2026,
      data: { values },
      aes: {
        x: { field: "x" },
        y: { field: "y" },
      },
      layers: [
        {
          geom: "point",
          aes: {
            color: { field: "c" },
            fill: { field: "f" },
            shape: { field: "s" },
            size: { field: "sz" },
            alpha: { field: "al" },
          },
        },
        {
          geom: "line",
          aes: {
            linetype: { field: "lt" },
            linewidth: { field: "lw" },
          },
        },
      ],
      scales: {
        color: { type: "identity" },
        fill: { type: "identity" },
        shape: { type: "identity" },
        linetype: { type: "identity" },
        size: { type: "identity" },
        linewidth: { type: "identity" },
        alpha: { type: "identity" },
      },
    };
    const atSize = preparePipeline(spec, {});
    work.reads = 0;

    const hidden = atSize(SIZES[0]!, {});
    expect(work.reads).toBe(0);
    expect(hidden.scene.legends).toHaveLength(0);
    for (const aesthetic of ["color", "fill", "shape", "linetype", "size", "linewidth", "alpha"]) {
      expect(hidden.guidePlans.some((plan) => plan.aesthetic === aesthetic)).toBe(false);
    }

    const forced = atSize(SIZES[0]!, {
      labs: {
        color: "Raw color",
        fill: "Raw fill",
        shape: "Raw shape",
        linetype: "Raw linetype",
        size: "Raw size",
        linewidth: "Raw linewidth",
        alpha: "Raw alpha",
      },
      guides: {
        color: { type: "legend", force: true, title: "Exact color" },
        fill: { type: "legend", force: true },
        shape: { type: "legend", force: true },
        linetype: { type: "legend", force: true },
        size: { type: "legend", force: true },
        linewidth: { type: "legend", force: true },
        alpha: { type: "legend", force: true },
      },
    });
    expect(work.reads).toBe(0);
    expect(forced.scene.legends).toHaveLength(7);
    expect(forced.guidePlans.find((plan) => plan.aesthetic === "color")?.title).toBe("Exact color");
    expect(forced.guidePlans.find((plan) => plan.aesthetic === "fill")?.title).toBe("Raw fill");
    expect(forced.guidePlans.find((plan) => plan.aesthetic === "shape")?.title).toBe("Raw shape");
    expect(forced.guidePlans.find((plan) => plan.aesthetic === "linetype")?.title).toBe(
      "Raw linetype",
    );
    expect(forced.guidePlans.find((plan) => plan.aesthetic === "size")?.title).toBe("Raw size");
    expect(forced.guidePlans.find((plan) => plan.aesthetic === "linewidth")?.title).toBe(
      "Raw linewidth",
    );
    expect(forced.guidePlans.find((plan) => plan.aesthetic === "alpha")?.title).toBe("Raw alpha");
    expect(forced.scene.legends.find((legend) => legend.scale === "color")?.title).toBe(
      "Exact color",
    );

    const cleared = atSize(SIZES[0]!, {});
    expect(work.reads).toBe(0);
    expect(cleared.scene.legends).toHaveLength(0);
    expect(cleared.guidePlans.some((plan) => plan.aesthetic === "color")).toBe(false);
  });

  it("applies and reverts band axis guide overrides from PlotLook without mutating trained scales", () => {
    const work = { reads: 0 };
    const spec: PortableSpec = {
      edition: 2026,
      data: {
        values: [
          {
            cat: "Alpha",
            get y() {
              work.reads++;
              return 1;
            },
          },
          {
            cat: "Beta",
            get y() {
              work.reads++;
              return 2;
            },
          },
        ],
      },
      aes: { x: { field: "cat" }, y: { field: "y" } },
      layers: [{ geom: "col" }],
      scales: { x: { type: "band", guide: { mode: "off" } } },
    };
    const atSize = preparePipeline(spec, {});
    work.reads = 0;
    const hidden = atSize(SIZES[0]!, {});
    expect(work.reads).toBe(0);
    expect(hidden.scene.axes.x.ticks.every((tick) => tick.label === "")).toBe(true);

    const shown = atSize(SIZES[0]!, {
      guides: { x: { type: "axis", showLabels: true } },
    });
    expect(work.reads).toBe(0);
    expect(shown.scales.x).toBe(hidden.scales.x);
    expect(shown.scene.axes.x.ticks.some((tick) => tick.label !== "")).toBe(true);

    const hiddenAgain = atSize(SIZES[0]!, {});
    expect(work.reads).toBe(0);
    expect(hiddenAgain.scales.x).toBe(hidden.scales.x);
    expect(hiddenAgain.scene.axes.x.ticks.every((tick) => tick.label === "")).toBe(true);
  });

  it("updates colorbar and colorsteps guide titles without reading rows", () => {
    for (const scaleType of ["sequential", "binned"] as const) {
      const work = { reads: 0 };
      const spec: PortableSpec = {
        edition: 2026,
        data: {
          values: [0, 1, 2, 3, 4].map((x) => ({
            x,
            get y() {
              work.reads++;
              return x * 10;
            },
          })),
        },
        aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "y" } },
        layers: [{ geom: "point" }],
        scales: { color: { type: scaleType } },
      };
      const atSize = preparePipeline(spec, {});
      work.reads = 0;
      const guideType = scaleType === "sequential" ? "colorbar" : "colorsteps";
      const renamed = atSize(SIZES[0]!, {
        labs: { color: "Lab fallback" },
        guides: { color: { type: guideType, title: `${guideType} title` } },
      });
      expect(work.reads).toBe(0);
      expect(renamed.guidePlans.find((plan) => plan.aesthetic === "color")?.title).toBe(
        `${guideType} title`,
      );
      expect(renamed.scene.legends.find((legend) => legend.scale === "color")?.title).toBe(
        `${guideType} title`,
      );
    }
  });

  it("caches resolved object themes across resizes and rebuilds when the theme changes", () => {
    const { spec } = countedPlot(false);
    const themeA = { name: "dark" as const, titleSize: 22 };
    const themeB = { name: "light" as const, titleSize: 18 };
    const spy = spyOn(setupRunTheme, "resolvePipelineTheme");
    try {
      const atSize = preparePipeline({ ...spec, theme: themeA }, {});
      expect(spy).toHaveBeenCalledTimes(1);

      const first = atSize(SIZES[0]!, { theme: themeA });
      const second = atSize({ width: 800, height: 500 }, { theme: themeA });
      expect(spy).toHaveBeenCalledTimes(1);
      expect(first.scene.theme).toBe(second.scene.theme);

      const third = atSize({ width: 800, height: 500 }, { theme: themeB });
      expect(spy).toHaveBeenCalledTimes(2);
      expect(third.scene.theme.titleSize).toBe(18);
      atSize({ width: 640, height: 360 }, { theme: themeB });
      expect(spy).toHaveBeenCalledTimes(2);
    } finally {
      spy.mockRestore();
    }
  });
});
