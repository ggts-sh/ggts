import { describe, expect, it } from "bun:test";

import { aes } from "../src/aes.ts";
import { gg } from "../src/builder.ts";
import { validate } from "../src/validate.ts";

const label = {
  label: "Target threshold",
  labelAlign: "start",
  labelOffset: 6,
  halo: "#f8fafc",
} as const;

const rows = [
  { x: 1, y: 2 },
  { x: 2, y: 4 },
];
const mapping = aes({ x: "x", y: "y" });

describe("rule annotation labels", () => {
  it("accepts label params on rule, hline, and vline portable layers", () => {
    for (const [geom, intercept] of [
      ["rule", { yintercept: 2 }],
      ["hline", { yintercept: 2 }],
      ["vline", { xintercept: 1 }],
    ] as const) {
      const result = validate({ layers: [{ geom, params: { ...intercept, ...label } }] });
      expect(result.ok, geom).toBe(true);
    }
  });

  it("forwards label params through all three builder geoms", () => {
    const specs = [
      gg(rows, mapping)
        .geomRule({ yintercept: 2, ...label })
        .spec(),
      gg(rows, mapping)
        .geomHline({ yintercept: 2, ...label })
        .spec(),
      gg(rows, mapping)
        .geomVline({ xintercept: 1, ...label })
        .spec(),
    ];
    for (const spec of specs) expect(spec.layers[0]?.params).toMatchObject(label);
  });

  it("rejects invalid label alignment, offset, and halo", () => {
    for (const params of [
      { labelAlign: "middle" },
      { labelOffset: "4" },
      { labelOffset: -1 },
      { halo: "" },
      { halo: 1 },
    ]) {
      expect(
        validate({ layers: [{ geom: "rule", params: { yintercept: 2, ...params } }] }).ok,
      ).toBe(false);
    }
  });
});
