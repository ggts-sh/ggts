/**
 * Per-entry FieldEvidenceEntry parse/decision cache isolation and circular-input
 * guards across jsonDepth, validate(), and temporal evidence formatting.
 */
import { fromAny } from "@total-typescript/shoehorn";
import { describe, expect, it } from "bun:test";

import { inferTemporalColumn, parseTemporalColumn } from "../src/temporal-column.ts";
import { resolveLayerFieldEvidence } from "../src/validate-data-evidence.ts";
import { DEFAULT_VALIDATE_LIMITS, jsonDepth } from "../src/validate-data.ts";
import { validate } from "../src/validate.ts";

function countedTemporalColumn(count: number) {
  const texts = Array.from(
    { length: count },
    (_, i) =>
      `2024-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}T10:00`,
  );
  const work = { reads: 0 };
  const column = new Proxy(texts, {
    get(target, key, receiver): unknown {
      if (typeof key === "string" && /^\d+$/.test(key)) work.reads++;
      return Reflect.get(target, key, receiver);
    },
  });
  return { column, work };
}

describe("FieldEvidenceEntry per-pass cache and cycle safety", () => {
  it("caches parsed columns and decisions directly on each FieldEvidenceEntry", () => {
    const first = countedTemporalColumn(20);
    const second = countedTemporalColumn(20);
    const resolved = resolveLayerFieldEvidence(
      {
        layers: [
          { geom: "point", data: { columns: { when: first.column } } },
          { geom: "point", data: { columns: { when: second.column } } },
        ],
      },
      {},
      DEFAULT_VALIDATE_LIMITS,
    );
    if (resolved.status !== "ok") throw new Error(resolved.status);
    const entryA = resolved.layers[0]!.get("when")!;
    const entryB = resolved.layers[1]!.get("when")!;
    const opts = { timezone: "America/New_York" };

    const firstParse = entryA.parse("iso", opts);
    const firstDecision = entryA.decision("iso", opts);
    const readsAfterFirst = first.work.reads;
    expect(entryA.parse("iso", opts)).toBe(firstParse);
    expect(entryA.decision("iso", opts)).toBe(firstDecision);
    expect(first.work.reads).toBe(readsAfterFirst);

    const secondReadsBefore = second.work.reads;
    const secondParse = entryB.parse("iso", opts);
    expect(secondParse).not.toBe(firstParse);
    expect(second.work.reads).toBeGreaterThan(secondReadsBefore);
    const secondReadsAfter = second.work.reads;
    expect(entryB.parse("iso", opts)).toBe(secondParse);
    expect(second.work.reads).toBe(secondReadsAfter);
  });

  it("guards circular objects in jsonDepth and validate without stack overflow", () => {
    const cyclic: Record<string, unknown> = { layers: [{ geom: "point" }] };
    cyclic["self"] = cyclic;

    expect(jsonDepth(cyclic, 100_000)).toBeGreaterThan(100_000);
    const result = validate(cyclic, { limits: { maxDepth: 100_000 } });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]?.code).toBe("validation-limit");

    const sharedRow = { x: 1, y: 2 };
    expect(
      validate(
        {
          data: { values: [sharedRow, sharedRow] },
          layers: [{ geom: "point", aes: { x: { field: "x" }, y: { field: "y" } } }],
        },
        {},
      ).ok,
    ).toBe(true);
  });

  it("formats circular and unserializable values safely in temporal evidence", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic["self"] = cyclic;
    const withBigInt = { n: 1n };

    const inferred = inferTemporalColumn([cyclic, withBigInt]);
    expect(inferred.status).toBe("nominal");
    expect(inferred.evidence).toEqual(["unsupported value", "unsupported value"]);

    const parsed = parseTemporalColumn([cyclic, withBigInt], "iso");
    expect(parsed.decision.status).toBe("invalid");
    expect(parsed.decision.evidence).toEqual(["unsupported value", "unsupported value"]);
    expect(parsed.decision.failures?.map((failure) => failure.value)).toEqual([
      "unsupported value",
      "unsupported value",
    ]);
  });

  it("distinguishes undefined timezone from empty string in FieldEvidenceEntry cache keys", () => {
    const resolved = resolveLayerFieldEvidence(
      { data: { columns: { when: ["2024-01-01T10:00"] } }, layers: [{ geom: "point" }] },
      {},
      DEFAULT_VALIDATE_LIMITS,
    );
    if (resolved.status !== "ok") throw new Error(resolved.status);
    const entry = resolved.plot!.get("when")!;
    const valid = entry.parse("ymd_hm", {});
    const emptyZone = entry.parse("ymd_hm", { timezone: "" });
    expect(valid).not.toBe(emptyZone);
    expect(valid?.decision.status).toBe("temporal");
    expect(emptyZone?.decision.status).toBe("invalid");
  });

  it("returns structured errors for cyclic options.profile and direct resolveLayerFieldEvidence calls", () => {
    const cyclicType: Record<string, unknown> = {};
    cyclicType["self"] = cyclicType;
    const profileResult = validate(
      { layers: [{ geom: "point", aes: { x: { field: "x" }, y: { field: "x" } } }] },
      { profile: fromAny({ fields: [{ name: "x", type: cyclicType }] }) },
    );
    expect(profileResult.ok).toBe(false);
    if (profileResult.ok) return;
    expect(profileResult.errors[0]?.code).toBe("invalid-data-profile");

    const cyclicCell: Record<string, unknown> = {};
    cyclicCell["self"] = cyclicCell;
    const direct = resolveLayerFieldEvidence(
      fromAny({ data: { columns: { x: [cyclicCell] } }, layers: [{ geom: "point" }] }),
      {},
      DEFAULT_VALIDATE_LIMITS,
    );
    expect(direct.status).toBe("errors");
    if (direct.status !== "errors") return;
    expect(direct.errors[0]?.code).toBe("validation-limit");
  });

  it("does not emit bogus 0-value manual color mismatch when all cells are non-encodable", () => {
    const result = validate(
      {
        data: { columns: { c: [{ a: 1 }, { a: 2 }], x: [1, 2], y: [3, 4] } },
        aes: { x: { field: "x" }, y: { field: "y" }, color: { field: "c" } },
        scales: { color: { type: "manual", range: ["red"] } },
        layers: [{ geom: "point" }],
      },
      {},
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((error) => error.code === "color-manual-domain-range")).toBe(false);
  });
});
