import { afterEach, describe, expect, it, vi } from "vitest";
import { act, type ReactNode } from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";

import {
  createPlotInteraction,
  GGPlot,
  GeomBin2d,
  GeomPoint,
  GuideColorsteps,
  GuideLegend,
  Inspect,
  ScaleColorBinned,
  ScaleColorDiscrete,
  ScaleFillBinned,
  type GGPlotProps,
} from "../src/index.js";

afterEach(cleanup);

const scope = { keys: "plot", x: "x", y: "y" };

const binnedRows = [
  { id: "r1", x: 1, y: 1, score: 5 },
  { id: "r2", x: 2, y: 2, score: 15 },
  { id: "r3", x: 3, y: 3, score: 25 },
  { id: "r4", x: 4, y: 4, score: 150 },
  { id: "r5", x: 5, y: 5, score: 5 },
];

function binnedChart(children: ReactNode, props: Partial<GGPlotProps> = {}) {
  return (
    <GGPlot
      data={binnedRows}
      aes={{ x: "x", y: "y", color: "score" }}
      width={480}
      height={320}
      identity="id"
      {...props}
    >
      <GeomPoint />
      <ScaleColorBinned breaks={[1, 10, 100, 1000]} range={["#111", "#777", "#eee"]} />
      {children}
    </GGPlot>
  );
}

function hoverMark(container: HTMLElement, index: number): void {
  const mark = container.querySelectorAll(".gg-points circle").item(index);
  const box = mark.getBoundingClientRect();
  fireEvent.pointerMove(container.querySelector(".gg-capture")!, {
    clientX: box.left + box.width / 2,
    clientY: box.top + box.height / 2,
    pointerType: "mouse",
  });
}

function target(container: HTMLElement, label: string): HTMLElement {
  const found = [...container.querySelectorAll<HTMLElement>(".gg-legend-target")].find(
    (node) => node.getAttribute("aria-label")?.includes(label) === true,
  );
  if (found === undefined) throw new Error(`missing legend target ${label}`);
  return found;
}

describe("React GuideColorsteps interaction", () => {
  it("keeps colorbar defaults for focus/filter-only declarations and strips host props", async () => {
    const view = render(
      <GGPlot data={binnedRows} aes={{ x: "x", y: "y", color: "score" }} width={480} height={320}>
        <GeomPoint />
        <GuideColorsteps channel="color" focus filter />
      </GGPlot>,
    );
    await waitFor(() => {
      expect(view.container.querySelector(".gg-legend-ramp")).not.toBeNull();
    });
    expect(view.container.querySelector(".gg-legend-target")).toBeNull();

    view.rerender(
      binnedChart(
        <>
          <GuideColorsteps channel="color" title="Score bins" focus filter />
          <Inspect mode="exact" />
        </>,
      ),
    );
    expect(await view.findByText("Score bins")).not.toBeNull();
    expect(view.container.querySelectorAll(".gg-legend-target")).toHaveLength(3);
    expect(view.container.querySelectorAll('input[type="checkbox"]')).toHaveLength(3);
  });

  it("aligns stepped targets, commits by pointer and keyboard, and clears on Escape", async () => {
    const view = render(binnedChart(<GuideColorsteps channel="color" focus />));
    const targets = await view.findAllByRole("button", { name: /\(color legend\)$/ });
    const steps = [...view.container.querySelectorAll(".gg-legend-step")];
    expect(targets).toHaveLength(3);
    expect(steps).toHaveLength(3);
    targets.forEach((item, index) => {
      const targetRect = item.getBoundingClientRect();
      const stepRect = steps[index].getBoundingClientRect();
      expect(stepRect.left).toBeGreaterThanOrEqual(targetRect.left - 1.5);
      expect(stepRect.right).toBeLessThanOrEqual(targetRect.right + 1.5);
      expect(stepRect.top).toBeGreaterThanOrEqual(targetRect.top - 1.5);
      expect(stepRect.bottom).toBeLessThanOrEqual(targetRect.bottom + 1.5);
    });

    const first = target(view.container, "100–1000");
    fireEvent.focus(first);
    expect(first.classList.contains("gg-legend-target-active")).toBe(true);
    fireEvent.blur(first);
    expect(first.classList.contains("gg-legend-target-active")).toBe(false);
    fireEvent.click(first);
    expect(first.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(first);
    expect(first.getAttribute("aria-pressed")).toBe("false");

    const enter = fireEvent.keyDown(first, { key: "Enter" });
    expect(enter).toBe(false);
    expect(first.getAttribute("aria-pressed")).toBe("true");
    const space = fireEvent.keyDown(first, { key: " " });
    expect(space).toBe(false);
    expect(first.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(first, { detail: 0 });
    expect(first.getAttribute("aria-pressed")).toBe("true");
    fireEvent.keyDown(first, { key: "Escape" });
    expect(first.getAttribute("aria-pressed")).toBe("false");
    expect(view.container.querySelector(".gg-legend-clear")).toBeNull();
  });

  it("previews the hovered mark's bin without Inspect, tooltip, crosshair, or emphasis", async () => {
    const interaction = createPlotInteraction();
    const oninspect = vi.fn<NonNullable<GGPlotProps["oninspect"]>>();
    const view = render(
      binnedChart(<GuideColorsteps channel="color" focus />, {
        interaction,
        interactionScope: scope,
        oninspect,
      }),
    );
    await waitFor(() => {
      expect(view.container.querySelectorAll(".gg-legend-target")).toHaveLength(3);
    });
    expect(view.container.querySelector(".gg-capture")).not.toBeNull();
    hoverMark(view.container, 1);
    const middle = target(view.container, "10–100");
    expect(middle.classList.contains("gg-legend-target-active")).toBe(true);
    expect(target(view.container, "1–10").classList.contains("gg-legend-target-active")).toBe(
      false,
    );
    expect(middle.getAttribute("aria-pressed")).toBe("false");
    expect(view.container.querySelector(".gg-tooltip")).toBeNull();
    expect(view.container.querySelector(".gg-crosshair")).toBeNull();
    expect(oninspect).not.toHaveBeenCalled();
    expect(interaction.emphasized(scope)).toEqual([]);
  });

  it("keeps an explicit Inspect declaration for mark preview and hover chrome", async () => {
    const view = render(
      binnedChart(
        <>
          <GuideColorsteps channel="color" focus />
          <Inspect mode="xy" />
        </>,
      ),
    );
    await waitFor(() => {
      expect(view.container.querySelectorAll(".gg-legend-target")).toHaveLength(3);
    });
    hoverMark(view.container, 1);
    expect(target(view.container, "10–100").classList.contains("gg-legend-target-active")).toBe(
      true,
    );
    expect(view.container.querySelector(".gg-tooltip")).not.toBeNull();
    expect(view.container.querySelector(".gg-crosshair")).not.toBeNull();
  });

  it("suppresses mark preview for preview:false and filter-only guides", async () => {
    const previewOff = render(
      binnedChart(<GuideColorsteps channel="color" focus={{ preview: false }} />),
    );
    await waitFor(() => {
      expect(previewOff.container.querySelectorAll(".gg-legend-target")).toHaveLength(3);
    });
    expect(previewOff.container.querySelector(".gg-capture")).toBeNull();
    expect(previewOff.container.querySelector(".gg-legend-target-active")).toBeNull();
    previewOff.unmount();

    const previewOffWithInspect = render(
      binnedChart(
        <>
          <GuideColorsteps channel="color" focus={{ preview: false }} />
          <Inspect mode="exact" />
        </>,
      ),
    );
    await waitFor(() => {
      expect(previewOffWithInspect.container.querySelectorAll(".gg-legend-target")).toHaveLength(3);
    });
    hoverMark(previewOffWithInspect.container, 1);
    expect(previewOffWithInspect.container.querySelector(".gg-legend-target-active")).toBeNull();
    expect(target(previewOffWithInspect.container, "10–100").getAttribute("aria-pressed")).toBe(
      "false",
    );
    previewOffWithInspect.unmount();

    const filterOnly = render(binnedChart(<GuideColorsteps channel="color" filter />));
    await waitFor(() => {
      expect(filterOnly.container.querySelectorAll('input[type="checkbox"]')).toHaveLength(3);
    });
    expect(filterOnly.container.querySelector(".gg-capture")).toBeNull();
    expect(filterOnly.container.querySelector(".gg-legend-target")).toBeNull();
  });

  it("emits the continuous colorbar advisory for focus and filter regardless of other channels", async () => {
    const rows = [
      { id: "r1", x: 1, y: 1, score: 1, group: "A" },
      { id: "r2", x: 2, y: 2, score: 2, group: "B" },
      { id: "r3", x: 3, y: 3, score: 3, group: "A" },
    ];
    const diagnosticView = (children: ReactNode) => {
      const diagnostics: Array<{ code: string; actual?: unknown }> = [];
      const view = render(
        <GGPlot
          data={rows}
          aes={{ x: "x", y: "y", color: "score", shape: "group" }}
          width={480}
          height={320}
          identity="id"
          ondiagnostic={(diagnostic) => {
            diagnostics.push(diagnostic);
          }}
        >
          <GeomPoint />
          {children}
        </GGPlot>,
      );
      return { view, diagnostics };
    };

    const focus = diagnosticView(
      <>
        <GuideColorsteps channel="color" focus />
        <GuideLegend channel="shape" focus />
      </>,
    );
    await waitFor(() => {
      expect(focus.view.container.querySelector(".gg-legend-ramp")).not.toBeNull();
      expect(
        focus.diagnostics.some(
          (diagnostic) => diagnostic.code === "INTERACTION_LEGEND_DISCRETE_ONLY",
        ),
      ).toBe(true);
    });
    expect(
      focus.diagnostics.find(
        (diagnostic) => diagnostic.code === "INTERACTION_LEGEND_DISCRETE_ONLY",
      ),
    ).toMatchObject({ actual: ["ramp"] });
    focus.view.unmount();

    const filter = diagnosticView(
      <>
        <GuideColorsteps channel="color" filter />
        <GuideLegend channel="shape" filter />
      </>,
    );
    await waitFor(() => {
      expect(filter.view.container.querySelector(".gg-legend-ramp")).not.toBeNull();
      expect(
        filter.diagnostics.some(
          (diagnostic) => diagnostic.code === "INTERACTION_LEGEND_DISCRETE_ONLY",
        ),
      ).toBe(true);
    });
    expect(
      filter.diagnostics.find(
        (diagnostic) => diagnostic.code === "INTERACTION_LEGEND_DISCRETE_ONLY",
      ),
    ).toMatchObject({ actual: ["ramp"] });
  });

  it("links committed bin emphasis with a shared controller", async () => {
    const interaction = createPlotInteraction();
    const view = render(
      binnedChart(<GuideColorsteps channel="color" focus />, {
        interaction,
        interactionScope: scope,
      }),
    );
    await waitFor(() => {
      expect(view.container.querySelectorAll(".gg-legend-target")).toHaveLength(3);
    });
    act(() => {
      interaction.setEmphasis(["r2", "r3"], { scope, source: "programmatic" });
    });
    expect(target(view.container, "10–100").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(target(view.container, "1–10"));
    expect(interaction.emphasized(scope)).toEqual(["r1", "r5"]);
    expect(target(view.container, "1–10").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(target(view.container, "1–10"));
    expect(interaction.emphasized(scope)).toEqual([]);
  });

  it("filters rows by stepped bin, omits source on raw fields, and keeps hidden bins available", async () => {
    const onlegendfilter = vi.fn<NonNullable<GGPlotProps["onlegendfilter"]>>();
    const view = render(
      binnedChart(<GuideColorsteps channel="color" filter />, { onlegendfilter }),
    );
    const checkbox = await view.findByRole("checkbox", { name: "Show 10–100" });
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(5);
    fireEvent.click(checkbox);
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(3);
    const clause = onlegendfilter.mock.calls.at(-1)?.[0].clause;
    expect(clause).toMatchObject({
      scale: "color",
      field: "score",
      values: [],
      mode: "exclude",
    });
    expect(clause).not.toHaveProperty("source");
    const restore = view.getByRole("checkbox", { name: "Show 10–100" });
    expect((restore as HTMLInputElement).checked).toBe(false);
    expect(view.getByRole("button", { name: "Reset legend filters" })).not.toBeNull();
    fireEvent.click(restore);
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(5);
  });

  it("focuses and stat-filters GeomBin2d count bins with source stat", async () => {
    const rows = [
      { id: "a", x: 0.25, y: 0.25 },
      { id: "b", x: 1.75, y: 0.25 },
      { id: "c", x: 1.75, y: 0.25 },
      { id: "d", x: 1.75, y: 1.75 },
      { id: "e", x: 1.75, y: 1.75 },
      { id: "f", x: 1.75, y: 1.75 },
    ];
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const onlegendfilter = vi.fn<NonNullable<GGPlotProps["onlegendfilter"]>>();
    const view = render(
      <GGPlot
        data={rows}
        aes={{ x: "x", y: "y" }}
        width={480}
        height={320}
        onrender={rendered}
        onlegendfilter={onlegendfilter}
      >
        <GeomBin2d bins={2} />
        <ScaleFillBinned breaks={[0, 1, 2, 3]} range={["#111", "#eee"]} />
        <GuideColorsteps channel="fill" focus filter />
      </GGPlot>,
    );
    await waitFor(() => {
      expect(view.container.querySelectorAll(".gg-legend-target")).toHaveLength(3);
      expect(rendered.mock.calls.at(-1)?.[0].candidates.size).toBe(3);
    });
    const first = target(view.container, "1–2");
    fireEvent.click(first);
    expect(first.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(view.getByRole("checkbox", { name: "Show 1–2" }));
    await waitFor(() => {
      expect(rendered.mock.calls.at(-1)?.[0].candidates.size).toBe(2);
    });
    expect(onlegendfilter.mock.calls.at(-1)?.[0].clause).toMatchObject({
      scale: "fill",
      field: "count",
      source: "stat",
      values: [],
      mode: "exclude",
    });
    fireEvent.click(view.getByRole("checkbox", { name: "Show 1–2" }));
    await waitFor(() => {
      expect(rendered.mock.calls.at(-1)?.[0].candidates.size).toBe(3);
    });
  });

  it("keeps automatic binned breaks stable through include and empty selections", async () => {
    const rows = [
      { id: "r1", x: 1, y: 1, score: 0 },
      { id: "r2", x: 2, y: 2, score: 5 },
      { id: "r3", x: 3, y: 3, score: 10 },
      { id: "r4", x: 4, y: 4, score: 20 },
    ];
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const view = render(
      <GGPlot
        data={rows}
        aes={{ x: "x", y: "y", color: "score" }}
        width={480}
        height={320}
        identity="id"
        onrender={rendered}
      >
        <GeomPoint />
        <ScaleColorBinned range={["#111", "#eee"]} />
        <GuideColorsteps channel="color" filter />
      </GGPlot>,
    );
    await waitFor(() => {
      expect(view.container.querySelectorAll('input[type="checkbox"]').length).toBeGreaterThan(1);
      expect(rendered.mock.calls.at(-1)?.[0].candidates.size).toBe(4);
    });
    const labels = () =>
      [...view.container.querySelectorAll('input[type="checkbox"]')].map(
        (input) => input.getAttribute("aria-label") ?? "",
      );
    const initial = labels();
    fireEvent.click(view.getByRole("checkbox", { name: initial[0] }));
    await waitFor(() => {
      expect(rendered.mock.calls.at(-1)?.[0].candidates.size).toBeLessThan(4);
    });
    expect(labels()).toEqual(initial);
    for (let index = 1; index < initial.length; index++) {
      fireEvent.click(view.getByRole("checkbox", { name: initial[index] }));
    }
    await waitFor(() => {
      expect(rendered.mock.calls.at(-1)?.[0].candidates.size).toBe(0);
    });
    expect(labels()).toEqual(initial);
  });

  it("drops stale binned clauses when the scale becomes discrete", async () => {
    const chart = (binned: boolean) => (
      <GGPlot
        data={binnedRows}
        aes={{ x: "x", y: "y", color: "score" }}
        width={480}
        height={320}
        identity="id"
      >
        <GeomPoint />
        {binned ? (
          <ScaleColorBinned breaks={[1, 10, 100, 1000]} range={["#111", "#777", "#eee"]} />
        ) : (
          <ScaleColorDiscrete />
        )}
        <GuideColorsteps channel="color" filter />
      </GGPlot>
    );
    const view = render(chart(true));
    const checkbox = await view.findByRole("checkbox", { name: "Show 10–100" });
    fireEvent.click(checkbox);
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(3);
    view.rerender(chart(false));
    await waitFor(() => {
      expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(5);
    });
    expect(view.container.querySelectorAll(".gg-legend-step")).toHaveLength(0);
  });

  it("keeps discrete legend filtering unchanged", async () => {
    const rows = [
      { x: 1, y: 10, group: "A" },
      { x: 2, y: 20, group: "B" },
    ];
    const view = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y", color: "group" }} width={480} height={320}>
        <GeomPoint />
        <GuideLegend channel="color" filter />
      </GGPlot>,
    );
    const checkbox = await view.findByRole("checkbox", { name: "Show A" });
    fireEvent.click(checkbox);
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(1);
    fireEvent.click(view.getByRole("checkbox", { name: "Show A" }));
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(2);
  });
});
