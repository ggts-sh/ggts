import { act, fireEvent, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { RenderModel } from "@ggts-sh/core";

import { createPlotInteraction, GeomPoint, GeomText, GGPlot, Inspect } from "../src/index.js";
import type { GGPlotProps } from "../src/index.js";

const N = 30;
const rows = Array.from({ length: N }, (_, i) => ({ id: `row ${i}`, x: i, y: (i * 7) % N }));

it("keeps the row keys for a new size", () => {
  let suffix = "";
  const identity = vi.fn((row: Record<string, unknown>) => String(row["id"]) + suffix);
  const oninspect = vi.fn<NonNullable<GGPlotProps["oninspect"]>>();
  const ondiagnostic = vi.fn<NonNullable<GGPlotProps["ondiagnostic"]>>();
  let model: RenderModel | undefined;
  const chart = (width: number) => (
    <GGPlot
      data={rows}
      aes={{ x: "x", y: "y" }}
      width={width}
      height={320}
      oninspect={oninspect}
      ondiagnostic={ondiagnostic}
      onrender={(next) => {
        model = next;
      }}
    >
      <GeomPoint />
      <Inspect mode="exact" identity={identity} />
    </GGPlot>
  );
  const view = render(chart(480));
  expect(identity).toHaveBeenCalledTimes(N);

  identity.mockClear();
  suffix = " changed";
  view.rerender(chart(300));
  view.rerender(chart(400));
  expect(model!.scene.width).toBe(400);
  const target = model!.candidates.candidate(4)!;
  const capture = view.container.querySelector(".gg-capture")!;
  const box = capture.getBoundingClientRect();
  act(() => {
    fireEvent.pointerMove(capture, {
      clientX: box.left + target.x,
      clientY: box.top + target.y,
      pointerType: "mouse",
    });
  });
  expect(oninspect.mock.calls.at(-1)?.[0]).toMatchObject({ focus: { key: "row 4" } });
  expect(identity).not.toHaveBeenCalled();
  expect(ondiagnostic).not.toHaveBeenCalled();
});

it("keeps the row index keys for a parent render with inline options", () => {
  const indexed = rows.map(({ x, y }) => ({ x, y }));
  let model: RenderModel | undefined;
  const chart = () => (
    <GGPlot
      data={indexed}
      aes={{ x: "x", y: "y" }}
      width={480}
      height={320}
      inspect={{ mode: "exact" }}
      select={{ type: "point" }}
      onrender={(next) => {
        model = next;
      }}
    >
      <GeomPoint />
    </GGPlot>
  );
  const view = render(chart());
  const row = vi.spyOn(model!, "row");
  view.rerender(chart());
  expect(row).not.toHaveBeenCalled();
});

it("reports the equal keys of labels that only a wide chart shows", () => {
  const ondiagnostic = vi.fn<NonNullable<GGPlotProps["ondiagnostic"]>>();
  // Labels that overlap are not drawn. The narrow chart hides rows 13 to 25.
  const equal = rows.map((row) => (row.x === 15 ? { ...row, id: "row 14" } : row));
  const chart = (width: number) => (
    <GGPlot
      data={equal}
      aes={{ x: "x", y: "y", label: "id" }}
      width={width}
      height={320}
      ondiagnostic={ondiagnostic}
    >
      <GeomText checkOverlap />
      <Inspect identity="id" />
    </GGPlot>
  );
  const reports = () =>
    ondiagnostic.mock.calls.filter(([{ code }]) => code === "INTERACTION_DUPLICATE_KEY").length;
  const view = render(chart(120));
  expect(reports()).toBe(0);
  view.rerender(chart(300));
  expect(reports()).toBe(1);
  view.rerender(chart(320));
  expect(reports()).toBe(1);
});

it("reports equal keys one time for all sizes and again for new data", () => {
  const ondiagnostic = vi.fn<NonNullable<GGPlotProps["ondiagnostic"]>>();
  const equal = () => [0, 1].map((x) => ({ id: "same", x, y: x }));
  const chart = (data: ReturnType<typeof equal>, width: number) => (
    <GGPlot
      data={data}
      aes={{ x: "x", y: "y" }}
      width={width}
      height={320}
      ondiagnostic={ondiagnostic}
    >
      <GeomPoint />
      <Inspect identity="id" />
    </GGPlot>
  );
  const reports = () =>
    ondiagnostic.mock.calls.filter(([{ code }]) => code === "INTERACTION_DUPLICATE_KEY").length;
  const first = equal();
  const view = render(chart(first, 480));
  expect(reports()).toBe(1);
  view.rerender(chart(first, 300));
  expect(reports()).toBe(1);
  view.rerender(chart([...first, { id: "other", x: 3, y: 3 }], 300));
  expect(reports()).toBe(2);
});

it("keeps the emphasized marks in focus for a new size", () => {
  const scope = { keys: "rows" };
  const interaction = createPlotInteraction();
  interaction.setEmphasis(["row 3"], { scope });
  const chart = (width: number) => (
    <GGPlot
      data={rows}
      aes={{ x: "x", y: "y" }}
      width={width}
      height={320}
      interaction={interaction}
      interactionScope={scope}
    >
      <GeomPoint />
      <Inspect identity="id" />
    </GGPlot>
  );
  const view = render(chart(480));
  const muted = () =>
    [...view.container.querySelectorAll<SVGElement>(".gg-points circle")].map((mark) =>
      mark.getAttribute("opacity"),
    );
  const before = muted();
  expect(new Set(before).size).toBe(2);
  view.rerender(chart(300));
  expect(muted()).toEqual(before);
});
