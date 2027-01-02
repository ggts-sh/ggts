import { flushSync } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";

import PaletteChooser from "$lib/components/PaletteChooser.svelte";

import {
  COLORBLIND_SAFE_SCHEMES,
  isColorblindSafe,
  type PaletteRow,
} from "../src/lib/catalog/palette-chooser";
import { SEQUENTIAL_RAMP_ROWS } from "../src/lib/catalog/sequential-ramps";
import { CATEGORICAL_PALETTES } from "../src/lib/catalog/themes";

import { render } from "./helpers/render.js";

const PALETTES: PaletteRow[] = CATEGORICAL_PALETTES.map(({ name, label, colors }) => ({
  name,
  label,
  colors,
  colorblindSafe: isColorblindSafe(name),
}));

function chooser(rows: readonly PaletteRow[], noun: "palettes" | "ramps") {
  const { container } = render(PaletteChooser, { rows, noun, staticChart: "<svg></svg>" });
  const control = <T extends HTMLElement>(label: string): T => {
    const found = [...container.querySelectorAll("label")].find(
      (node) => node.textContent.trim() === label,
    )!;
    return (found.control ?? found) as T;
  };
  return {
    container,
    set: (label: string, value: string) => {
      const field = control<HTMLInputElement | HTMLSelectElement>(label);
      field.value = value;
      field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? "change" : "input"));
      flushSync();
    },
    toggle: (label: string) => {
      control(label).click();
      flushSync();
    },
    names: () =>
      [...container.querySelectorAll<HTMLInputElement>("input[type=radio]")].map(
        ({ value }) => value,
      ),
    count: () =>
      container.querySelector("[role=status]")!.textContent.trim().replaceAll(/\s+/g, " "),
  };
}

const EXPECTED_CVD_SAFE = [
  "colorblind",
  "tableau_colorblind",
  "pander",
  "ptol",
  "actonS",
  "bamakoS",
  "batlowS",
  "batlowWS",
  "batlowKS",
  "bilbaoS",
  "budaS",
  "davosS",
  "devonS",
  "glasgowS",
  "grayCS",
  "hawaiiS",
  "imolaS",
  "lajollaS",
  "lapazS",
  "lipariS",
  "naviaS",
  "nuukS",
  "osloS",
  "tokyoS",
  "turkuS",
] as const;

describe("PaletteChooser", () => {
  it("finds palettes by the label or the name", () => {
    const { set, names, count } = chooser(PALETTES, "palettes");
    expect(count()).toBe(`${String(PALETTES.length)} palettes`);
    set("Search", " paul TOL ");
    expect(names()).toEqual(["ptol"]);
    expect(count()).toBe(`1 of ${String(PALETTES.length)} palettes`);
    set("Search", "wsj_red");
    expect(names()).toEqual(["wsj_red_green"]);
    set("Search", "no such palette");
    expect(count()).toBe(`0 of ${String(PALETTES.length)} palettes`);
  });

  it("filters by the number of colors and by the 25 author-declared colorblind-safe palettes", () => {
    const { set, toggle, names } = chooser(PALETTES, "palettes");
    set("Colors", "12");
    expect(new Set(names())).toEqual(new Set(["ptol", "stata", "tableau20", "tableau_hue_circle"]));
    set("Colors", "0");
    toggle("Colorblind-safe");
    expect(COLORBLIND_SAFE_SCHEMES).toHaveLength(25);
    expect(new Set(names())).toEqual(new Set(EXPECTED_CVD_SAFE));
    set("Colors", "10");
    expect(names()).toHaveLength(23);
    expect(names()).toContain("tableau_colorblind");
    expect(names()).toContain("ptol");
    expect(names()).toContain("actonS");
    set("Colors", "12");
    expect(names()).toEqual(["ptol"]);
  });

  it("sorts by the source, the name, and the number of colors", () => {
    const { set, names } = chooser(PALETTES, "palettes");
    expect(names()).toEqual(PALETTES.map(({ name }) => name));
    set("Sort by", "name");
    expect(names().slice(0, 2)).toEqual(["actonS", "bamakoS"]);
    set("Sort by", "colors");
    expect(names()[0]).toBe("wsj_red_green");
    expect(names().at(-1)).toBe("tableau20");
  });

  it("filters ramps by type", () => {
    const { set, names, container } = chooser(SEQUENTIAL_RAMP_ROWS, "ramps");
    set("Type", "Multi-sequential");
    expect(names()).toEqual(["bukavu", "fes", "oleron"]);
    set("Type", "Diverging");
    set("Search", "rd");
    expect(names()).toEqual(["RdYlBu", "RdBu"]);
    expect(container.textContent).not.toContain("Colorblind-safe");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps the pinned radio separate from hover preview and ignores unchanged client coordinates", async () => {
    await page.viewport(1280, 900);
    vi.useFakeTimers();
    const { container } = chooser(PALETTES, "palettes");
    const radio = (name: string) =>
      container.querySelector<HTMLInputElement>(`input[type=radio][value="${name}"]`)!;
    const rowLabel = (name: string) => radio(name).closest("label")!;
    const previewHeading = () => container.querySelector("aside h2")?.textContent.trim();

    radio("economist").click();
    flushSync();
    expect(radio("economist").checked).toBe(true);
    expect(previewHeading()).toBe("Economist");

    // Hovering Colorblind previews it without mutating the checked radio.
    rowLabel("colorblind").dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        pointerType: "mouse",
        clientX: 120,
        clientY: 200,
      }),
    );
    vi.advanceTimersByTime(220);
    flushSync();
    expect(previewHeading()).toBe("Colorblind");
    expect(radio("economist").checked).toBe(true);
    expect(radio("colorblind").checked).toBe(false);

    // Same clientX/clientY (e.g. scroll under stationary pointer) does not switch preview,
    // even when movementX/movementY are non-zero.
    rowLabel("pander").dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        pointerType: "mouse",
        clientX: 120,
        clientY: 200,
        movementX: 4,
        movementY: 4,
      }),
    );
    vi.advanceTimersByTime(220);
    flushSync();
    expect(previewHeading()).toBe("Colorblind");

    // Leaving the list (e.g. moving toward the preview pane) restores the pinned palette.
    container
      .querySelector("ul")!
      .dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    flushSync();
    expect(previewHeading()).toBe("Economist");
    expect(radio("economist").checked).toBe(true);
  });

  it("shows an empty state with a reset control and keeps the preview valid", () => {
    const { set, toggle, names, count, container } = chooser(PALETTES, "palettes");
    container.querySelector<HTMLInputElement>('input[type=radio][value="economist"]')!.click();
    flushSync();

    set("Search", "no such palette");
    set("Colors", "12");
    toggle("Colorblind-safe");
    expect(names()).toEqual([]);
    expect(count()).toBe(`0 of ${String(PALETTES.length)} palettes`);
    expect(container.textContent).toContain("No palettes match this filter.");
    expect(container.querySelector("aside h2")?.textContent.trim()).toBe("Economist");

    const reset = [...container.querySelectorAll("button")].find(
      (button) => button.textContent.trim() === "Reset filters",
    )!;
    expect(reset).toBeDefined();
    reset.click();
    flushSync();
    expect(names()).toHaveLength(PALETTES.length);
    expect(container.textContent).not.toContain("No palettes match this filter.");
    expect(document.activeElement).toBe(container.querySelector('input[type="search"]'));
    expect(
      container.querySelector<HTMLInputElement>('input[type=radio][value="economist"]')!.checked,
    ).toBe(true);
  });

  it("keeps the static chart visible with aria-busy while switching row or controls before the live chart loads", async () => {
    await page.viewport(1280, 720);
    const { container, toggle } = chooser(PALETTES, "palettes");
    const chartBox = () => container.querySelector<HTMLElement>(".chart")!;
    expect(chartBox().querySelector("svg")).not.toBeNull();
    expect(chartBox().getAttribute("aria-busy")).toBe("false");

    container.querySelector<HTMLInputElement>('input[type=radio][value="economist"]')!.click();
    flushSync();
    expect(chartBox().querySelector("svg")).not.toBeNull();
    expect(chartBox().getAttribute("aria-busy")).toBe("true");

    toggle("Reverse");
    expect(chartBox().querySelector("svg")).not.toBeNull();
    expect(chartBox().getAttribute("aria-busy")).toBe("true");

    toggle("Dark paper");
    expect(chartBox().querySelector("svg")).not.toBeNull();
    expect(chartBox().getAttribute("aria-busy")).toBe("true");
  });
});
