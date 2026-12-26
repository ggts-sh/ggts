import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";

import {
  createPlotInteraction,
  GGPlot,
  GeomPoint,
  GuideColorsteps,
  GuideLegend,
  Inspect,
  ScaleColorBinned,
  type LegendFocusEvent,
} from "../src/index.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const flushMicrotasks = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

const baseRows = [
  { id: "r1", x: 1, y: 10, group: "A", other: "X" },
  { id: "r2", x: 2, y: 20, group: "B", other: "Y" },
  { id: "r3", x: 3, y: 30, group: "C", other: "X" },
];

describe("React shared legend focus parity (#2302)", () => {
  it("supports roving tabindex, Arrow/Home/End/Enter/Space with preventDefault, and refocus on shrink", async () => {
    const chart = (rows: typeof baseRows) => (
      <GGPlot data={rows} aes={{ x: "x", y: "y", color: "group" }} width={480} height={320}>
        <GeomPoint />
        <GuideLegend channel="color" focus />
      </GGPlot>
    );
    const view = render(chart(baseRows));
    const targets = () => [
      ...view.container.querySelectorAll<HTMLButtonElement>(".gg-legend-target"),
    ];
    await waitFor(() => {
      expect(targets()).toHaveLength(3);
    });
    expect(targets().map((node) => node.tabIndex)).toEqual([0, -1, -1]);

    targets()[0].focus();
    expect(fireEvent.keyDown(targets()[0], { key: "ArrowRight" })).toBe(false);
    expect(document.activeElement).toBe(targets()[1]);
    expect(targets().map((node) => node.tabIndex)).toEqual([-1, 0, -1]);

    expect(fireEvent.keyDown(targets()[1], { key: "End" })).toBe(false);
    expect(document.activeElement).toBe(targets()[2]);
    expect(fireEvent.keyDown(targets()[2], { key: "Home" })).toBe(false);
    expect(document.activeElement).toBe(targets()[0]);
    expect(fireEvent.keyDown(targets()[0], { key: "ArrowLeft" })).toBe(false);
    expect(document.activeElement).toBe(targets()[0]);
    expect(fireEvent.keyDown(targets()[0], { key: "ArrowDown" })).toBe(false);
    expect(document.activeElement).toBe(targets()[1]);
    expect(fireEvent.keyDown(targets()[1], { key: "ArrowUp" })).toBe(false);
    expect(document.activeElement).toBe(targets()[0]);

    expect(fireEvent.keyDown(targets()[0], { key: "Enter" })).toBe(false);
    expect(targets()[0].getAttribute("aria-pressed")).toBe("true");
    expect(fireEvent.keyDown(targets()[0], { key: " " })).toBe(false);
    expect(targets()[0].getAttribute("aria-pressed")).toBe("false");

    fireEvent.keyDown(targets()[0], { key: "End" });
    expect(document.activeElement).toBe(targets()[2]);
    view.rerender(chart(baseRows.slice(0, 2)));
    await flushMicrotasks();
    expect(targets()).toHaveLength(2);
    expect(targets().map((node) => node.tabIndex)).toEqual([-1, 0]);
    expect(document.activeElement).toBe(targets()[1]);
  });

  it("classifies touch commits and suppresses synthetic clicks", async () => {
    const focusEvents: LegendFocusEvent[] = [];
    const view = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        identity="id"
        onlegendfocus={(event) => {
          focusEvents.push(event);
        }}
      >
        <GeomPoint />
        <GuideLegend channel="color" focus />
      </GGPlot>,
    );

    const target = (await view.findAllByRole("button", { name: /\(color legend\)$/ }))[0];
    fireEvent.pointerDown(target, { pointerType: "touch" });
    fireEvent.pointerUp(target, { pointerType: "touch" });
    fireEvent.click(target, { detail: 1 });
    expect(target.getAttribute("aria-pressed")).toBe("true");
    expect(focusEvents.filter((event) => event.phase === "change")).toEqual([
      expect.objectContaining({ state: "committed", source: "touch" }),
    ]);
  });

  it("auto-fades the clear control after inactivity and returns focus without preview resurrection", async () => {
    vi.useFakeTimers();
    const events: LegendFocusEvent[] = [];
    const view = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        identity="id"
        onlegendfocus={(event) => {
          events.push(event);
        }}
      >
        <GeomPoint />
        <GuideLegend channel="color" focus />
      </GGPlot>,
    );

    const target = view.container.querySelector<HTMLButtonElement>(".gg-legend-target")!;
    fireEvent.click(target);
    const clear = () => view.container.querySelector<HTMLButtonElement>(".gg-legend-clear")!;
    expect(clear()).not.toBeNull();
    expect(clear().classList.contains("gg-legend-clear-faded")).toBe(false);
    expect(clear().tabIndex).toBe(0);
    expect(clear().getAttribute("aria-hidden")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(2600);
    });
    expect(clear().classList.contains("gg-legend-clear-faded")).toBe(true);
    expect(clear().tabIndex).toBe(-1);
    expect(clear().getAttribute("aria-hidden")).toBe("true");

    fireEvent.pointerEnter(target, { pointerType: "mouse" });
    expect(clear().classList.contains("gg-legend-clear-faded")).toBe(false);

    events.length = 0;
    fireEvent.pointerDown(clear(), { pointerType: "touch" });
    fireEvent.click(clear(), { detail: 1 });
    expect(events).toEqual([{ type: "legend-focus", phase: "clear", source: "touch" }]);
    await flushMicrotasks();
    expect(document.activeElement).toBe(target);
    expect(events).toEqual([{ type: "legend-focus", phase: "clear", source: "touch" }]);
  });

  it("preserves active controller emphasis on preview leave and suppresses empty-key previews/commits", async () => {
    const interaction = createPlotInteraction();
    const scope = { keys: "plot" };
    interaction.setEmphasis(["r1"], { scope, source: "programmatic" });
    const events: LegendFocusEvent[] = [];
    const view = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        identity="id"
        interaction={interaction}
        interactionScope={scope}
        onlegendfocus={(event) => {
          events.push(event);
        }}
      >
        <GeomPoint />
        <GuideLegend channel="color" focus />
      </GGPlot>,
    );
    const targets = await view.findAllByRole("button", { name: /\(color legend\)$/ });
    fireEvent.pointerEnter(targets[1], { pointerType: "mouse" });
    fireEvent.pointerLeave(targets[1], { pointerType: "mouse" });
    expect(events.some((event) => event.phase === "clear")).toBe(false);
    expect(interaction.emphasized(scope)).toEqual(["r1"]);

    const nullKeyEvents: LegendFocusEvent[] = [];
    const nullView = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        identity={() => null as unknown as PropertyKey}
        onlegendfocus={(event) => {
          nullKeyEvents.push(event);
        }}
      >
        <GeomPoint />
        <GuideLegend channel="color" focus />
      </GGPlot>,
    );
    const nullTarget = (await nullView.findAllByRole("button", { name: /\(color legend\)$/ }))[0];
    fireEvent.pointerEnter(nullTarget, { pointerType: "mouse" });
    fireEvent.click(nullTarget);
    expect(nullKeyEvents).toEqual([]);
    expect(nullTarget.getAttribute("aria-pressed")).toBe("false");
  });

  it("sizes vertical colorsteps hit targets to swatch width only", async () => {
    const rows = [
      { id: "r1", x: 1, y: 1, score: 5 },
      { id: "r2", x: 2, y: 2, score: 15 },
      { id: "r3", x: 3, y: 3, score: 150 },
    ];
    const view = render(
      <GGPlot
        data={rows}
        aes={{ x: "x", y: "y", color: "score" }}
        width={480}
        height={320}
        identity="id"
      >
        <GeomPoint />
        <ScaleColorBinned breaks={[1, 10, 100, 1000]} range={["#111", "#777", "#eee"]} />
        <GuideColorsteps channel="color" focus />
      </GGPlot>,
    );
    const targets = await view.findAllByRole("button", { name: /\(color legend\)$/ });
    const steps = [...view.container.querySelectorAll(".gg-legend-step")];
    const legendBox = view.container.querySelector(".gg-legend")!.getBoundingClientRect();
    expect(targets.length).toBeGreaterThan(0);
    expect(steps.length).toBe(targets.length);
    const stepRect = steps[0].getBoundingClientRect();
    const targetRect = targets[0].getBoundingClientRect();
    expect(targetRect.width).toBeCloseTo(Math.max(24, stepRect.width), 0);
    expect(targetRect.width).toBeLessThan(legendBox.width);
  });

  it("accepts tool='inspect' with select='interval' on focused colorsteps without explicit inspect", async () => {
    const diagnostics: { code: string }[] = [];
    const rows = [
      { id: "r1", x: 1, y: 1, score: 5 },
      { id: "r2", x: 2, y: 2, score: 15 },
    ];
    const view = render(
      <GGPlot
        data={rows}
        aes={{ x: "x", y: "y", color: "score" }}
        width={480}
        height={320}
        identity="id"
        select="interval"
        tool="inspect"
        ondiagnostic={(diagnostic) => {
          diagnostics.push(diagnostic);
        }}
      >
        <GeomPoint />
        <ScaleColorBinned breaks={[1, 10, 100]} range={["#111", "#eee"]} />
        <GuideColorsteps channel="color" focus />
      </GGPlot>,
    );
    await waitFor(() => {
      expect(view.container.querySelector(".gg-capture")).not.toBeNull();
    });
    expect(
      diagnostics.filter((diagnostic) => diagnostic.code === "INTERACTION_TOOL_UNAVAILABLE"),
    ).toEqual([]);
  });

  it("emits fullLabel on focus events and evaluates discrete-only advisories per channel", async () => {
    const longLabel = "Very Long Descriptive Category Name Alpha";
    const shortRows = [
      { id: "r1", x: 1, y: 1, score: 1, group: longLabel },
      { id: "r2", x: 2, y: 2, score: 2, group: "Short" },
    ];
    const focusEvents: LegendFocusEvent[] = [];
    const diagnostics: Array<{ code: string; actual?: unknown }> = [];
    const view = render(
      <GGPlot
        data={shortRows}
        aes={{ x: "x", y: "y", color: "score", shape: "group" }}
        width={480}
        height={320}
        identity="id"
        legendFocus
        onlegendfocus={(event) => {
          focusEvents.push(event);
        }}
        ondiagnostic={(diagnostic) => {
          diagnostics.push(diagnostic);
        }}
      >
        <GeomPoint />
        <GuideLegend channel="shape" filter />
      </GGPlot>,
    );
    const shapeTarget = await view.findByRole("button", {
      name: new RegExp(`${longLabel} \\(shape legend\\)$`),
    });
    fireEvent.click(shapeTarget);
    expect(focusEvents.at(-1)).toMatchObject({
      type: "legend-focus",
      phase: "change",
      state: "committed",
      label: longLabel,
    });
    expect(view.getByRole("checkbox", { name: `Show ${longLabel}` })).not.toBeNull();
    await waitFor(() => {
      expect(
        diagnostics.some((diagnostic) => diagnostic.code === "INTERACTION_LEGEND_DISCRETE_ONLY"),
      ).toBe(true);
    });
  });

  it("announces focus preview, commit, and clear via polite live region on focus-only plots", async () => {
    const view = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        identity="id"
      >
        <GeomPoint />
        <GuideLegend channel="color" focus />
      </GGPlot>,
    );
    const target = (await view.findAllByRole("button", { name: /\(color legend\)$/ }))[0];
    const status = view.container.querySelector<HTMLElement>(
      '[role="status"][aria-live="polite"][aria-atomic="true"]',
    );
    expect(status).not.toBeNull();
    fireEvent.pointerEnter(target, { pointerType: "mouse" });
    await flushMicrotasks();
    expect(status?.textContent).toBe("A previewed, 1 datum.");
    fireEvent.click(target);
    await flushMicrotasks();
    expect(status?.textContent).toBe("A focused, 1 datum.");
    fireEvent.keyDown(target, { key: "Escape" });
    await flushMicrotasks();
    expect(status?.textContent).toBe("Legend focus cleared.");
  });

  it("clears legend announcement when inspection updates so live text is not shadowed", async () => {
    const view = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        identity="id"
      >
        <GeomPoint />
        <GuideLegend channel="color" focus />
        <Inspect mode="exact" />
      </GGPlot>,
    );
    const target = (await view.findAllByRole("button", { name: /\(color legend\)$/ }))[0];
    const status = view.container.querySelector<HTMLElement>(
      '[role="status"][aria-live="polite"][aria-atomic="true"]',
    );
    fireEvent.click(target);
    await flushMicrotasks();
    expect(status?.textContent).toBe("A focused, 1 datum.");

    const capture = view.container.querySelector(".gg-capture")!;
    fireEvent.focus(capture);
    await flushMicrotasks();
    expect(status?.textContent).not.toBe("A focused, 1 datum.");
    expect(status?.textContent).toContain("x:");
  });

  it("previews the stepped bin during keyboard traversal without explicit inspect", async () => {
    const rows = [
      { id: "r1", x: 1, y: 1, score: 5 },
      { id: "r2", x: 2, y: 2, score: 150 },
    ];
    const view = render(
      <GGPlot
        data={rows}
        aes={{ x: "x", y: "y", color: "score" }}
        width={480}
        height={320}
        identity="id"
      >
        <GeomPoint />
        <ScaleColorBinned breaks={[1, 10, 1000]} range={["#111", "#eee"]} />
        <GuideColorsteps channel="color" focus />
      </GGPlot>,
    );
    await waitFor(() => {
      expect(view.container.querySelector(".gg-capture")).not.toBeNull();
    });
    const capture = view.container.querySelector(".gg-capture")!;
    fireEvent.focus(capture);
    await waitFor(() => {
      expect(view.container.querySelectorAll(".gg-legend-target-active")).toHaveLength(1);
    });
    fireEvent.blur(capture, { relatedTarget: null });
    await waitFor(() => {
      expect(view.container.querySelectorAll(".gg-legend-target-active")).toHaveLength(0);
    });
  });

  it("renders Clear when controller emphasis matches a non-focused legend channel", async () => {
    const interaction = createPlotInteraction();
    const scope = { keys: "cross-channel" };
    interaction.setEmphasis(["r1"], { scope, source: "programmatic" });
    const view = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group", shape: "other" }}
        width={480}
        height={320}
        identity="id"
        interaction={interaction}
        interactionScope={scope}
      >
        <GeomPoint />
        <GuideLegend channel="color" focus />
      </GGPlot>,
    );
    await waitFor(() => {
      expect(view.container.querySelector(".gg-legend-clear")).not.toBeNull();
    });
  });

  it("preserves controller emphasis when pointerLeave runs before React flushes setEmphasis", async () => {
    const interaction = createPlotInteraction();
    const scope = { keys: "sync-leave" };
    const events: LegendFocusEvent[] = [];
    const view = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        identity="id"
        interaction={interaction}
        interactionScope={scope}
        onlegendfocus={(event) => {
          events.push(event);
        }}
      >
        <GeomPoint />
        <GuideLegend channel="color" focus />
      </GGPlot>,
    );
    const target = (await view.findAllByRole("button", { name: /\(color legend\)$/ }))[0];
    fireEvent.pointerEnter(target, { pointerType: "mouse" });
    interaction.setEmphasis(["r2"], { scope, source: "programmatic" });
    fireEvent.pointerLeave(target, { pointerType: "mouse" });
    expect(events.some((event) => event.phase === "clear")).toBe(false);
    expect(interaction.emphasized(scope)).toEqual(["r2"]);
  });
});
