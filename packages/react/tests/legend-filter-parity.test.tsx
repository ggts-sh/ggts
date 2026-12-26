import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { Component, type ReactNode } from "react";

import {
  GGPlot,
  GeomPoint,
  GuideLegend,
  ThemeDark,
  type GGPlotProps,
  type LegendFilterEvent,
} from "../src/index.js";

afterEach(cleanup);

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

class CatchError extends Component<
  { children: ReactNode; onError: (error: unknown) => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

describe("React shared legend filter parity (#2302)", () => {
  it("supports focus and filtering on merged legends enabled via a secondary aesthetic", async () => {
    const onlegendfocus = vi.fn<NonNullable<GGPlotProps["onlegendfocus"]>>();
    const onlegendfilter = vi.fn<NonNullable<GGPlotProps["onlegendfilter"]>>();
    const view = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group", shape: "group" }}
        width={480}
        height={320}
        identity="id"
        onlegendfocus={onlegendfocus}
        onlegendfilter={onlegendfilter}
      >
        <GeomPoint />
        <GuideLegend channel="shape" focus filter />
      </GGPlot>,
    );
    const targets = await view.findAllByRole("button", { name: /\(color \+ shape legend\)$/ });
    expect(targets).toHaveLength(3);
    fireEvent.click(targets[0]);
    expect(targets[0].getAttribute("aria-pressed")).toBe("true");
    expect(onlegendfocus.mock.calls.at(-1)?.[0]).toMatchObject({
      type: "legend-focus",
      phase: "change",
      state: "committed",
      scale: "color",
      value: "A",
    });

    const pointMarks = () =>
      view.container.querySelectorAll(
        ".gg-points circle, .gg-points rect, .gg-points path, .gg-points polygon",
      );
    expect(pointMarks()).toHaveLength(3);
    const checkbox = view.getByRole("checkbox", { name: "Show A" });
    fireEvent.click(checkbox);
    expect(pointMarks()).toHaveLength(2);
    expect(onlegendfilter.mock.calls.at(-1)?.[0]).toMatchObject({
      type: "legend-filter",
      phase: "change",
      clause: { scale: "color", field: "group", values: ["A"], mode: "exclude" },
    });
  });

  it("disables filter controls when a legend contains a scaled-constant entry", async () => {
    const view = render(
      <GGPlot data={baseRows} aes={{ x: "x", y: "y" }} width={480} height={320} identity="id">
        <GeomPoint aes={{ color: "group" }} />
        <GeomPoint aes={{ color: { value: "threshold", scale: true } }} />
        <GuideLegend channel="color" filter />
      </GGPlot>,
    );
    await waitFor(() => {
      expect(view.container.querySelector("svg.gg-plot")).not.toBeNull();
    });
    expect(view.container.querySelector(".gg-legend-filters")).toBeNull();
    expect(view.queryAllByRole("checkbox")).toHaveLength(0);
  });

  it("emits atomic phase:clear resets on filter mode flips and field remaps", async () => {
    const events: LegendFilterEvent[] = [];
    const chart = (mode: "exclude" | "include", colorField: "group" | "other") => (
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: colorField }}
        width={480}
        height={320}
        identity="id"
        onlegendfilter={(event) => {
          events.push(event);
        }}
      >
        <GeomPoint />
        <GuideLegend channel="color" filter={{ mode }} />
      </GGPlot>
    );

    const view = render(chart("exclude", "group"));
    fireEvent.click(await view.findByRole("checkbox", { name: "Show A" }));
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(2);
    events.length = 0;

    view.rerender(chart("include", "group"));
    await waitFor(() => {
      expect(events).toEqual([
        { type: "legend-filter", phase: "clear", source: "programmatic", clause: null },
      ]);
    });
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(3);

    fireEvent.click(view.getByRole("checkbox", { name: "Show A" }));
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(2);
    events.length = 0;

    view.rerender(chart("include", "other"));
    await waitFor(() => {
      expect(events).toEqual([
        { type: "legend-filter", phase: "clear", source: "programmatic", clause: null },
      ]);
    });
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(3);
  });

  it("emits programmatic change and remove events during catalog reconciliation", async () => {
    const events: LegendFilterEvent[] = [];
    const chart = (rows: typeof baseRows) => (
      <GGPlot
        data={rows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        identity="id"
        onlegendfilter={(event) => {
          events.push(event);
        }}
      >
        <GeomPoint />
        <GuideLegend channel="color" filter />
      </GGPlot>
    );

    const view = render(chart(baseRows));
    fireEvent.click(await view.findByRole("checkbox", { name: "Show A" }));
    fireEvent.click(view.getByRole("checkbox", { name: "Show B" }));
    events.length = 0;

    view.rerender(chart(baseRows.slice(1)));
    await waitFor(() => {
      expect(events).toEqual([
        {
          type: "legend-filter",
          phase: "change",
          source: "programmatic",
          clause: { scale: "color", field: "group", values: ["B"], mode: "exclude" },
        },
      ]);
    });
    events.length = 0;

    view.rerender(chart(baseRows.slice(2)));
    await waitFor(() => {
      expect(events).toEqual([
        {
          type: "legend-filter",
          phase: "remove",
          source: "programmatic",
          clause: { scale: "color", field: "group", values: [], mode: "exclude" },
        },
      ]);
    });
  });

  it("classifies filter pointer sources for touch, canceled touch, and keyboard", async () => {
    const filterEvents: LegendFilterEvent[] = [];
    const view = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        identity="id"
        onlegendfilter={(event) => {
          filterEvents.push(event);
        }}
      >
        <GeomPoint />
        <GuideLegend channel="color" filter />
      </GGPlot>,
    );

    const showA = await view.findByRole("checkbox", { name: "Show A" });
    fireEvent.pointerDown(showA, { pointerType: "touch" });
    fireEvent.click(showA, { detail: 1 });
    expect(filterEvents.at(-1)?.source).toBe("touch");

    const showB = view.getByRole("checkbox", { name: "Show B" });
    fireEvent.pointerDown(showB, { pointerType: "touch" });
    fireEvent.pointerCancel(showB);
    fireEvent.click(showB, { detail: 1 });
    expect(filterEvents.at(-1)?.source).toBe("pointer");

    fireEvent.click(showB, { detail: 0 });
    expect(filterEvents.at(-1)?.source).toBe("keyboard");
  });

  it("renders fieldset/legend outside .gg-plot-root, applies theme vars, restores Reset focus, announces live text, and ships forced-colors/focus-visible CSS with zero z-index", async () => {
    const view = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        identity="id"
      >
        <GeomPoint />
        <ThemeDark />
        <GuideLegend channel="color" filter />
      </GGPlot>,
    );
    const root = view.container.querySelector<HTMLElement>(".gg-plot-root")!;
    const fieldset = await waitFor(() => {
      const node = view.container.querySelector<HTMLFieldSetElement>("fieldset.gg-legend-filters");
      if (node === null) throw new Error("missing fieldset");
      return node;
    });
    expect(root.contains(fieldset)).toBe(false);
    expect(fieldset.querySelector("legend")?.textContent).toBe("Filter legend");
    expect(getComputedStyle(fieldset).position).toBe("static");
    expect(getComputedStyle(fieldset).zIndex).toBe("auto");
    expect(fieldset.style.getPropertyValue("--gg-theme-tooltipPaper")).not.toBe("");

    const css = document.querySelector("#gg-react-plot-chrome")?.textContent ?? "";
    expect(css).toContain("@media (forced-colors: active)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(":focus-visible");
    expect(css).not.toContain("z-index");

    const status = view.container.querySelector<HTMLElement>(
      '[role="status"][aria-live="polite"][aria-atomic="true"]',
    );
    expect(status).not.toBeNull();

    const showA = view.getByRole("checkbox", { name: "Show A" });
    fireEvent.click(showA);
    await flushMicrotasks();
    expect(status?.textContent).toBe("A hidden.");

    const reset = view.getByRole("button", { name: "Reset legend filters" });
    expect(reset.textContent).toBe("Reset");
    reset.focus();
    fireEvent.click(reset);
    await flushMicrotasks();
    expect(document.activeElement).toBe(showA);
  });

  it("merges plot-wide legendFilter options with last explicit option winning and rejects invalid mode", async () => {
    const events: LegendFilterEvent[] = [];
    const view = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        identity="id"
        legendFilter={{ mode: "include", multiple: false }}
        onlegendfilter={(event) => {
          events.push(event);
        }}
      >
        <GeomPoint />
        <GuideLegend channel="color" filter={{ mode: "exclude" }} />
      </GGPlot>,
    );
    fireEvent.click(await view.findByRole("checkbox", { name: "Show A" }));
    expect(events.at(-1)?.clause).toEqual({
      scale: "color",
      field: "group",
      values: ["B", "C"],
      mode: "exclude",
    });

    const onError = vi.fn<(error: unknown) => void>();
    render(
      <CatchError onError={onError}>
        <GGPlot
          data={baseRows}
          aes={{ x: "x", y: "y", color: "group" }}
          width={480}
          height={320}
          legendFilter={{ mode: "invalid" as "include" }}
        >
          <GeomPoint />
        </GGPlot>
      </CatchError>,
    );
    await waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
    expect(onError.mock.calls[0]?.[0]).toBeInstanceOf(TypeError);
  });

  it("resets atomically with phase:clear when mode flips and catalog shrinks in one render", async () => {
    const events: LegendFilterEvent[] = [];
    const chart = (mode: "exclude" | "include", rows: typeof baseRows) => (
      <GGPlot
        data={rows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        identity="id"
        onlegendfilter={(event) => {
          events.push(event);
        }}
      >
        <GeomPoint />
        <GuideLegend channel="color" filter={{ mode }} />
      </GGPlot>
    );
    const view = render(chart("exclude", baseRows));
    fireEvent.click(await view.findByRole("checkbox", { name: "Show A" }));
    fireEvent.click(view.getByRole("checkbox", { name: "Show B" }));
    events.length = 0;

    view.rerender(chart("include", baseRows.slice(1)));
    await waitFor(() => {
      expect(events).toEqual([
        { type: "legend-filter", phase: "clear", source: "programmatic", clause: null },
      ]);
    });
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(2);
  });

  it("treats runtime null legendFocus and legendFilter as disabled without throwing", async () => {
    const view = render(
      <GGPlot
        data={baseRows}
        aes={{ x: "x", y: "y", color: "group" }}
        width={480}
        height={320}
        legendFocus={null as unknown as boolean}
        legendFilter={null as unknown as boolean}
      >
        <GeomPoint />
      </GGPlot>,
    );
    await waitFor(() => {
      expect(view.container.querySelector("svg.gg-plot")).not.toBeNull();
    });
    expect(view.container.querySelector(".gg-legend-target")).toBeNull();
    expect(view.container.querySelector(".gg-legend-filters")).toBeNull();
  });
});
