import { describe, expect, it } from "bun:test";

import { aes } from "../src/aes.ts";
import { gg } from "../src/builder.ts";
import { validate } from "../src/validate.ts";

const halo = { halo: true, haloWidth: 4, haloColor: "#f8fafc" };

describe("text halo params", () => {
  it("accepts halo settings on text, label, and sf_text portable layers", () => {
    for (const geom of ["text", "label", "sf_text"]) {
      const result = validate({ layers: [{ geom, params: halo }] });
      expect(result.ok, geom).toBe(true);
    }
  });

  it("forwards halo settings through all three builder geoms", () => {
    const data = { x: [1], y: [2], label: ["A"] };
    const mapping = aes({ x: "x", y: "y", label: "label" });
    expect(gg(data, mapping).geomText(halo).spec().layers[0]?.params).toMatchObject(halo);
    expect(gg(data, mapping).geomLabel(halo).spec().layers[0]?.params).toMatchObject(halo);
    expect(gg(data, mapping).geomSfText(halo).spec().layers[0]?.params).toMatchObject(halo);
  });

  it("rejects invalid halo switches, widths, and colors", () => {
    for (const params of [
      { halo: "true" },
      { haloWidth: 0 },
      { haloWidth: -1 },
      { haloColor: "" },
    ]) {
      expect(validate({ layers: [{ geom: "text", params }] }).ok).toBe(false);
    }
  });
});
