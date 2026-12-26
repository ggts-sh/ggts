import { describe, expect, it } from "bun:test";
import { fromAny } from "@total-typescript/shoehorn";

import * as interactionEntry from "../src/interaction-entry.js";
import { normalizeInteractionConfig } from "../src/normalize-interaction-config.js";

describe("normalizeInteractionConfig defaults without a tool rail", () => {
  it("activates point selection when combined with inspect so hover inspects and click selects", () => {
    const resolved = normalizeInteractionConfig({ inspect: true, select: "point" });
    expect(resolved.availableTools).toEqual(["inspect", "point"]);
    expect(resolved.initialTool).toBe("point");
  });

  it("activates select-area immediately for interval-only and inspect+interval plots", () => {
    const intervalOnly = normalizeInteractionConfig({ select: "interval" });
    expect(intervalOnly.availableTools).toEqual(["select-area"]);
    expect(intervalOnly.initialTool).toBe("select-area");

    const withInspect = normalizeInteractionConfig({ inspect: true, select: "interval" });
    expect(withInspect.availableTools).toEqual(["inspect", "select-area"]);
    expect(withInspect.initialTool).toBe("select-area");
  });

  it("activates zoom-area immediately for zoom-only and inspect+zoom plots", () => {
    const zoomOnly = normalizeInteractionConfig({ zoom: true });
    expect(zoomOnly.availableTools).toEqual(["zoom-area"]);
    expect(zoomOnly.initialTool).toBe("zoom-area");

    const withInspect = normalizeInteractionConfig({ inspect: true, zoom: true });
    expect(withInspect.availableTools).toEqual(["inspect", "zoom-area"]);
    expect(withInspect.initialTool).toBe("zoom-area");
  });

  it("defaults combined interval and zoom plots to select-area while respecting explicit tool", () => {
    const combined = normalizeInteractionConfig({ inspect: true, select: "interval", zoom: true });
    expect(combined.availableTools).toEqual(["inspect", "select-area", "zoom-area"]);
    expect(combined.initialTool).toBe("select-area");

    const explicitZoom = normalizeInteractionConfig({
      inspect: true,
      select: "interval",
      zoom: true,
      tool: "zoom-area",
    });
    expect(explicitZoom.initialTool).toBe("zoom-area");

    const explicitInspect = normalizeInteractionConfig({
      inspect: true,
      select: "point",
      tool: "inspect",
    });
    expect(explicitInspect.initialTool).toBe("inspect");
  });

  it("marks omitted auto inspect distance with unboundedAutoX instead of -Infinity", () => {
    const autoDefault = normalizeInteractionConfig({ inspect: true }).inspect;
    expect(autoDefault).toMatchObject({ mode: "auto", maxDistance: 24, unboundedAutoX: true });

    const autoExplicit = normalizeInteractionConfig({ inspect: { maxDistance: 24 } }).inspect;
    expect(autoExplicit).toMatchObject({ mode: "auto", maxDistance: 24 });
    expect(autoExplicit?.unboundedAutoX).toBeUndefined();

    const axisDefault = normalizeInteractionConfig({ inspect: { mode: "x" } }).inspect;
    expect(axisDefault).toMatchObject({ mode: "x", maxDistance: 24 });
    expect(axisDefault?.unboundedAutoX).toBeUndefined();
  });

  it("treats runtime null capability inputs as disabled instead of throwing", () => {
    const resolved = normalizeInteractionConfig(
      fromAny({
        inspect: null,
        select: null,
        zoom: null,
        legendFocus: null,
        tool: null,
      }),
      { hasKey: false },
    );
    expect(resolved.interactive).toBe(false);
    expect(resolved.inspect).toBeNull();
    expect(resolved.select).toBeNull();
    expect(resolved.zoom).toBeNull();
    expect(resolved.legendFocus).toBeNull();
    expect(resolved.availableTools).toEqual([]);
    expect(resolved.diagnostics).toEqual([]);
  });
});

describe("interaction-entry tool-rail purge", () => {
  it("does not export removed tool-rail or inline bounds-editor helpers", () => {
    expect("shouldShowToolRail" in interactionEntry).toBe(false);
    expect("boundsEditorInputForScale" in interactionEntry).toBe(false);
    expect("formatBoundsDraft" in interactionEntry).toBe(false);
    expect("validateBoundsDraft" in interactionEntry).toBe(false);
  });
});
