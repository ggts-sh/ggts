import { Activity, Component, StrictMode, Suspense, use, type ReactNode } from "react";
import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  createPlotInteraction,
  FacetWrap,
  GGPlot,
  GeomLine,
  GeomPoint,
  GuideLegend,
  Inspect,
  type GGPlotProps,
} from "../src/index.js";

class ErrorBoundary extends Component<
  { onError: (error: unknown) => void; children: ReactNode },
  { error: unknown }
> {
  override state: { error: unknown } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  override componentDidCatch(error: unknown) {
    this.props.onError(error);
  }

  override render() {
    if (this.state.error !== null) return <div data-testid="fallback">failed</div>;
    return this.props.children;
  }
}

async function flushMicrotasks() {
  await act(async () => {
    await Promise.resolve();
  });
}

describe("React render error settlement (#2069)", () => {
  it("swaps a geom child in the same render as a data change without throwing", async () => {
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const onError = vi.fn<(error: unknown) => void>();
    const chart = (swapped: boolean) => (
      <ErrorBoundary onError={onError}>
        <GGPlot
          data={
            swapped
              ? [
                  { newX: 1, y: 2 },
                  { newX: 2, y: 4 },
                ]
              : [
                  { oldX: 1, y: 2 },
                  { oldX: 2, y: 4 },
                ]
          }
          width={480}
          height={320}
          onrender={rendered}
        >
          {swapped ? (
            <GeomLine key="b" aes={{ x: "newX", y: "y" }} />
          ) : (
            <GeomPoint key="a" aes={{ x: "oldX", y: "y" }} />
          )}
        </GGPlot>
      </ErrorBoundary>
    );

    const view = render(chart(false));
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(2);
    rendered.mockClear();

    view.rerender(chart(true));
    await flushMicrotasks();

    expect(onError).not.toHaveBeenCalled();
    expect(view.queryByTestId("fallback")).toBeNull();
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(0);
    expect(view.container.querySelectorAll(".gg-paths path")).toHaveLength(1);
    expect(rendered.mock.calls.at(-1)?.[1].layers.map((layer) => layer.geom)).toEqual(["line"]);
  });

  it("reveals a hidden Activity FacetWrap in the same update as controlled zoom={true}", async () => {
    const interaction = createPlotInteraction();
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const onError = vi.fn<(error: unknown) => void>();
    const data = [
      { x: 1, y: 2, group: "A" },
      { x: 2, y: 3, group: "B" },
    ];
    const chart = (revealed: boolean) => (
      <ErrorBoundary onError={onError}>
        <GGPlot
          data={data}
          aes={{ x: "x", y: "y" }}
          width={480}
          height={320}
          zoom={revealed}
          interaction={interaction}
          interactionScope={{ keys: "plot" }}
          onrender={rendered}
        >
          <GeomPoint />
          <Activity mode={revealed ? "visible" : "hidden"}>
            <FacetWrap field="group" />
          </Activity>
        </GGPlot>
      </ErrorBoundary>
    );

    const view = render(chart(false));
    await flushMicrotasks();
    // While hidden, the facet must not affect the chart.
    expect(rendered.mock.calls.at(-1)?.[1].facet).toBeUndefined();
    expect(view.container.querySelectorAll(".gg-panel")).toHaveLength(1);
    rendered.mockClear();

    view.rerender(chart(true));
    await flushMicrotasks();

    expect(onError).not.toHaveBeenCalled();
    expect(view.queryByTestId("fallback")).toBeNull();
    expect(rendered.mock.calls.at(-1)?.[1].facet).toEqual({ wrap: { field: "group" } });
    expect(view.container.querySelectorAll(".gg-panel")).toHaveLength(2);
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(2);
  });

  it("reveals a hidden Activity FacetWrap after an intermediate plot commit", async () => {
    const interaction = createPlotInteraction();
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const onError = vi.fn<(error: unknown) => void>();
    const data = [
      { x: 1, y: 2, group: "A" },
      { x: 2, y: 3, group: "B" },
    ];
    const chart = (revealed: boolean, size: number) => (
      <ErrorBoundary onError={onError}>
        <GGPlot
          data={data}
          aes={{ x: "x", y: "y" }}
          width={480}
          height={320}
          zoom={revealed}
          interaction={interaction}
          interactionScope={{ keys: "plot" }}
          onrender={rendered}
        >
          <GeomPoint size={size} />
          <Activity mode={revealed ? "visible" : "hidden"}>
            <FacetWrap field="group" />
          </Activity>
        </GGPlot>
      </ErrorBoundary>
    );

    const view = render(chart(false, 3));
    await flushMicrotasks();
    // Commit another update while Activity stays hidden so registry.commit drops unclaimed entries.
    view.rerender(chart(false, 5));
    await flushMicrotasks();
    expect(rendered.mock.calls.at(-1)?.[1].facet).toBeUndefined();

    view.rerender(chart(true, 5));
    await flushMicrotasks();

    expect(onError).not.toHaveBeenCalled();
    expect(view.queryByTestId("fallback")).toBeNull();
    expect(rendered.mock.calls.at(-1)?.[1].facet).toEqual({ wrap: { field: "group" } });
    expect(view.container.querySelectorAll(".gg-panel")).toHaveLength(2);
  });

  it("hides a visible Activity geom and reveals its replacement in the same data update", async () => {
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const onError = vi.fn<(error: unknown) => void>();
    const chart = (swapped: boolean) => (
      <ErrorBoundary onError={onError}>
        <GGPlot
          data={
            swapped
              ? [
                  { newX: 1, y: 2 },
                  { newX: 2, y: 4 },
                ]
              : [
                  { oldX: 1, y: 2 },
                  { oldX: 2, y: 4 },
                ]
          }
          width={480}
          height={320}
          onrender={rendered}
        >
          <Activity mode={swapped ? "hidden" : "visible"}>
            <GeomPoint aes={{ x: "oldX", y: "y" }} />
          </Activity>
          <Activity mode={swapped ? "visible" : "hidden"}>
            <GeomLine aes={{ x: "newX", y: "y" }} />
          </Activity>
        </GGPlot>
      </ErrorBoundary>
    );

    const view = render(chart(false));
    await flushMicrotasks();
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(2);

    view.rerender(chart(true));
    await flushMicrotasks();

    expect(onError).not.toHaveBeenCalled();
    expect(view.queryByTestId("fallback")).toBeNull();
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(0);
    expect(view.container.querySelectorAll(".gg-paths path")).toHaveLength(1);
  });

  it("preserves active legend filter and focus across a transient render error", async () => {
    const onlegendfilter = vi.fn<NonNullable<GGPlotProps["onlegendfilter"]>>();
    const onError = vi.fn<(error: unknown) => void>();
    const chart = (swapped: boolean) => (
      <ErrorBoundary onError={onError}>
        <GGPlot
          data={
            swapped
              ? [
                  { newX: 1, y: 2, group: "A" },
                  { newX: 2, y: 3, group: "B" },
                  { newX: 3, y: 1, group: "B" },
                ]
              : [
                  { oldX: 1, y: 2, group: "A" },
                  { oldX: 2, y: 3, group: "B" },
                  { oldX: 3, y: 1, group: "B" },
                ]
          }
          width={480}
          height={320}
          legendFilter
          onlegendfilter={onlegendfilter}
        >
          {swapped ? (
            <GeomPoint key="b" aes={{ x: "newX", y: "y", color: "group" }} />
          ) : (
            <GeomPoint key="a" aes={{ x: "oldX", y: "y", color: "group" }} />
          )}
        </GGPlot>
      </ErrorBoundary>
    );

    const view = render(chart(false));
    const checkbox = view.getByRole("checkbox", { name: "Show A" });
    checkbox.focus();
    fireEvent.click(checkbox);
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(2);
    onlegendfilter.mockClear();

    view.rerender(chart(true));
    await flushMicrotasks();

    expect(onError).not.toHaveBeenCalled();
    expect(onlegendfilter).not.toHaveBeenCalled();
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(2);
    expect(document.activeElement).toBe(checkbox);
  });

  it("drops the last geom child in the same render as a data change without throwing", async () => {
    const onError = vi.fn<(error: unknown) => void>();
    const chart = (shown: boolean) => (
      <ErrorBoundary onError={onError}>
        <GGPlot data={shown ? [{ oldX: 1, y: 2 }] : [{ newX: 1, y: 2 }]} width={480} height={320}>
          {shown && <GeomPoint aes={{ x: "oldX", y: "y" }} />}
        </GGPlot>
      </ErrorBoundary>
    );

    const view = render(chart(true));
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(1);

    view.rerender(chart(false));
    await flushMicrotasks();

    expect(onError).not.toHaveBeenCalled();
    expect(view.queryByTestId("fallback")).toBeNull();
    expect(view.container.querySelector<HTMLElement>(".gg-plot-root")?.dataset["ggReady"]).toBe(
      "false",
    );
  });

  it("ignores a render error from a suspended sibling whose provisional layer never commits", async () => {
    const onError = vi.fn<(error: unknown) => void>();
    const pending = new Promise<void>(() => {
      // Stays pending so Suspense falls back to null.
    });
    function SuspendedChild() {
      return (
        <>
          <GeomPoint aes={{ x: "missing", y: "y" }} />
          <Blocker />
        </>
      );
    }
    function Blocker() {
      use(pending);
      return null;
    }

    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(
        <div style={{ width: 480 }}>
          <ErrorBoundary onError={onError}>
            <GGPlot data={[{ x: 1, y: 2 }]} height={320}>
              <GeomPoint aes={{ x: "x", y: "y" }} />
              <Suspense fallback={null}>
                <SuspendedChild />
              </Suspense>
            </GGPlot>
          </ErrorBoundary>
        </div>,
      );
      await Promise.resolve();
    });

    expect(onError).not.toHaveBeenCalled();
    expect(view.queryByTestId("fallback")).toBeNull();
    await waitFor(() => {
      expect(view.container.querySelector<HTMLElement>(".gg-plot-root")?.dataset["ggReady"]).toBe(
        "true",
      );
    });
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(1);
  });

  it("removes an Inspect identity accessor in the same render as a data shape change", async () => {
    const onError = vi.fn<(error: unknown) => void>();
    type Row = Record<string, string | number>;
    const chart = (withInspect: boolean) => (
      <ErrorBoundary onError={onError}>
        <GGPlot
          data={withInspect ? [{ x: 1, y: 2, oldKey: "k1" }] : [{ x: 1, y: 2 }]}
          aes={{ x: "x", y: "y" }}
          width={480}
          height={320}
        >
          <GeomPoint />
          {withInspect && (
            <Inspect
              identity={(row: Row) => {
                if (typeof row["oldKey"] !== "string") throw new Error("missing oldKey");
                return row["oldKey"];
              }}
            />
          )}
        </GGPlot>
      </ErrorBoundary>
    );

    const view = render(chart(true));
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(1);

    view.rerender(chart(false));
    await flushMicrotasks();

    expect(onError).not.toHaveBeenCalled();
    expect(view.queryByTestId("fallback")).toBeNull();
    expect(view.container.querySelectorAll(".gg-points circle")).toHaveLength(1);
  });

  it("delivers a settled mount error to the nearest ErrorBoundary under StrictMode", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const onError = vi.fn<(error: unknown) => void>();
      const view = render(
        <StrictMode>
          <ErrorBoundary onError={onError}>
            <GGPlot data={[{ x: 1, y: 2 }]} width={480} height={320}>
              <GeomPoint aes={{ x: "missing", y: "y" }} />
            </GGPlot>
          </ErrorBoundary>
        </StrictMode>,
      );
      expect(view.getByTestId("fallback")).toBeTruthy();
      expect(onError).toHaveBeenCalled();
      expect(String(onError.mock.calls[0]?.[0])).toMatch(/Unknown field "missing"/);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("delivers the settled child's error when a swapped child still fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const onError = vi.fn<(error: unknown) => void>();
      const chart = (swapped: boolean) => (
        <ErrorBoundary onError={onError}>
          <GGPlot
            data={swapped ? [{ newX: 1, y: 2 }] : [{ oldX: 1, y: 2 }]}
            width={480}
            height={320}
          >
            {swapped ? (
              <GeomLine key="b" aes={{ x: "stillMissing", y: "y" }} />
            ) : (
              <GeomPoint key="a" aes={{ x: "oldX", y: "y" }} />
            )}
          </GGPlot>
        </ErrorBoundary>
      );
      const view = render(chart(false));
      view.rerender(chart(true));
      await flushMicrotasks();
      expect(view.getByTestId("fallback")).toBeTruthy();
      expect(onError).toHaveBeenCalled();
      expect(String(onError.mock.calls[0]?.[0])).toMatch(/Unknown field "stillMissing"/);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("delivers controlled zoom error when a hidden Activity FacetWrap stays hidden", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const interaction = createPlotInteraction();
      const onError = vi.fn<(error: unknown) => void>();
      const chart = (zoom: boolean) => (
        <ErrorBoundary onError={onError}>
          <GGPlot
            data={[
              { x: 1, y: 2, group: "A" },
              { x: 2, y: 3, group: "B" },
            ]}
            aes={{ x: "x", y: "y" }}
            width={480}
            height={320}
            zoom={zoom}
            interaction={interaction}
            interactionScope={{ keys: "plot" }}
          >
            <GeomPoint />
            <Activity mode="hidden">
              <FacetWrap field="group" />
            </Activity>
          </GGPlot>
        </ErrorBoundary>
      );
      const view = render(chart(false));
      await flushMicrotasks();
      view.rerender(chart(true));
      await flushMicrotasks();
      expect(view.getByTestId("fallback")).toBeTruthy();
      expect(onError).toHaveBeenCalled();
      expect(String(onError.mock.calls[0]?.[0])).toMatch(
        /Controlled x zoom requires interactionScope\.x/,
      );
    } finally {
      consoleError.mockRestore();
    }
  });

  it("delivers an invalid GuideLegend filter mode error to the nearest ErrorBoundary", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const onError = vi.fn<(error: unknown) => void>();
      const view = render(
        <ErrorBoundary onError={onError}>
          <GGPlot
            data={[{ x: 1, y: 2, group: "A" }]}
            aes={{ x: "x", y: "y", color: "group" }}
            width={480}
            height={320}
          >
            <GeomPoint />
            <GuideLegend channel="color" filter={{ mode: "invalid" }} />
          </GGPlot>
        </ErrorBoundary>,
      );
      expect(view.getByTestId("fallback")).toBeTruthy();
      expect(onError).toHaveBeenCalled();
      expect(String(onError.mock.calls[0]?.[0])).toMatch(
        /Legend filter mode must be include or exclude/,
      );
    } finally {
      consoleError.mockRestore();
    }
  });
});
