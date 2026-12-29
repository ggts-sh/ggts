/**
 * Edge-case coverage for compact tier-1 schema error collection
 * (`validate-compact-errors.ts` + `validate-schema-shape.ts`).
 */
import { describe, expect, it } from "bun:test";

import { validate } from "../src/validate.ts";

function errorsOf(input: unknown, options?: Parameters<typeof validate>[1]) {
  const result = validate(input, options);
  if (result.ok) throw new Error("expected validation failure");
  return result.errors;
}

describe("compact tier-1 error collection edge cases", () => {
  it("reports missing required discriminator on discriminated unions (coord, guide)", () => {
    const coordErrors = errorsOf({
      layers: [{ geom: "point" }],
      coord: {},
    });
    expect(coordErrors.some((e) => e.code === "missing-property" && e.path === "/coord/type")).toBe(
      true,
    );

    const guideErrors = errorsOf({
      layers: [{ geom: "point" }],
      guides: { x: {} },
    });
    expect(
      guideErrors.some((e) => e.code === "missing-property" && e.path === "/guides/x/type"),
    ).toBe(true);
  });

  it("reports unknown discriminator with allowed enum list and did-you-mean", () => {
    const errors = errorsOf({
      layers: [{ geom: "point" }],
      coord: { type: "radil" },
    });
    const err = errors.find((e) => e.path === "/coord/type");
    expect(err?.code).toBe("invalid-enum-value");
    expect(err?.allowed).toContain("radial");
    expect(err?.message).toContain('Did you mean "radial"?');
  });

  it("reports string minLength and maxLength violations including Unicode graphemes", () => {
    const emptyFormat = errorsOf({
      layers: [{ geom: "point" }],
      scales: { x: { type: "time", temporalKind: "date", parse: { format: "" } } },
    });
    expect(emptyFormat.some((e) => e.path === "/scales/x/parse/format")).toBe(true);

    // 129 ASCII chars exceeds TemporalParserSpec.format maxLength (128).
    const longFormat = errorsOf({
      layers: [{ geom: "point" }],
      scales: { x: { type: "time", temporalKind: "date", parse: { format: "Y".repeat(129) } } },
    });
    expect(longFormat.some((e) => e.path === "/scales/x/parse/format")).toBe(true);

    // 128 grapheme clusters (248 UTF-16 code units with combining accents) stays within maxLength 128.
    const unicodeOk = validate({
      layers: [{ geom: "point" }],
      scales: {
        x: {
          type: "time",
          temporalKind: "date",
          parse: { format: "%Y-%m-%d" + "e\u0301".repeat(120) },
        },
      },
    });
    expect(unicodeOk.ok).toBe(true);
  });

  it("enforces maxDiagnostics truncation cleanly when many fields fail", () => {
    const rows = Array.from({ length: 40 }, () => ({ a: {}, b: {}, c: {} }));
    const errors = errorsOf(
      { data: { values: rows }, layers: [{ geom: "point" }] },
      { limits: { maxDiagnostics: 10 } },
    );
    expect(errors).toHaveLength(11);
    expect(errors.at(-1)?.code).toBe("validation-limit");
  });

  it("rejects non-plain prototype inherited invalid properties", () => {
    const proto = { width: "not-a-number" };
    const spec = Object.assign(Object.create(proto) as Record<string, unknown>, {
      layers: [{ geom: "point" }],
    });
    const errors = errorsOf(spec);
    expect(errors.some((e) => e.path === "/width" && e.code === "invalid-type")).toBe(true);
  });
});
