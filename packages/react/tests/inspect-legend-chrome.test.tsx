import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";

import {
  createPlotInteraction,
  GGPlot,
  GeomArea,
  GeomPoint,
  GeomText,
  GuideLegend,
  Inspect,
  ThemeDark,
  type GGPlotProps,
} from "../src/index.js";

afterEach(cleanup);

const rows = [
  { x: 1, y: 10, id: "a", group: "A" },
  { x: 2, y: 20, id: "b", group: "B" },
];

function hoverFirstMark(container: HTMLElement): void {
  const circle = container.querySelector(".gg-points circle");
  if (circle === null) throw new Error("missing point");
  const box = circle.getBoundingClientRect();
  fireEvent.pointerMove(container.querySelector(".gg-capture")!, {
    clientX: box.left + box.width / 2,
    clientY: box.top + box.height / 2,
  });
}

/** Guides are gapped into segments, so count orientations, not `<line>` nodes. */
function expectGuides(container: HTMLElement): void {
  const lines = [...container.querySelectorAll<SVGLineElement>(".gg-crosshair")];
  expect(lines.some((line) => line.getAttribute("x1") === line.getAttribute("x2"))).toBe(true);
  expect(lines.some((line) => line.getAttribute("y1") === line.getAttribute("y2"))).toBe(true);
}

function expectContains(outer: DOMRect, inner: DOMRect, tolerance = 1.5): void {
  expect(inner.left).toBeGreaterThanOrEqual(outer.left - tolerance);
  expect(inner.top).toBeGreaterThanOrEqual(outer.top - tolerance);
  expect(inner.right).toBeLessThanOrEqual(outer.right + tolerance);
  expect(inner.bottom).toBeLessThanOrEqual(outer.bottom + tolerance);
}

function overlaps(left: DOMRect, right: DOMRect, tolerance = 1.5): boolean {
  return (
    left.left < right.right - tolerance &&
    left.right > right.left + tolerance &&
    left.top < right.bottom - tolerance &&
    left.bottom > right.top + tolerance
  );
}

describe("React inspect tooltip chrome", () => {
  it("matches Svelte default tooltip: compact theme card, no pin hint, no Close", async () => {
    const view = render(
      <div style={{ width: 480 }}>
        <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320}>
          <GeomPoint />
          <Inspect mode="xy" pin maxDistance={48} />
        </GGPlot>
      </div>,
    );
    await waitFor(() => {
      expect(view.container.querySelector(".gg-capture")).not.toBeNull();
    });
    hoverFirstMark(view.container);
    const tip = await waitFor(() => {
      const node = view.container.querySelector(".gg-tooltip");
      if (node === null) throw new Error("missing tooltip");
      return node;
    });
    const style = getComputedStyle(tip);
    expect(style.padding).toBe("8px 10px");
    expect(Number(style.fontSize.slice(0, -2))).toBeGreaterThan(10);
    expect(Number(style.fontSize.slice(0, -2))).toBeLessThan(14);
    expect(style.borderRadius).toBe("3px");
    expect(tip.querySelector(".gg-tooltip-hint")).toBeNull();
    expect(tip.textContent).not.toContain("Click to pin");
    expect(getComputedStyle(tip.querySelector("dl")!).fontWeight).toBe("600");
    expect(view.queryByRole("button", { name: "Close" })).toBeNull();
    const capture = view.container.querySelector(".gg-capture")!;
    const circle = view.container.querySelector(".gg-points circle")!;
    const box = circle.getBoundingClientRect();
    fireEvent.pointerDown(capture, {
      clientX: box.left + box.width / 2,
      clientY: box.top + box.height / 2,
    });
    fireEvent.pointerUp(capture, {
      clientX: box.left + box.width / 2,
      clientY: box.top + box.height / 2,
    });
    expect(view.container.querySelector(".gg-tooltip-pinned")).not.toBeNull();
    expect(view.queryByRole("button", { name: "Close" })).toBeNull();
  });
  it("shows plain +N overflow without advertising pinning", async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      x: 1,
      y: i + 1,
      id: `r${i}`,
      series: `s${i}`,
    }));
    const view = render(
      <GGPlot data={many} aes={{ x: "x", y: "y", color: "series" }} width={480} height={320}>
        <GeomPoint />
        <Inspect mode="x" maxDistance={48} />
      </GGPlot>,
    );
    await waitFor(() => {
      expect(view.container.querySelector(".gg-capture")).not.toBeNull();
    });
    hoverFirstMark(view.container);
    const more = await waitFor(() => {
      const node = view.container.querySelector(".gg-tooltip-more");
      if (node === null) throw new Error("missing overflow line");
      return node;
    });
    expect(more.textContent).toMatch(/^\+\d+ more$/);
  });
});

describe("React inspection crosshair", () => {
  it("keeps exact hover chrome without measuring decorative glyph obstacles", () => {
    const rendered = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const view = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320} onrender={rendered}>
        <GeomPoint />
        <GeomText aes={{ label: "group" }} inspect={false} />
        <Inspect mode="exact" />
      </GGPlot>,
    );
    const glyphs = rendered.mock.calls
      .at(-1)?.[0]
      .scene.batches.find((batch) => batch.kind === "glyphs");
    if (glyphs === undefined) throw new Error("Missing decorative glyphs");
    const descriptor = Object.getOwnPropertyDescriptor(glyphs, "positions");
    if (descriptor === undefined) throw new Error("Missing glyph positions");
    const positions = glyphs.positions;
    const readPositions = vi.fn(() => positions);
    Object.defineProperty(glyphs, "positions", { get: readPositions });

    try {
      hoverFirstMark(view.container);
      expect(view.container.querySelector(".gg-hover-ring")).not.toBeNull();
      expect(view.container.querySelector(".gg-crosshair")).toBeNull();
      expect(readPositions).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(glyphs, "positions", descriptor);
    }
  });

  it("matches the Svelte solid guide and displays the axis value", () => {
    const view = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320}>
        <GeomPoint />
        <Inspect mode="x" maxDistance={48} />
      </GGPlot>,
    );
    hoverFirstMark(view.container);
    const guide = view.container.querySelector(".gg-crosshair")!;
    const style = getComputedStyle(guide);
    expect(style.strokeDasharray).toBe("none");
    expect(style.strokeOpacity).toBe("0.55");
    const label = view.container.querySelector(".gg-crosshair-axis-label-x")!;
    expect(label.textContent).toBe("1.0");
    expect(label.getAttribute("x")).toBe(guide.getAttribute("x1"));
  });

  it("displays both axis values for xy inspection (#2086)", () => {
    const view = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320}>
        <GeomPoint />
        <Inspect mode="xy" maxDistance={48} />
      </GGPlot>,
    );
    hoverFirstMark(view.container);
    expectGuides(view.container);
    expect(view.container.querySelector(".gg-crosshair-axis-label-x")?.textContent).toBe("1.0");
    expect(view.container.querySelector(".gg-crosshair-axis-label-y")?.textContent).toBe("10");
  });

  it("paints both guides and readouts over x scrubbing with crosshair xy (#2086)", () => {
    const view = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320}>
        <GeomPoint />
        <Inspect mode="x" crosshair="xy" maxDistance={48} />
      </GGPlot>,
    );
    hoverFirstMark(view.container);
    expectGuides(view.container);
    expect(view.container.querySelector(".gg-crosshair-axis-label-x")?.textContent).toBe("1.0");
    expect(view.container.querySelector(".gg-crosshair-axis-label-y")?.textContent).toBe("10");
  });

  it("keeps crosshair-only inspection free of any tooltip card (#2086)", () => {
    const view = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320}>
        <GeomPoint />
        <Inspect mode="xy" tooltip={false} contentMode="interactive" maxDistance={48} />
      </GGPlot>,
    );
    const capture = view.container.querySelector(".gg-capture")!;
    const box = view.container.querySelector(".gg-points circle")!.getBoundingClientRect();
    const clientX = box.left + box.width / 2;
    const clientY = box.top + box.height / 2;
    hoverFirstMark(view.container);
    expect(view.container.querySelector(".gg-crosshair-axis-label-y")?.textContent).toBe("10");
    fireEvent.pointerDown(capture, { clientX, clientY });
    fireEvent.pointerUp(capture, { clientX, clientY });
    expect(view.container.querySelector(".gg-tooltip")).toBeNull();
    expect(capture.getAttribute("aria-controls")).toBeNull();
  });

  it("unpins from a different mark and immediately resumes free inspection", () => {
    const oninspect = vi.fn<NonNullable<GGPlotProps["oninspect"]>>();
    const view = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320} oninspect={oninspect}>
        <GeomPoint />
        <Inspect mode="xy" pin maxDistance={48} />
      </GGPlot>,
    );
    const capture = view.container.querySelector(".gg-capture")!;
    const clickMark = (index: number, pointerType = "mouse") => {
      const box = view.container
        .querySelectorAll(".gg-points circle")
        .item(index)
        .getBoundingClientRect();
      const clientX = box.left + box.width / 2;
      const clientY = box.top + box.height / 2;
      fireEvent.pointerDown(capture, { clientX, clientY, pointerType });
      fireEvent.pointerUp(capture, { clientX, clientY, pointerType });
    };
    hoverFirstMark(view.container);
    clickMark(0);
    expect(view.container.querySelector(".gg-tooltip-pinned")).not.toBeNull();
    clickMark(1);
    expect(view.container.querySelector(".gg-tooltip-pinned")).toBeNull();
    hoverFirstMark(view.container);
    expect(view.container.querySelector(".gg-tooltip-pinned")).toBeNull();
    const event = oninspect.mock.calls.at(-1)?.[0];
    if (event === undefined || event.phase === "clear") throw new Error("missing inspection");
    expect(event.state).toBe("transient");
    expect(event.focus.key).toBe("a");
    clickMark(0);
    expect(view.container.querySelector(".gg-tooltip-pinned")).not.toBeNull();
    clickMark(1, "touch");
    expect(view.container.querySelector(".gg-tooltip-pinned")).not.toBeNull();
  });
});

describe("React chrome policies", () => {
  it("keeps closed-area hover mute-only without a point ring", () => {
    const view = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320}>
        <GeomArea />
        <Inspect mode="x" maxDistance={48} />
      </GGPlot>,
    );
    const capture = view.container.querySelector(".gg-capture")!;
    fireEvent.keyDown(capture, { key: "Home" });
    expect(view.container.querySelector(".gg-tooltip")).not.toBeNull();
    expect(view.container.querySelector(".gg-hover-ring")).toBeNull();
  });

  it("exposes scene theme tokens to HTML and SVG chrome", () => {
    const onrender = vi.fn<NonNullable<GGPlotProps["onrender"]>>();
    const view = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320} onrender={onrender}>
        <GeomPoint />
        <ThemeDark />
        <Inspect />
      </GGPlot>,
    );
    const model = onrender.mock.calls.at(-1)?.[0];
    if (model === undefined) throw new Error("missing render model");
    const root = view.container.querySelector<HTMLElement>(".gg-plot-root")!;
    expect(root.style.getPropertyValue("--gg-theme-crosshair")).toBe(model.scene.theme.crosshair);
    expect(root.style.getPropertyValue("--gg-theme-tooltipPaper")).toBe(
      model.scene.theme.tooltipPaper,
    );
    expect(root.style.getPropertyValue("--gg-theme-interactionInk")).toBe(
      model.scene.theme.interactionInk,
    );
  });

  it("never mounts a built-in tool rail and composes hover inspect with click point selection", () => {
    const oninspect = vi.fn<NonNullable<GGPlotProps["oninspect"]>>();
    const onselect = vi.fn<NonNullable<GGPlotProps["onselect"]>>();
    const view = render(
      <GGPlot
        data={rows}
        aes={{ x: "x", y: "y" }}
        width={480}
        height={320}
        select="point"
        oninspect={oninspect}
        onselect={onselect}
      >
        <GeomPoint />
        <Inspect mode="exact" />
      </GGPlot>,
    );
    expect(view.container.querySelector(".gg-plot-controls")).toBeNull();
    expect(view.queryByRole("group", { name: "Chart interaction tools" })).toBeNull();

    hoverFirstMark(view.container);
    const tooltip = view.container.querySelector(".gg-tooltip");
    expect(tooltip).not.toBeNull();
    expect(tooltip?.textContent).not.toContain("Click to pin");
    expect(oninspect).toHaveBeenCalled();

    const capture = view.container.querySelector(".gg-capture")!;
    const box = view.container.querySelector(".gg-points circle")!.getBoundingClientRect();
    const clientX = box.left + box.width / 2;
    const clientY = box.top + box.height / 2;
    fireEvent.pointerDown(capture, { clientX, clientY });
    fireEvent.pointerUp(capture, { clientX, clientY });
    expect(onselect.mock.calls.at(-1)?.[0]).toMatchObject({ phase: "end", keys: ["a"] });
    expect(view.container.querySelector(".gg-plot-controls")).toBeNull();

    fireEvent.keyDown(capture, { key: "Delete" });
    expect(onselect.mock.calls.at(-1)?.[0]).toMatchObject({ phase: "clear", keys: [] });

    const countAfterClear = onselect.mock.calls.length;
    fireEvent.keyDown(capture, { key: "Delete" });
    expect(onselect).toHaveBeenCalledTimes(countAfterClear);
  });

  it("does not swallow Delete or emit clear when tool is inspect or zoom-area", () => {
    const onselect = vi.fn<NonNullable<GGPlotProps["onselect"]>>();
    const view = render(
      <GGPlot
        data={rows}
        aes={{ x: "x", y: "y" }}
        width={480}
        height={320}
        select="interval"
        zoom
        tool="zoom-area"
        onselect={onselect}
      >
        <GeomPoint />
        <Inspect />
      </GGPlot>,
    );
    const capture = view.container.querySelector(".gg-capture")!;
    const keyEvent = new KeyboardEvent("keydown", {
      key: "Delete",
      bubbles: true,
      cancelable: true,
    });
    capture.dispatchEvent(keyEvent);
    expect(keyEvent.defaultPrevented).toBe(false);
    expect(onselect).not.toHaveBeenCalled();
  });

  it("never mounts a built-in tool rail when combining inspect, interval selection, and zoom", () => {
    const view = render(
      <GGPlot data={rows} aes={{ x: "x", y: "y" }} width={480} height={320} select="interval" zoom>
        <GeomPoint />
        <Inspect />
      </GGPlot>,
    );
    expect(view.container.querySelector(".gg-plot-controls")).toBeNull();
    expect(view.queryByRole("group", { name: "Chart interaction tools" })).toBeNull();
    expect(view.container.querySelector(".gg-bounds-editor")).toBeNull();
  });

  it("does not mount an inspect-only rail for a sibling's selection", () => {
    const interaction = createPlotInteraction();
    const scope = { keys: "rows" };
    interaction.setSelection(["a"], { scope });
    const view = render(
      <GGPlot
        data={rows}
        aes={{ x: "x", y: "y" }}
        width={480}
        height={320}
        interaction={interaction}
        interactionScope={scope}
      >
        <GeomPoint />
        <Inspect />
      </GGPlot>,
    );
    expect(view.container.querySelector(".gg-plot-controls")).toBeNull();
  });
});

describe("React legend focus chrome", () => {
  it("focuses a series from the legend box, not a Focus-button row", async () => {
    const view = render(
      <div style={{ width: 480 }}>
        <GGPlot data={rows} aes={{ x: "x", y: "y", color: "group" }} width={480} height={320}>
          <GeomPoint />
          <GuideLegend channel="color" focus />
        </GGPlot>
      </div>,
    );
    await waitFor(() => {
      expect(view.container.querySelector(".gg-plot-root")).not.toBeNull();
    });
    expect(view.queryByRole("button", { name: "Focus A" })).toBeNull();
    expect(view.container.querySelector(".gg-legend-filters")).toBeNull();
    const target = await view.findByRole("button", { name: /A \(.*legend\)/ });
    expect(target.classList.contains("gg-legend-target")).toBe(true);
    fireEvent.click(target);
    expect(target.getAttribute("aria-pressed")).toBe("true");
    const circles = view.container.querySelectorAll<SVGCircleElement>(".gg-points circle");
    expect([...circles].some((mark) => mark.getAttribute("opacity") === "0.36")).toBe(true);
    expect([...circles].some((mark) => mark.dataset["ggFocused"] === "true")).toBe(true);
    expect([...circles].some((mark) => mark.dataset["ggFocused"] === "false")).toBe(true);
  });

  const tinyRows = [
    { x: 1, y: 10, id: "a", group: "i" },
    { x: 2, y: 20, id: "b", group: "j" },
  ];

  it.each([
    ["left", "vertical"],
    ["right", "vertical"],
    ["left", "horizontal"],
    ["right", "horizontal"],
  ] as const)(
    "aligns a %s side-titled %s legend hit target with its row",
    async (titlePosition, direction) => {
      // Tiny keys and zero gap shrink the right-title content below the 24px
      // hit-target minimum; left titles keep the default sizing as a control.
      const tiny = titlePosition === "right";
      const view = render(
        <div style={{ width: 480 }}>
          <GGPlot
            data={tiny ? tinyRows : rows}
            aes={{ x: "x", y: "y", color: "group" }}
            width={480}
            height={320}
          >
            <GeomPoint />
            <GuideLegend
              channel="color"
              focus
              title="Group"
              titlePosition={titlePosition}
              position="right"
              direction={direction}
              {...(tiny ? { keySize: 4, theme: { labelSize: 8, keyGap: 0 } } : {})}
            />
          </GGPlot>
        </div>,
      );
      const targets = await view.findAllByRole("button", { name: /\(color legend\)$/ });
      const title = view.container.querySelector<SVGTextElement>(".gg-legend-title");
      const labels = view.container.querySelectorAll<SVGTextElement>(".gg-legend-label");
      const keys = view.container.querySelectorAll<SVGElement>(".gg-legend-key, .gg-legend-swatch");
      if (title === null || labels.length !== targets.length || keys.length !== targets.length) {
        throw new Error("missing legend chrome");
      }
      const titleRect = title.getBoundingClientRect();
      targets.forEach((target, index) => {
        const targetRect = target.getBoundingClientRect();
        expectContains(targetRect, labels.item(index).getBoundingClientRect());
        expectContains(targetRect, keys.item(index).getBoundingClientRect());
        // Keep the 24px minimum hit area without letting it cover the title.
        expect(targetRect.width).toBeGreaterThanOrEqual(24);
        expect(
          overlaps(targetRect, titleRect),
          JSON.stringify({
            target: { left: targetRect.left, right: targetRect.right },
            title: { left: titleRect.left, right: titleRect.right },
          }),
        ).toBe(false);
        if (titlePosition === "left") {
          expect(targetRect.left).toBeGreaterThanOrEqual(titleRect.right - 1.5);
        } else {
          expect(targetRect.right).toBeLessThanOrEqual(titleRect.left + 1.5);
        }
      });
      for (const target of targets) {
        fireEvent.click(target);
        expect(target.getAttribute("aria-pressed")).toBe("true");
      }
    },
  );
});
