import { startTransition, StrictMode, Suspense, use, useState } from "react";
import { flushSync } from "react-dom";
import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  createPlotInteraction,
  FacetWrap,
  GGPlot,
  GeomPoint,
  GuideLegend,
  type GGPlotProps,
} from "../src/index.js";

const rows = [
  { x: 1, y: 2 },
  { x: 2, y: 3 },
];
const threeRows = [...rows, { x: 3, y: 1 }];
const aes = { x: "x", y: "y" };
type Rendered = ReturnType<typeof vi.fn<NonNullable<GGPlotProps["onrender"]>>>;
const lastSizes = (rendered: Rendered) =>
  rendered.mock.calls.at(-1)?.[1].layers.map((layer): unknown => layer.params?.size);
const radii = (container: HTMLElement) =>
  Array.from(container.querySelectorAll(".gg-points circle"), (point) => point.getAttribute("r"));

describe("React resource lifecycle", () => {
  it("retains the active StrictMode model and releases replaced and unmounted models", async () => {
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const chart = (data: typeof rows) => (
      <StrictMode>
        <GGPlot data={data} aes={aes} width={480} height={320} onrender={rendered}>
          <GeomPoint />
        </GGPlot>
      </StrictMode>
    );
    const view = render(chart(rows));
    await act(async () => {
      await Promise.resolve();
    });
    const first = rendered.mock.calls.at(-1)![0];
    expect(first.row(0)).toEqual(rows[0]);
    expect(first.scene.batches.length).toBeGreaterThan(0);

    view.rerender(chart(rows.slice(0, 1)));
    await act(async () => {
      await Promise.resolve();
    });
    const second = rendered.mock.calls.at(-1)![0];
    expect(second).not.toBe(first);
    expect(first.row(0)).toBeNull();
    expect(first.scene.batches).toEqual([]);
    expect(second.row(0)).toEqual(rows[0]);
    expect(second.scene.batches.length).toBeGreaterThan(0);

    view.unmount();
    await act(async () => {
      await Promise.resolve();
    });
    expect(second.row(0)).toBeNull();
    expect(second.scene.batches).toEqual([]);
  });

  it("reads each registered descriptor once on an equivalent rerender", () => {
    let reads = 0;
    const countedAes = {
      get x() {
        reads++;
        return aes.x;
      },
      y: aes.y,
    };
    const layers = Array.from({ length: 12 }, (_, index) => index);
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const chart = () => (
      <GGPlot data={rows} aes={aes} width={480} height={320} onrender={rendered}>
        {layers.map((key) => (
          <GeomPoint aes={countedAes} key={key} />
        ))}
      </GGPlot>
    );
    const view = render(chart());
    rendered.mockClear();
    reads = 0;

    view.rerender(chart());

    expect(rendered).not.toHaveBeenCalled();
    expect(reads).toBe(layers.length);
  });

  it("publishes and paints the committed size after a suspended update is superseded", async () => {
    type DeferredState = { size: number; suspend: boolean };
    let updateUrgent: ((size: number) => void) | undefined;
    let updateDeferred: ((state: DeferredState) => void) | undefined;
    const attemptedSuspension = vi.fn();
    const pending = new Promise<void>(() => {
      // The transition stays suspended until the next update supersedes it.
    });
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();

    function Urgent() {
      const [size, setSize] = useState(4);
      updateUrgent = setSize;
      return <GeomPoint size={size} />;
    }
    function Blocker({ suspend }: { suspend: boolean }) {
      if (suspend) {
        attemptedSuspension();
        use(pending);
      }
      return null;
    }
    function Deferred() {
      const [state, setState] = useState({ size: 2, suspend: false });
      updateDeferred = setState;
      return (
        <>
          <GeomPoint size={state.size} />
          <Blocker suspend={state.suspend} />
        </>
      );
    }

    const view = render(
      <GGPlot data={rows} aes={aes} width={480} height={320} onrender={rendered}>
        <Urgent />
        <Suspense fallback={null}>
          <Deferred />
        </Suspense>
      </GGPlot>,
    );
    if (updateUrgent === undefined || updateDeferred === undefined) {
      throw new Error("Both point layers must mount");
    }
    const setUrgent = updateUrgent;
    const setDeferred = updateDeferred;
    await act(() => {
      startTransition(() => {
        setDeferred({ size: 3, suspend: true });
      });
      return Promise.resolve();
    });
    await waitFor(() => {
      expect(attemptedSuspension).toHaveBeenCalled();
    });

    await act(() => {
      flushSync(() => {
        setUrgent(8);
      });
      return Promise.resolve();
    });
    // The transition is still suspended: only committed props may be published.
    expect(lastSizes(rendered)).toEqual([8, 2]);
    expect(radii(view.container)).toEqual(["8", "8", "2", "2"]);

    await act(() => {
      flushSync(() => {
        setDeferred({ size: 2, suspend: false });
      });
      return Promise.resolve();
    });

    expect(lastSizes(rendered)).toEqual([8, 2]);
    expect(radii(view.container)).toEqual(["8", "8", "2", "2"]);
  });

  it("drops a layer whose first render never commits", async () => {
    let updateUrgent: ((size: number) => void) | undefined;
    let updateShown: ((shown: boolean) => void) | undefined;
    const attemptedSuspension = vi.fn();
    const pending = new Promise<void>(() => {
      // The transition stays suspended until an urgent update abandons it.
    });
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();

    function Urgent() {
      const [size, setSize] = useState(4);
      updateUrgent = setSize;
      return <GeomPoint size={size} />;
    }
    function Blocker() {
      attemptedSuspension();
      use(pending);
      return null;
    }
    function Deferred() {
      const [shown, setShown] = useState(false);
      updateShown = setShown;
      if (!shown) return null;
      return (
        <>
          <GeomPoint size={9} />
          <Blocker />
        </>
      );
    }

    const view = render(
      <GGPlot data={rows} aes={aes} width={480} height={320} onrender={rendered}>
        <Urgent />
        <Suspense fallback={null}>
          <Deferred />
        </Suspense>
      </GGPlot>,
    );
    if (updateUrgent === undefined || updateShown === undefined) {
      throw new Error("Both children must mount");
    }
    const setUrgent = updateUrgent;
    const setShown = updateShown;
    await act(() => {
      startTransition(() => {
        setShown(true);
      });
      return Promise.resolve();
    });
    await waitFor(() => {
      expect(attemptedSuspension).toHaveBeenCalled();
    });
    await act(() => {
      flushSync(() => {
        setShown(false);
      });
      return Promise.resolve();
    });
    await act(() => {
      flushSync(() => {
        setUrgent(8);
      });
      return Promise.resolve();
    });

    expect(lastSizes(rendered)).toEqual([8]);
    expect(radii(view.container)).toEqual(["8", "8"]);
  });

  it("keeps one StrictMode layer per declarative child across a child update", async () => {
    let updateThird: ((size: number) => void) | undefined;
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    function Third() {
      const [size, setSize] = useState(4);
      updateThird = setSize;
      return <GeomPoint size={size} />;
    }
    const view = render(
      <StrictMode>
        <GGPlot data={threeRows} aes={aes} width={480} height={320} onrender={rendered}>
          <GeomPoint size={7} />
          <GeomPoint size={2} />
          <Third />
        </GGPlot>
      </StrictMode>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(lastSizes(rendered)).toEqual([7, 2, 4]);
    expect(radii(view.container)).toHaveLength(9);

    await act(async () => {
      updateThird?.(5);
      await Promise.resolve();
    });
    expect(lastSizes(rendered)).toEqual([7, 2, 5]);
    expect(radii(view.container)).toHaveLength(9);
  });

  it("never reports stale child props when the plot and a child update together", async () => {
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const chart = (data: typeof rows, size: number) => (
      <GGPlot data={data} aes={aes} width={480} height={320} onrender={rendered}>
        <GeomPoint size={size} />
      </GGPlot>
    );
    const view = render(chart(rows, 4));
    await act(async () => {
      await Promise.resolve();
    });
    rendered.mockClear();

    view.rerender(chart(rows.slice(0, 1), 6));
    await act(async () => {
      await Promise.resolve();
    });

    const sizes = rendered.mock.calls.map(([, spec]) =>
      spec.layers.map((layer): unknown => layer.params?.size),
    );
    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.every((call) => call.length === 1 && call[0] === 6)).toBe(true);
    expect(radii(view.container)).toEqual(["6"]);
  });

  it("reads a child's new mapping in the same render as new plot data", async () => {
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const chart = (data: Record<string, number>[], x: string) => (
      <GGPlot data={data} width={480} height={320} onrender={rendered}>
        <GeomPoint aes={{ x, y: "y" }} />
      </GGPlot>
    );
    const view = render(chart([{ oldX: 1, y: 2 }], "oldX"));

    view.rerender(
      chart(
        [
          { newX: 3, y: 4 },
          { newX: 4, y: 5 },
        ],
        "newX",
      ),
    );
    await act(async () => {
      await Promise.resolve();
    });

    expect(rendered.mock.calls.at(-1)?.[1].layers[0]?.aes?.["x"]).toEqual({ field: "newX" });
    expect(radii(view.container)).toHaveLength(2);
  });

  it("keeps no palette slot from a model that a child swap made stale", async () => {
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const chart = (data: Record<string, string | number>[], color: string) => (
      <GGPlot data={data} width={480} height={320} onrender={rendered}>
        <GeomPoint key={color} aes={{ x: "x", y: "y", color }} />
      </GGPlot>
    );
    const view = render(chart([{ x: 1, y: 1, oldGroup: "A", newGroup: "A" }], "oldGroup"));

    view.rerender(chart([{ x: 2, y: 2, oldGroup: "ghost", newGroup: "B" }], "newGroup"));
    await act(async () => {
      await Promise.resolve();
    });

    expect(rendered.mock.calls.at(-1)?.[0].scales.state["color"]?.assignments).toEqual([
      ["A", 0],
      ["B", 1],
    ]);
  });

  it("reads a facet child that mounts in the same render as a zoom change", () => {
    const interaction = createPlotInteraction();
    const data = [
      { x: 1, y: 2, group: "A" },
      { x: 2, y: 3, group: "B" },
    ];
    const chart = (faceted: boolean) => (
      <GGPlot
        data={data}
        aes={aes}
        width={480}
        height={320}
        zoom={faceted}
        interaction={interaction}
        interactionScope={{ keys: "plot" }}
      >
        <GeomPoint />
        {faceted && <FacetWrap field="group" />}
      </GGPlot>
    );
    const view = render(chart(false));

    view.rerender(chart(true));

    expect(radii(view.container)).toHaveLength(2);
  });

  it("keeps a legend filter when a filter child replaces the plot flag in one render", () => {
    const onlegendfilter = vi.fn<NonNullable<GGPlotProps["onlegendfilter"]>>();
    const data = [
      { x: 1, y: 2, group: "A" },
      { x: 2, y: 3, group: "B" },
      { x: 3, y: 1, group: "B" },
    ];
    const chart = (child: boolean) => (
      <GGPlot
        data={data}
        aes={{ ...aes, color: "group" }}
        width={480}
        height={320}
        {...(!child && { legendFilter: true })}
        onlegendfilter={onlegendfilter}
      >
        <GeomPoint />
        {child && <GuideLegend channel="color" filter />}
      </GGPlot>
    );
    const view = render(chart(false));
    fireEvent.click(view.getByRole("checkbox", { name: "Show A" }));
    expect(radii(view.container)).toHaveLength(2);
    onlegendfilter.mockClear();

    view.rerender(chart(true));

    expect(onlegendfilter).not.toHaveBeenCalled();
    expect(radii(view.container)).toHaveLength(2);
  });

  it("disconnects container and canvas theme observers on unmount", async () => {
    const resizeObserve = vi.spyOn(ResizeObserver.prototype, "observe");
    const resizeDisconnect = vi.spyOn(ResizeObserver.prototype, "disconnect");
    const mutationObserve = vi.spyOn(MutationObserver.prototype, "observe");
    const mutationDisconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    try {
      const view = render(
        <div style={{ width: 480 }}>
          <GGPlot data={rows} aes={aes} height={320}>
            <GeomPoint render="canvas" />
          </GGPlot>
        </div>,
      );
      const root = view.container.querySelector<HTMLElement>(".gg-plot-root")!;
      await waitFor(() => {
        expect(root.dataset["ggReady"]).toBe("true");
      });
      const resizeObservers = resizeObserve.mock.contexts.filter(
        (_, index) => resizeObserve.mock.calls[index][0] === root,
      );
      const themeObservers = mutationObserve.mock.contexts.filter(
        (_, index) => mutationObserve.mock.calls[index][0] === document.documentElement,
      );
      expect(resizeObservers.length).toBeGreaterThan(0);
      expect(themeObservers.length).toBeGreaterThan(0);
      view.unmount();
      for (const observer of resizeObservers)
        expect(resizeDisconnect.mock.contexts).toContain(observer);
      for (const observer of themeObservers)
        expect(mutationDisconnect.mock.contexts).toContain(observer);
    } finally {
      vi.restoreAllMocks();
    }
  });
});
