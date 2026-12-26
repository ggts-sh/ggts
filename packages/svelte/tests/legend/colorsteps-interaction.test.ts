import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import type {
  LegendFilterEvent,
  LegendFocusEvent,
  PlotDiagnostic,
  PortableSpec,
} from "../../src/lib/index.js";
import { render } from "../helpers/render.js";
import { until } from "../helpers/until.js";
import ColorbarColorstepsDiagnosticPlot from "../fixtures/ColorbarColorstepsDiagnosticPlot.svelte";
import ColorstepsInteractionPlot from "../fixtures/ColorstepsInteractionPlot.svelte";
import LinkedColorstepsFocusPlot from "../fixtures/LinkedColorstepsFocusPlot.svelte";
import "../../src/lib/host-init.js";

function parseArray<T>(value: string | undefined): T[] {
  const parsed: unknown = JSON.parse(value ?? "[]");
  if (!Array.isArray(parsed)) throw new TypeError("Expected a JSON array");
  return parsed as T[];
}

function interactionDataset(container: HTMLElement): DOMStringMap {
  return container.querySelector<HTMLElement>("[data-colorsteps-interaction]")!.dataset;
}

function linkedDataset(container: HTMLElement): DOMStringMap {
  return container.querySelector<HTMLElement>("[data-linked-colorsteps-state]")!.dataset;
}

function legendTarget(container: HTMLElement, scope: string, label: string): HTMLButtonElement {
  const target = [
    ...container.querySelectorAll<HTMLButtonElement>(`${scope} .gg-legend-target`),
  ].find((candidate) => candidate.getAttribute("aria-label")?.includes(label) === true);
  if (target === undefined) throw new Error(`Missing legend target for ${label}`);
  return target;
}

function filterClick(input: HTMLInputElement): void {
  input.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse" }));
  input.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
}

function clickEvent(): MouseEvent {
  return new MouseEvent("click", { bubbles: true, detail: 1 });
}

describe("GuideColorsteps focus and filter", () => {
  it("publishes binned targets and filters rows at inclusive bin boundaries", async () => {
    const { container } = render(ColorstepsInteractionPlot);
    await until(
      () =>
        container.querySelectorAll(".gg-legend-step").length === 2 &&
        container.querySelectorAll(".gg-legend-target").length === 2 &&
        container.querySelectorAll(".gg-legend-filters input").length === 2,
    );
    const dataset = interactionDataset(container);
    expect(dataset.legendType).toBe("steps");
    expect(dataset.candidates).toBe("4");
    expect(container.querySelectorAll(".gg-points circle")).toHaveLength(4);
    expect(legendTarget(container, "", "0–10")).not.toBeNull();
    expect(legendTarget(container, "", "10–20")).not.toBeNull();

    const show0 = container.querySelector<HTMLInputElement>("input[aria-label='Show 0–10']")!;
    filterClick(show0);
    await until(
      () =>
        interactionDataset(container).candidates === "2" &&
        container.querySelectorAll(".gg-points circle").length === 2,
    );
    expect(show0.checked).toBe(false);
    const events = parseArray<LegendFilterEvent>(interactionDataset(container).filterEvents);
    expect(events.at(-1)).toEqual({
      type: "legend-filter",
      phase: "change",
      source: "pointer",
      clause: {
        scale: "fill",
        field: "score",
        values: [],
        bins: [{ lower: 0, upper: 10, upperInclusive: false }],
        mode: "exclude",
      },
    });
    // 10 belongs to the upper bin (first bin is upper-exclusive) and 20 is
    // included by the last bin's upperInclusive boundary.
    expect(interactionDataset(container).candidates).toBe("2");

    const reset = container.querySelector<HTMLButtonElement>(
      "button[aria-label='Reset legend filters']",
    );
    expect(reset).not.toBeNull();
    reset!.click();
    await until(() => interactionDataset(container).candidates === "4");
  });

  it("previews, commits, and clears colorsteps entries from pointer, focus, click, and Escape", async () => {
    const { container } = render(ColorstepsInteractionPlot);
    await until(() => container.querySelectorAll(".gg-legend-target").length === 2);
    const low = legendTarget(container, "", "0–10");
    const high = legendTarget(container, "", "10–20");

    low.dispatchEvent(new PointerEvent("pointerenter", { bubbles: true, pointerType: "mouse" }));
    await until(() => low.classList.contains("gg-legend-target-active"));
    await until(() => container.querySelectorAll("[data-gg-focused='true']").length === 2);
    let events = parseArray<LegendFocusEvent>(interactionDataset(container).focusEvents);
    expect(events.at(-1)).toMatchObject({
      type: "legend-focus",
      phase: "change",
      state: "transient",
      source: "pointer",
      scale: "fill",
      value: 0,
      label: "0–10",
      keys: ["a", "b"],
    });

    low.dispatchEvent(new PointerEvent("pointerleave", { bubbles: true, pointerType: "mouse" }));
    await until(() => !low.classList.contains("gg-legend-target-active"));
    expect(container.querySelectorAll("[data-gg-focused]")).toHaveLength(0);

    low.focus();
    await until(() => low.classList.contains("gg-legend-target-active"));
    events = parseArray<LegendFocusEvent>(interactionDataset(container).focusEvents);
    expect(events.at(-1)).toMatchObject({
      type: "legend-focus",
      phase: "change",
      state: "transient",
      source: "keyboard",
      scale: "fill",
      value: 0,
      keys: ["a", "b"],
    });

    high.dispatchEvent(clickEvent());
    await until(() => high.getAttribute("aria-pressed") === "true");
    expect(container.querySelector(".gg-legend-clear")).not.toBeNull();
    events = parseArray<LegendFocusEvent>(interactionDataset(container).focusEvents);
    expect(events.at(-1)).toMatchObject({
      type: "legend-focus",
      phase: "change",
      state: "committed",
      source: "pointer",
      scale: "fill",
      value: 10,
      keys: ["c", "d"],
    });

    high.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await until(() => high.getAttribute("aria-pressed") === "false");
    expect(container.querySelector(".gg-legend-clear")).toBeNull();
    events = parseArray<LegendFocusEvent>(interactionDataset(container).focusEvents);
    expect(events.at(-1)).toEqual({
      type: "legend-focus",
      phase: "clear",
      source: "keyboard",
    });

    low.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await until(() => low.getAttribute("aria-pressed") === "true");
    events = parseArray<LegendFocusEvent>(interactionDataset(container).focusEvents);
    expect(events.at(-1)).toMatchObject({
      type: "legend-focus",
      phase: "change",
      state: "committed",
      source: "keyboard",
      value: 0,
      keys: ["a", "b"],
    });
  });

  it("commits and clears linked controller emphasis for binned colorsteps", async () => {
    const { container } = render(LinkedColorstepsFocusPlot);
    await until(
      () =>
        container.querySelectorAll("[data-plot-a] .gg-legend-target").length === 2 &&
        container.querySelectorAll("[data-plot-b] .gg-legend-target").length === 2,
    );
    const before = {
      rendersA: linkedDataset(container).rendersA,
      rendersB: linkedDataset(container).rendersB,
    };
    const lowA = legendTarget(container, "[data-plot-a]", "0–10");
    lowA.dispatchEvent(clickEvent());
    await until(() => linkedDataset(container).transitions === "1");
    expect(linkedDataset(container).emphasized).toBe("a,b");
    expect(linkedDataset(container).callbacksA).toBe("1");
    expect(linkedDataset(container).callbacksB).toBe("0");
    expect(linkedDataset(container).rendersA).toBe(before.rendersA);
    expect(linkedDataset(container).rendersB).toBe(before.rendersB);
    expect(container.querySelectorAll("[data-plot-a] [data-gg-focused='true']")).toHaveLength(2);
    expect(container.querySelectorAll("[data-plot-b] [data-gg-focused='true']")).toHaveLength(2);
    expect(legendTarget(container, "[data-plot-b]", "0–10").getAttribute("aria-pressed")).toBe(
      "true",
    );

    lowA.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await until(
      () =>
        linkedDataset(container).transitions === "2" && linkedDataset(container).emphasized === "",
    );
    expect(lowA.getAttribute("aria-pressed")).toBe("false");
  });

  it("highlights the active bin on mark hover without emphasis or focus events", async () => {
    const { container } = render(LinkedColorstepsFocusPlot);
    await until(
      () =>
        container.querySelectorAll("[data-plot-a] .gg-legend-target").length === 2 &&
        container.querySelector("[data-plot-a] .gg-capture") !== null,
    );
    const low = legendTarget(container, "[data-plot-a]", "0–10");
    const high = legendTarget(container, "[data-plot-a]", "10–20");
    const mark = container.querySelector<SVGGraphicsElement>("[data-plot-a] .gg-points circle")!;
    const bounds = mark.getBoundingClientRect();
    const capture = container.querySelector<HTMLElement>("[data-plot-a] .gg-capture")!;
    capture.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        clientX: bounds.left + bounds.width / 2,
        clientY: bounds.top + bounds.height / 2,
        pointerType: "mouse",
      }),
    );

    await until(() => low.classList.contains("gg-legend-target-active"));
    expect(low.getAttribute("aria-pressed")).toBe("false");
    expect(linkedDataset(container).transitions).toBe("0");
    expect(linkedDataset(container).emphasized).toBe("");
    expect(linkedDataset(container).callbacksA).toBe("0");
    expect(linkedDataset(container).callbacksB).toBe("0");
    expect(container.querySelector("[data-plot-a] .gg-legend-clear")).toBeNull();
    expect(container.querySelector("[data-plot-a] .gg-tooltip")).toBeNull();
    expect(container.querySelectorAll("[data-plot-a] .gg-crosshair")).toHaveLength(0);

    // A legend pointer preview overrides mark hover while it is active.
    high.dispatchEvent(new PointerEvent("pointerenter", { bubbles: true, pointerType: "mouse" }));
    await until(() => high.classList.contains("gg-legend-target-active"));
    expect(low.classList.contains("gg-legend-target-active")).toBe(false);
    high.dispatchEvent(new PointerEvent("pointerleave", { bubbles: true, pointerType: "mouse" }));
    await until(() => low.classList.contains("gg-legend-target-active"));

    capture.dispatchEvent(new PointerEvent("pointerleave", { bubbles: true }));
    await until(() => !low.classList.contains("gg-legend-target-active"));
  });

  it("keeps the continuous colorbar and ramp-only advisory for focus/filter-only colorsteps", async () => {
    const diagnostics: PlotDiagnostic[] = [];
    let spec: PortableSpec | null = null;
    const { container } = render(ColorbarColorstepsDiagnosticPlot, {
      ondiagnostic: (diagnostic: PlotDiagnostic) => diagnostics.push(diagnostic),
      onrender: (_model: unknown, next: PortableSpec) => {
        spec = next;
      },
    });
    await until(
      () =>
        spec !== null &&
        container.querySelector(".gg-legend-ramp") !== null &&
        diagnostics.some((diagnostic) => diagnostic.code === "INTERACTION_LEGEND_DISCRETE_ONLY"),
    );
    expect(spec!.guides?.color).toBeUndefined();
    expect(container.querySelector(".gg-legend-step")).toBeNull();
    expect(container.querySelector(".gg-legend-target")).toBeNull();
    const diagnostic = diagnostics.find(
      (candidate) => candidate.code === "INTERACTION_LEGEND_DISCRETE_ONLY",
    );
    expect(diagnostic).toMatchObject({
      code: "INTERACTION_LEGEND_DISCRETE_ONLY",
      actual: ["ramp"],
    });
    expect(diagnostic?.message).toMatch(/binned colorsteps/i);
    expect(diagnostic?.suggestions.join(" ")).toMatch(/GuideColorsteps/);
  });

  it("emits the continuous colorbar advisory for filter-only colorsteps", async () => {
    const diagnostics: PlotDiagnostic[] = [];
    const { container } = render(ColorbarColorstepsDiagnosticPlot, {
      focus: false,
      filter: true,
      ondiagnostic: (diagnostic: PlotDiagnostic) => diagnostics.push(diagnostic),
    });
    await until(
      () =>
        container.querySelector(".gg-legend-ramp") !== null &&
        diagnostics.some((diagnostic) => diagnostic.code === "INTERACTION_LEGEND_DISCRETE_ONLY"),
    );
    expect(
      diagnostics.find((diagnostic) => diagnostic.code === "INTERACTION_LEGEND_DISCRETE_ONLY"),
    ).toMatchObject({ actual: ["ramp"] });
    expect(container.querySelector(".gg-capture")).toBeNull();
  });

  it("does not let an unrelated discrete channel suppress the colorbar advisory", async () => {
    const diagnostics: PlotDiagnostic[] = [];
    render(ColorbarColorstepsDiagnosticPlot, {
      unrelatedFill: true,
      ondiagnostic: (diagnostic: PlotDiagnostic) => diagnostics.push(diagnostic),
    });
    await until(() =>
      diagnostics.some((diagnostic) => diagnostic.code === "INTERACTION_LEGEND_DISCRETE_ONLY"),
    );
    expect(
      diagnostics.find((diagnostic) => diagnostic.code === "INTERACTION_LEGEND_DISCRETE_ONLY"),
    ).toMatchObject({ actual: ["ramp"] });
  });

  it("never produces a focus preview for filter-only colorsteps", async () => {
    const { container } = render(ColorstepsInteractionPlot, {
      guideFocus: false,
      guideFilter: true,
      showInspect: false,
    });
    await until(() => container.querySelectorAll(".gg-legend-filters input").length === 2);
    expect(container.querySelectorAll(".gg-legend-target")).toHaveLength(0);
    expect(container.querySelector(".gg-capture")).toBeNull();
    filterClick(container.querySelector<HTMLInputElement>("input[aria-label='Show 0–10']")!);
    await until(() => interactionDataset(container).candidates === "2");
  });

  it("suppresses mark preview when preview is false, with or without explicit Inspect", async () => {
    const withoutInspect = render(ColorstepsInteractionPlot, {
      preview: false,
      showInspect: false,
    });
    await until(() => withoutInspect.container.querySelectorAll(".gg-legend-target").length === 2);
    expect(withoutInspect.container.querySelector(".gg-capture")).toBeNull();
    const targetWithoutInspect = legendTarget(withoutInspect.container, "", "0–10");
    targetWithoutInspect.dispatchEvent(
      new PointerEvent("pointerenter", { bubbles: true, pointerType: "mouse" }),
    );
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
    expect(targetWithoutInspect.classList.contains("gg-legend-target-active")).toBe(false);

    const withInspect = render(ColorstepsInteractionPlot, { preview: false });
    await until(
      () =>
        withInspect.container.querySelectorAll(".gg-legend-target").length === 2 &&
        withInspect.container.querySelector(".gg-capture") !== null,
    );
    const mark = withInspect.container.querySelector<SVGGraphicsElement>(".gg-points circle")!;
    const bounds = mark.getBoundingClientRect();
    withInspect.container.querySelector<HTMLElement>(".gg-capture")!.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        clientX: bounds.left + bounds.width / 2,
        clientY: bounds.top + bounds.height / 2,
        pointerType: "mouse",
      }),
    );
    await until(() => withInspect.container.querySelector(".gg-tooltip") !== null);
    expect(withInspect.container.querySelector(".gg-legend-target-active")).toBeNull();
  });

  it("preserves automatic bins for include-one and exclude-all selections", async () => {
    const initial = render(ColorstepsInteractionPlot, {
      breaks: null,
      filterMode: "include",
      filterMultiple: false,
    });
    await until(() => initial.container.querySelectorAll(".gg-legend-filters input").length === 5);
    const labelsBefore = [
      ...initial.container.querySelectorAll<HTMLButtonElement>(".gg-legend-target"),
    ].map((target) => target.getAttribute("aria-label"));
    expect(labelsBefore).toHaveLength(5);
    const includeOne = initial.container.querySelector<HTMLInputElement>(
      "input[aria-label='Show 8–12']",
    )!;
    includeOne.click();
    await until(() => interactionDataset(initial.container).candidates === "1");
    expect(
      [...initial.container.querySelectorAll<HTMLButtonElement>(".gg-legend-target")].map(
        (target) => target.getAttribute("aria-label"),
      ),
    ).toEqual(labelsBefore);
    expect(initial.container.querySelectorAll(".gg-legend-filters input")).toHaveLength(5);
    initial.container
      .querySelector<HTMLButtonElement>("button[aria-label='Reset legend filters']")!
      .click();
    await until(() => interactionDataset(initial.container).candidates === "4");

    const empty = render(ColorstepsInteractionPlot, { breaks: null });
    await until(() => empty.container.querySelectorAll(".gg-legend-filters input").length === 5);
    const emptyLabelsBefore = [
      ...empty.container.querySelectorAll<HTMLButtonElement>(".gg-legend-target"),
    ].map((target) => target.getAttribute("aria-label"));
    for (const input of empty.container.querySelectorAll<HTMLInputElement>(
      ".gg-legend-filters input",
    )) {
      input.click();
      flushSync();
    }
    await until(() => interactionDataset(empty.container).candidates === "0");
    expect(
      [...empty.container.querySelectorAll<HTMLButtonElement>(".gg-legend-target")].map((target) =>
        target.getAttribute("aria-label"),
      ),
    ).toEqual(emptyLabelsBefore);
    expect(empty.container.querySelectorAll(".gg-legend-filters input")).toHaveLength(5);
    empty.container
      .querySelector<HTMLButtonElement>("button[aria-label='Reset legend filters']")!
      .click();
    await until(() => interactionDataset(empty.container).candidates === "4");
  });

  it("accepts tool='inspect' with select='area' on a focused colorsteps legend without explicit inspect", async () => {
    const diagnostics: { code: string }[] = [];
    const { container } = render(ColorstepsInteractionPlot, {
      showInspect: false,
      guideFilter: false,
      select: "area",
      tool: "inspect",
      ondiagnostic: (diagnostic: { code: string }) => diagnostics.push(diagnostic),
    });
    await until(() => container.querySelector(".gg-capture") !== null);
    expect(
      diagnostics.filter((diagnostic) => diagnostic.code === "INTERACTION_TOOL_UNAVAILABLE"),
    ).toEqual([]);
    expect(container.querySelector(".gg-capture")?.classList.contains("gg-area-tool")).toBe(false);
  });
});
