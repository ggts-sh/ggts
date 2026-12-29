/**
 * Edge-case coverage for compact tier-1 schema error collection
 * (`validate-compact-errors.ts` + `validate-schema-shape.ts`).
 */
import { describe, expect, it } from "bun:test";

import { ROOT_ID } from "../src/generated/plot-spec-validator.ts";
import { collectCompactErrors } from "../src/validate-compact-errors.ts";
import { collectSchemaShapeErrors } from "../src/validate-schema-shape.ts";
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

  it("reports non-enumerable own invalid keys on layers and keeps branchOk false", () => {
    const layer: Record<string, unknown> = { geom: "point" };
    Object.defineProperty(layer, "hiddenBad", { value: 1, enumerable: false });
    const shape = collectSchemaShapeErrors({ layers: [layer] });
    expect(shape.branchOkLayerIndices.has(0)).toBe(false);
    expect(
      shape.errors.some(
        (e) => e.code === "unexpected-property" && e.path === "/layers/0/hiddenBad",
      ),
    ).toBe(true);
  });

  it("preserves own __proto__ keys and never triggers prototype setters while cloning", () => {
    const proto = {
      width: "not-a-number",
      get layers(): unknown {
        return undefined;
      },
      set layers(_value: unknown) {
        throw new Error("prototype setter must not run");
      },
    };
    const spec = Object.create(proto) as Record<string, unknown>;
    Object.defineProperty(spec, "layers", {
      value: [{ geom: "point" }],
      enumerable: true,
      configurable: true,
    });
    Object.defineProperty(spec, "__proto__", {
      value: { extra: 1 },
      enumerable: true,
      configurable: true,
    });
    const errors = errorsOf(spec);
    expect(errors.some((e) => e.path === "/width" && e.code === "invalid-type")).toBe(true);
    expect(errors.some((e) => e.path === "/__proto__" && e.code === "unexpected-property")).toBe(
      true,
    );
  });

  it("reports invalid-enum-value for non-scalar discriminators on discriminated unions (guides)", () => {
    const errors = errorsOf({
      layers: [{ geom: "point" }],
      guides: { x: { type: {} } },
    });
    const err = errors.find((e) => e.path === "/guides/x/type");
    expect(err?.code).toBe("invalid-enum-value");
    expect(err?.allowed).toContain("axis");
  });

  it("strictly caps raw errors collected by collectCompactErrors at maxErrors", () => {
    const raw = collectCompactErrors(
      ROOT_ID,
      { layers: [{ geom: "nope" }], guides: { x: { type: "nope" } }, a: 1, b: 2 },
      2,
    );
    expect(raw.length).toBeLessThanOrEqual(2);
  });
});
