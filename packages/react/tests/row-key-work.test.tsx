import { act, fireEvent, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { RenderModel } from "@ggts-sh/core";

import { createPlotInteraction, GeomPoint, GeomText, GGPlot, Inspect } from "../src/index.js";
import type { GGPlotProps } from "../src/index.js";

const N = 30;
const rows = Array.from({ length: N }, (_, i) => ({ id: `row ${i}`, x: i, y: (i * 7) % N }));

/** Overlapping labels are not drawn: the narrow chart shows 17 rows and the wide chart all 30. */
const labels = <GeomText aes={{ label: "id" }} checkOverlap />;
const NARROW = 120;
const WIDE = 300;

it("keeps the row keys for a new size and reads the keys of new rows at the first use", () => {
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
      {labels}
      <Inspect mode="xy" identity={identity} />
    </GGPlot>
  );
  const view = render(chart(NARROW));
  const shown = new Set(identity.mock.calls.map(([row]) => row["id"]));
  expect(shown.size).toBe(17);
  expect(identity).toHaveBeenCalledTimes(17);

  identity.mockClear();
  suffix = " changed";
  view.rerender(chart(WIDE));
  expect(model!.candidates.size).toBe(N);
  expect(identity).not.toHaveBeenCalled();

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
  expect(identity.mock.calls.map(([row]) => row["id"])).toEqual(
    rows.map((row) => row.id).filter((id) => !shown.has(id)),
  );
  expect(ondiagnostic).not.toHaveBeenCalled();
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

it("keeps the selected marks in focus for a new size", () => {
  const scope = { keys: "rows" };
  const interaction = createPlotInteraction();
  interaction.setSelection(["row 3"], { scope });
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
    [...view.container.querySelectorAll<SVGElement>(".gg-points circle")].map(
      (mark) => mark.style.opacity,
    );
  const before = muted();
  expect(new Set(before).size).toBe(2);
  view.rerender(chart(300));
  expect(muted()).toEqual(before);
});

it("throws the error of a row key that only a new size reads", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const scope = { keys: "rows" };
  const interaction = createPlotInteraction();
  let broken = false;
  const identity = (row: Record<string, unknown>) => {
    if (broken) throw new Error("no key");
    return String(row["id"]);
  };
  const chart = (width: number) => (
    <GGPlot
      data={rows}
      aes={{ x: "x", y: "y" }}
      width={width}
      height={320}
      interaction={interaction}
      interactionScope={scope}
    >
      {labels}
      <Inspect identity={identity} />
    </GGPlot>
  );
  const view = render(chart(NARROW));
  broken = true;
  view.rerender(chart(WIDE));
  expect(() => {
    act(() => {
      interaction.setSelection(["row 3"], { scope });
    });
  }).toThrow("no key");
  log.mockRestore();
});
