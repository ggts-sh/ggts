/**
 * Keyword path mapping for compact tier-1 errors: additionalProperties,
 * required, numeric range, and default type normalization.
 * Union classification: validate-map-path-unions.ts. Orchestrator: validate-map-errors.ts.
 */
import type { SpecError } from "./errors.js";
import { didYouMean } from "./errors.js";
import type { CompactValidationError } from "./validate-compact-errors.js";
import {
  compactAdditionalPropertiesIsClosed,
  compactNumberBounds,
  compactObjectPropertyNames,
} from "./validate-compact-nodes.js";
import { pointerGet } from "./validate-schema-walk.js";
import { additionalPropertyNames } from "./validate-map-forms.js";
import type { MapErrorsContext } from "./validate-map-errors.js";

function formatDiagnosticValue(value: unknown): string | undefined {
  return JSON.stringify(value, (_key, nested: unknown) =>
    typeof nested === "bigint" ? nested.toString() : nested,
  );
}

/** Map remaining keywords after union classification (or when no anyOf/const). */
export function mapKeywordPathGroup(
  instancePath: string,
  group: readonly CompactValidationError[],
  ctx: MapErrorsContext,
  path: string,
  key: string,
  valueAtPath: unknown,
  activeFormKeys: ReadonlySet<string> | null,
): SpecError[] {
  // additionalProperties: closed objects → unexpected keys; schema-valued
  // additionalProperties (records / free-form rows) → value type failures.
  const addl = group.find((e) => e.keyword === "additionalProperties");
  if (addl !== undefined) {
    const listed = additionalPropertyNames(group, activeFormKeys ?? new Set());
    if (!compactAdditionalPropertiesIsClosed(addl.nodeId)) {
      return listed.map((prop) => {
        const propPath = `${path}/${prop}`;
        const propValue = pointerGet(ctx.value, `${instancePath}/${prop}`);
        return {
          code: "invalid-type" as const,
          path: propPath,
          message: `Invalid value for "${prop}" (got ${formatDiagnosticValue(propValue)}).`,
        };
      });
    }
    const properties =
      activeFormKeys === null ? compactObjectPropertyNames(addl.nodeId) : [...activeFormKeys];
    return listed.map((prop) => {
      const propPath = `${path}/${prop}`;
      const suggestion = didYouMean(prop, properties);
      return {
        code: "unexpected-property" as const,
        path: propPath,
        message:
          `Unknown property "${prop}".` +
          (suggestion === undefined ? "" : ` Did you mean "${suggestion}"?`),
        allowed: properties,
        ...(suggestion !== undefined && {
          fix: { description: `Rename "${prop}" to "${suggestion}".` },
        }),
      };
    });
  }

  // required: may list several missing keys.
  const req = group.find((e) => e.keyword === "required");
  if (req !== undefined) {
    const missing = Array.isArray(req.params["requiredProperties"])
      ? (req.params["requiredProperties"] as string[])
      : [];
    return missing.map((prop) => ({
      code: "missing-property" as const,
      path: `${path}/${prop}`,
      message: `Missing required property "${prop}".`,
    }));
  }

  // numeric range — use schema bounds when available for full min+max message.
  const rangeErr = group.find((e) =>
    ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum"].includes(e.keyword),
  );
  if (rangeErr !== undefined) {
    let bounds = compactNumberBounds(rangeErr.nodeId);
    if (bounds.length === 0) {
      const limit = rangeErr.params["limit"];
      const comparison = rangeErr.params["comparison"];
      if (typeof limit === "number" && typeof comparison === "string") {
        bounds = [`${comparison} ${limit}`];
      }
    }
    return [
      {
        code: "value-out-of-range",
        path,
        message: `Value ${JSON.stringify(valueAtPath)} for "${key}" is out of range (must be ${bounds.join(" and ")}).`,
        fix: { description: `Set "${key}" to a number ${bounds.join(" and ")}.` },
      },
    ];
  }

  // Normalize "must be X" wording toward the catalog's "Expected X" form.
  const first = group[0]!;
  let message = first.message;
  if (first.keyword === "type") {
    const t = first.params["type"];
    const expected = Array.isArray(t) ? t.join("|") : t;
    if (typeof expected === "string") {
      message = `Expected ${expected}`;
    }
  }
  return [
    {
      code: "invalid-type",
      path,
      message: `${message}${path === "" ? "" : ` at "${key}"`} (got ${formatDiagnosticValue(valueAtPath)}).`,
    },
  ];
}
