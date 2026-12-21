import { afterEach, describe, expect, it } from "vitest";
import { act, type ReactNode } from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";

import {
  createPlotInteraction,
  GGPlot,
  GeomPoint,
  GuideColorsteps,
  GuideLegend,
  Inspect,
  ScaleColorBinned,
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
    expect(enter).toBe(true);
    const space = fireEvent.keyDown(first, { key: " " });
    expect(space).toBe(true);
    fireEvent.click(first, { detail: 0 });
    expect(first.getAttribute("aria-pressed")).toBe("true");
    fireEvent.keyDown(first, { key: "Escape" });
    expect(first.getAttribute("aria-pressed")).toBe("false");
    expect(view.container.querySelector(".gg-legend-clear")).toBeNull();
  });

  it("previews the hovered mark's bin without mutating emphasis", async () => {
    const interaction = createPlotInteraction();
    const view = render(
      binnedChart(
        <>
          <GuideColorsteps channel="color" focus />
          <Inspect mode="exact" />
        </>,
        { interaction, interactionScope: scope },
      ),
    );
    await waitFor(() => {
      expect(view.container.querySelectorAll(".gg-legend-target")).toHaveLength(3);
    });
    hoverMark(view.container, 1);
    const middle = target(view.container, "10–100");
    expect(middle.classList.contains("gg-legend-target-active")).toBe(true);
    expect(target(view.container, "1–10").classList.contains("gg-legend-target-active")).toBe(
      false,
    );
    expect(middle.getAttribute("aria-pressed")).toBe("false");
    expect(interaction.emphasized(scope)).toEqual([]);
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

  it("filters rows by stepped bin and keeps hidden bins available to restore", async () => {
    const view = render(binnedChart(<GuideColorsteps channel="color" filter />));
    const checkbox = await view.findByRole("checkbox", { name: "Show 10–100" });
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(5);
    fireEvent.click(checkbox);
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(3);
    const restore = view.getByRole("checkbox", { name: "Show 10–100" });
    expect((restore as HTMLInputElement).checked).toBe(false);
    expect(view.getByRole("button", { name: "Reset legend filters" })).not.toBeNull();
    fireEvent.click(restore);
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(5);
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
