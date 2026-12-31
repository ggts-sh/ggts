import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";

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

  it("filters by the number of colors and by the colorblind-safe declaration", () => {
    const { set, toggle, names } = chooser(PALETTES, "palettes");
    set("Colors", "12");
    expect(names().toSorted()).toEqual(["ptol", "stata", "tableau20", "tableau_hue_circle"]);
    set("Colors", "0");
    toggle("Colorblind-safe");
    expect(names().toSorted()).toEqual([...COLORBLIND_SAFE_SCHEMES].toSorted());
    set("Colors", "10");
    expect(names()).toEqual(["tableau_colorblind"]);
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
});
