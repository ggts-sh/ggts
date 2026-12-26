import { act, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { aes, gg } from "@ggts-sh/spec";
import type { RenderModel } from "@ggts-sh/core";

import {
  createPlotInteraction,
  GGPlot,
  GeomLine,
  GeomPoint,
  GuideLegend,
  Inspect,
  Labs,
  type GGPlotHandle,
  type GGPlotProps,
} from "../src/index.js";

const rows = [
  { id: "a", x: 1, y: 10, g: "A" },
  { id: "b", x: 2, y: 20, g: "B" },
];

function candidateForRow(model: RenderModel, rowIndex: number) {
  for (let id = 0; id < model.candidates.size; id++) {
    const candidate = model.candidates.candidate(id);
    if (candidate?.rowIndex === rowIndex) return candidate;
  }
  throw new Error(`missing candidate for row ${String(rowIndex)}`);
}

function movePointerTo(container: HTMLElement, x: number, y: number): void {
  const capture = container.querySelector(".gg-capture")!;
  const box = capture.getBoundingClientRect();
  act(() => {
    capture.dispatchEvent(
      new PointerEvent("pointermove", {
        clientX: box.left + x,
        clientY: box.top + y,
        pointerType: "mouse",
        isPrimary: true,
        bubbles: true,
      }),
    );
  });
}

describe("React runtime parity (#2299)", () => {
  it("respects embedded spec width and height as fallback size", async () => {
    const spec = {
      ...gg(rows, aes({ x: "x", y: "y" }))
        .geomPoint()
        .spec(),
      width: 512,
      height: 275,
    };
    const { container } = render(
      <div style={{ width: 0 }}>
        <GGPlot spec={spec} />
      </div>,
    );
    await waitFor(() => {
      const svg = container.querySelector("svg.gg-plot");
      expect(svg?.getAttribute("width")).toBe("512");
      expect(svg?.getAttribute("height")).toBe("275");
    });
  });

  it("keeps resetScales silent without emitting zoom events while clearing zoom", () => {
    const onzoom = vi.fn<NonNullable<GGPlotProps["onzoom"]>>();
    const oninteraction = vi.fn<NonNullable<GGPlotProps["oninteraction"]>>();
    const interaction = createPlotInteraction();
    const scope = { keys: "rows", x: "x", y: "y" };
    let handle: GGPlotHandle | null = null;
    function Probe() {
      return (
        <GGPlot
          ref={(next) => {
            handle = next;
          }}
          data={rows}
          aes={{ x: "x", y: "y" }}
          width={480}
          height={320}
          zoom
          interaction={interaction}
          interactionScope={scope}
          onzoom={onzoom}
          oninteraction={oninteraction}
        >
          <GeomPoint />
        </GGPlot>
      );
    }
    render(<Probe />);
    expect(handle).not.toBeNull();
    act(() => {
      handle!.setZoom({ x: [1, 1.5] });
    });
    expect(interaction.zoom(scope)?.x).toEqual([1, 1.5]);
    onzoom.mockClear();
    oninteraction.mockClear();

    act(() => {
      handle!.resetScales();
    });
    expect(interaction.zoom(scope)).toEqual({});
    expect(onzoom).not.toHaveBeenCalled();
    expect(oninteraction).not.toHaveBeenCalled();
  });

  it("skips row-key resolution on legendFilter-only plots", () => {
    const identity = vi.fn((row: Record<string, unknown>) => String(row["id"]));
    render(
      <GGPlot
        data={rows}
        aes={{ x: "x", y: "y", color: "g" }}
        width={480}
        height={320}
        identity={identity}
      >
        <GeomPoint />
        <GuideLegend channel="color" filter />
      </GGPlot>,
    );
    expect(identity).not.toHaveBeenCalled();
  });

  it("falls back ariaLabel to labs.title before generic sceneLabel", () => {
    const { container } = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320} inspect>
        <GeomPoint />
        <Labs title="Quarterly Revenue" />
      </GGPlot>,
    );
    expect(container.querySelector(".gg-capture")?.getAttribute("aria-label")).toBe(
      "Quarterly Revenue",
    );
    expect(container.querySelector("svg.gg-plot")?.getAttribute("aria-label")).toBe(
      "Quarterly Revenue",
    );
  });

  it("delivers once-only deduplicated wiring, high-cardinality, and dropped-identity diagnostics", async () => {
    const highCardRows = Array.from({ length: 20 }, (_, i) => ({
      id: `r${i}`,
      x: i,
      y: i,
      g: `group-${i}`,
    }));
    const ondiagnostic = vi.fn<NonNullable<GGPlotProps["ondiagnostic"]>>();
    const chart = (height: number) => (
      <GGPlot
        data={highCardRows}
        aes={{ x: "x", y: "y", color: "g" }}
        width={480}
        height={height}
        interactionScope={{ keys: "orphan" }}
        onselect={() => {}}
        inspect={{ identity: "id" }}
        ondiagnostic={ondiagnostic}
      >
        <GeomPoint />
        <Inspect mode="exact" />
      </GGPlot>
    );
    const { rerender } = render(chart(320));
    await waitFor(() => {
      const codes = ondiagnostic.mock.calls.map(([d]) => d.code);
      expect(codes).toContain("INTERACTION_SCOPE_WITHOUT_CONTROLLER");
      expect(codes).toContain("INTERACTION_HANDLER_WITHOUT_CAPABILITY");
      expect(codes).toContain("INTERACTION_INSPECT_HIGH_CARDINALITY_DISCRETE");
      expect(codes).toContain("INTERACTION_INSPECT_IDENTITY_DROPPED");
    });
    const count = (code: string) => ondiagnostic.mock.calls.filter(([d]) => d.code === code).length;
    rerender(chart(360));
    await act(async () => {
      await Promise.resolve();
    });
    expect(count("INTERACTION_SCOPE_WITHOUT_CONTROLLER")).toBe(1);
    expect(count("INTERACTION_HANDLER_WITHOUT_CAPABILITY")).toBe(1);
    expect(count("INTERACTION_INSPECT_HIGH_CARDINALITY_DISCRETE")).toBe(1);
    expect(count("INTERACTION_INSPECT_IDENTITY_DROPPED")).toBe(1);
  });

  it("repaints canvas on local container class/style and documentElement style theme changes", async () => {
    const { container } = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320}>
        <GeomPoint render="canvas" />
      </GGPlot>,
    );
    const root = container.querySelector<HTMLElement>(".gg-plot-root")!;
    const clear = vi.spyOn(CanvasRenderingContext2D.prototype, "clearRect");
    try {
      clear.mockClear();
      root.classList.add("local-theme");
      await waitFor(() => {
        expect(clear.mock.calls.length).toBeGreaterThanOrEqual(1);
      });

      const afterClass = clear.mock.calls.length;
      root.style.setProperty("--gg-paper", "#123456");
      await waitFor(() => {
        expect(clear.mock.calls.length).toBeGreaterThan(afterClass);
      });

      const afterLocalStyle = clear.mock.calls.length;
      document.documentElement.style.setProperty("--gg-paper", "#654321");
      await waitFor(() => {
        expect(clear.mock.calls.length).toBeGreaterThan(afterLocalStyle);
      });
    } finally {
      root.classList.remove("local-theme");
      root.style.removeProperty("--gg-paper");
      document.documentElement.style.removeProperty("--gg-paper");
      clear.mockRestore();
    }
  });

  it("switches datumKey on unchanged data without false unstable-key diagnostics", () => {
    const altRows = [
      { id: "a", alt: "x", x: 1, y: 10 },
      { id: "b", alt: "y", x: 2, y: 20 },
    ];
    const ondiagnostic = vi.fn<NonNullable<GGPlotProps["ondiagnostic"]>>();
    const oninspect = vi.fn<NonNullable<GGPlotProps["oninspect"]>>();
    let model: RenderModel | undefined;
    const chart = (identity: string) => (
      <GGPlot
        data={altRows}
        aes={{ x: "x", y: "y" }}
        width={480}
        height={320}
        inspect={{ mode: "exact", identity }}
        ondiagnostic={ondiagnostic}
        oninspect={oninspect}
        onrender={(next) => {
          model = next;
        }}
      >
        <GeomPoint />
      </GGPlot>
    );
    const { rerender } = render(chart("id"));
    rerender(chart("alt"));
    expect(ondiagnostic.mock.calls.filter(([d]) => d.code === "INTERACTION_UNSTABLE_KEY")).toEqual(
      [],
    );
    expect(model).toBeDefined();
  });

  it("retains last positive container width when collapsing to zero", async () => {
    const onrender = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const chart = (width: string) => (
      <div style={{ width }}>
        <GGPlot data={rows} aes={{ x: "x", y: "y" }} height={240} onrender={onrender}>
          <GeomPoint />
        </GGPlot>
      </div>
    );
    const { container, rerender } = render(chart("500px"));
    const root = container.querySelector<HTMLElement>(".gg-plot-root")!;
    await waitFor(() => {
      expect(root.dataset["ggReady"]).toBe("true");
      expect(onrender.mock.calls.at(-1)?.[0].scene.width).toBe(500);
    });
    rerender(chart("0px"));
    await waitFor(() => {
      expect(root.dataset["ggReady"]).toBe("false");
    });
    expect(onrender.mock.calls.at(-1)?.[0].scene.width).toBe(500);

    rerender(
      <div style={{ width: "0px" }}>
        <GGPlot
          data={rows}
          aes={{ x: "x", y: "y" }}
          width="container"
          height={240}
          onrender={onrender}
        >
          <GeomPoint />
        </GGPlot>
      </div>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(root.dataset["ggReady"]).toBe("false");
    expect(onrender.mock.calls.at(-1)?.[0].scene.width).toBe(500);
  });

  it("emits INTERACTION_INTERVAL_SCALE_UNSUPPORTED for zoomed band scales", async () => {
    const bandRows = [
      { cat: "A", y: 10 },
      { cat: "B", y: 20 },
    ];
    const ondiagnostic = vi.fn<NonNullable<GGPlotProps["ondiagnostic"]>>();
    render(
      <GGPlot
        data={bandRows}
        aes={{ x: "cat", y: "y" }}
        width={480}
        height={320}
        zoom
        ondiagnostic={ondiagnostic}
      >
        <GeomPoint />
      </GGPlot>,
    );
    await waitFor(() => {
      expect(
        ondiagnostic.mock.calls.some(
          ([d]) =>
            d.code === "INTERACTION_INTERVAL_SCALE_UNSUPPORTED" &&
            (d as { prop?: string }).prop === "scales.x",
        ),
      ).toBe(true);
    });
  });

  it("reports ready after painting multiple canvas strata", async () => {
    const { container } = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320}>
        <GeomPoint render="canvas" />
        <GeomLine render="svg" />
        <GeomPoint render="canvas" />
      </GGPlot>,
    );
    await waitFor(() => {
      expect(container.querySelector<HTMLElement>(".gg-plot-root")?.dataset["ggReady"]).toBe(
        "true",
      );
      expect(container.querySelectorAll("canvas").length).toBe(2);
    });
  });

  it("draws selection rings for both point and interval selections without muting unselected marks (#2208)", () => {
    const interaction = createPlotInteraction();
    const scope = { keys: "rows", x: "x", y: "y" };
    const threeRows = [
      { id: "a", x: 1, y: 10 },
      { id: "b", x: 2, y: 20 },
      { id: "c", x: 3, y: 30 },
    ];
    const { container } = render(
      <GGPlot
        data={threeRows}
        aes={{ x: "x", y: "y" }}
        width={480}
        height={320}
        select="interval"
        interaction={interaction}
        interactionScope={scope}
      >
        <GeomPoint />
      </GGPlot>,
    );

    act(() => {
      interaction.setSelection(["a"], { scope });
    });
    expect(container.querySelectorAll(".gg-selected-ring")).toHaveLength(1);
    expect(
      [...container.querySelectorAll<SVGElement>(".gg-points circle")].every(
        (mark) => mark.getAttribute("opacity") === null,
      ),
    ).toBe(true);

    act(() => {
      interaction.clearSelection({ scope });
      interaction.setInterval(
        {
          panelId: "panel:all",
          preset: "independent",
          domains: { x: { kind: "linear", domain: [2, 2] } },
          keys: ["b"],
        },
        { scope },
      );
    });
    expect(container.querySelectorAll(".gg-selected-ring")).toHaveLength(1);
    expect(
      [...container.querySelectorAll<SVGElement>(".gg-points circle")].every(
        (mark) => mark.getAttribute("opacity") === null,
      ),
    ).toBe(true);
  });

  it("lifts any hovered mark out of active legend mute across points, lines, and rects", async () => {
    const lineRows = [
      { id: "a1", x: 1, y: 10, g: "A" },
      { id: "a2", x: 2, y: 20, g: "A" },
      { id: "b1", x: 1, y: 30, g: "B" },
      { id: "b2", x: 2, y: 40, g: "B" },
    ];
    const rectRows = [
      { id: "r1", cat: "A", v: 10, g: "A" },
      { id: "r2", cat: "B", v: 20, g: "B" },
    ];
    const cases = [
      {
        name: "points",
        data: rows,
        aes: { x: "x", y: "y", color: "g" },
        layer: { geom: "point" as const },
        selector: ".gg-points circle",
        emphasized: ["a"],
        hoveredIndex: 1,
        hoveredRowIndex: 1,
      },
      {
        name: "lines",
        data: lineRows,
        aes: { x: "x", y: "y", color: "g" },
        layer: { geom: "line" as const },
        selector: ".gg-paths path",
        emphasized: ["a1", "a2"],
        hoveredIndex: 1,
        hoveredRowIndex: 2,
      },
      {
        name: "rects",
        data: rectRows,
        aes: { x: "cat", y: "v", fill: "g" },
        layer: { geom: "col" as const },
        selector: ".gg-rects rect",
        emphasized: ["r1"],
        hoveredIndex: 1,
        hoveredRowIndex: 1,
      },
    ];
    for (const testCase of cases) {
      const interaction = createPlotInteraction();
      const scope = { keys: `lift-${testCase.name}` };
      let model: RenderModel | undefined;
      interaction.setEmphasis(testCase.emphasized, { scope });
      const view = render(
        <GGPlot
          data={testCase.data}
          aes={testCase.aes}
          layers={[testCase.layer]}
          width={320}
          height={240}
          inspect={{ mode: "exact", identity: "id" }}
          interaction={interaction}
          interactionScope={scope}
          onrender={(next) => {
            model = next;
          }}
        />,
      );
      const marks = () => [...view.container.querySelectorAll<SVGElement>(testCase.selector)];
      const mutedBefore = marks().filter((mark) => mark.dataset["ggFocused"] === "false");
      expect(mutedBefore).toHaveLength(1);
      expect(mutedBefore[0]?.getAttribute("opacity")).toBe("0.36");
      expect(marks().at(-1)?.dataset["ggFocused"]).toBe("true");
      const hoveredCandidate = candidateForRow(model!, testCase.hoveredRowIndex);
      movePointerTo(view.container, hoveredCandidate.x, hoveredCandidate.y);
      await waitFor(() => {
        expect(marks().every((mark) => mark.getAttribute("opacity") === null)).toBe(true);
        expect(marks().every((mark) => mark.dataset["ggFocused"] === "true")).toBe(true);
      });
      view.unmount();
    }
  });

  it("mutes sibling keyless rects when muteSiblings is enabled", async () => {
    const rectRows = [
      { cat: "A", v: 10 },
      { cat: "B", v: 20 },
    ];
    let model: RenderModel | undefined;
    const { container } = render(
      <GGPlot
        data={rectRows}
        aes={{ x: "cat", y: "v" }}
        layers={[{ geom: "col" }]}
        width={480}
        height={320}
        inspect={{
          mode: "exact",
          muteSiblings: true,
          identity: () => null as unknown as PropertyKey,
        }}
        onrender={(next) => {
          model = next;
        }}
      />,
    );
    const first = model!.candidates.candidate(0)!;
    movePointerTo(container, first.x, first.y);
    const rects = () => [...container.querySelectorAll<SVGElement>(".gg-rects rect")];
    await waitFor(() => {
      const elements = rects();
      expect(elements.map((el) => el.dataset["ggFocused"])).toEqual(["false", "true"]);
      expect(elements[0]?.getAttribute("opacity")).toBe("0.36");
      expect(elements[1]?.getAttribute("opacity")).toBeNull();
    });
  });
});
