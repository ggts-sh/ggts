/** SpecModule re-root contract of the schema facade. */
import { describe, expect, it } from "bun:test";

import * as schema from "../src/schema.ts";

describe("schema facade", () => {
  it("re-roots SpecModule.Import with shared $defs identity", () => {
    const plot = schema.SpecModule.Import("PlotSpec");
    const layer = schema.SpecModule.Import("LayerSpec");
    const scales = schema.SpecModule.Import("Scales");

    expect(plot.$ref).toBe("PlotSpec");
    expect(layer.$ref).toBe("LayerSpec");
    expect(scales.$ref).toBe("Scales");
    expect(plot.$defs).toBe(layer.$defs);
    expect(plot.$defs).toBe(scales.$defs);
    expect(plot.$defs).toBe(schema.PlotSpecSchema.$defs);
    expect(Object.keys(plot.$defs)).toContain("PlotSpec");
    expect(Object.keys(plot.$defs)).toContain("LayerSpec");
    expect(Object.keys(plot.$defs)).toContain("PositionScaleSpec");
  });

  it("roots the published schema at PlotSpec", () => {
    expect(schema.PlotSpecSchema.$ref).toBe("PlotSpec");
  });
});
