/**
 * Compact schema error collector over the compiled `$defs` table
 * (`generated/plot-spec-validator.ts`).
 *
 * Replaces runtime TypeBox `Errors()` + `PlotSpecSchema` imports on the
 * `validate()` path while feeding the keyword/node metadata consumed by
 * `validate-map-errors.ts`. Node-table metadata queries live in
 * `validate-compact-nodes.ts`.
 */
import { Guard } from "typebox/guard";

import { CheckNode, NODES, REGEXES } from "./generated/plot-spec-validator.js";
import {
  ADDL_CLOSED,
  NODE_ALL_OF,
  NODE_ANY_OF,
  NODE_ARRAY,
  NODE_BOOLEAN,
  NODE_CONST,
  NODE_DISCRIMINATED,
  NODE_INTEGER,
  NODE_NOT,
  NODE_NULL,
  NODE_NUMBER,
  NODE_OBJECT,
  NODE_STRING,
  NODE_STRING_ENUM,
  resolveNodeId,
  type CompactNode,
} from "./validate-compact-nodes.js";

export interface CompactValidationError {
  readonly keyword: string;
  readonly instancePath: string;
  readonly nodeId: number;
  readonly params: Record<string, unknown>;
  readonly message: string;
}

interface Collector {
  readonly out: CompactValidationError[];
  readonly limit: number;
}

const reqListCache = new Map<string, readonly string[]>();

function getReqList(packed: string): readonly string[] {
  let list = reqListCache.get(packed);
  if (list === undefined) {
    list = packed === "" ? [] : packed.split("|");
    reqListCache.set(packed, list);
  }
  return list;
}

function pushError(ctx: Collector, error: CompactValidationError): void {
  if (ctx.out.length < ctx.limit) ctx.out.push(error);
}

function pushTypeError(ctx: Collector, path: string, nodeId: number, expected: string): void {
  pushError(ctx, {
    keyword: "type",
    instancePath: path,
    nodeId,
    params: { type: expected },
    message: `Expected ${expected}`,
  });
}

function collectString(
  id: number,
  node: CompactNode,
  v: unknown,
  path: string,
  ctx: Collector,
): void {
  if (typeof v !== "string") {
    pushTypeError(ctx, path, id, "string");
    return;
  }
  if (node.length === 1) return;
  const minLen = node[1] as number;
  const maxLen = node[2] as number;
  const patIdx = node[3] as number;
  if (minLen >= 0 && !Guard.IsMinLength(v, minLen)) {
    pushError(ctx, {
      keyword: "minLength",
      instancePath: path,
      nodeId: id,
      params: { limit: minLen },
      message: `must not have fewer than ${minLen} characters`,
    });
  }
  if (maxLen >= 0 && !Guard.IsMaxLength(v, maxLen)) {
    pushError(ctx, {
      keyword: "maxLength",
      instancePath: path,
      nodeId: id,
      params: { limit: maxLen },
      message: `must not have more than ${maxLen} characters`,
    });
  }
  if (patIdx >= 0 && !REGEXES[patIdx]!.test(v)) {
    const source = REGEXES[patIdx]!.source;
    pushError(ctx, {
      keyword: "pattern",
      instancePath: path,
      nodeId: id,
      params: { pattern: source },
      message: `must match pattern "${source}"`,
    });
  }
}

function collectNumber(
  id: number,
  node: CompactNode,
  v: unknown,
  path: string,
  ctx: Collector,
): void {
  const isInt = node[0] === NODE_INTEGER;
  if (typeof v !== "number" || (isInt ? !Number.isInteger(v) : !Number.isFinite(v))) {
    pushTypeError(ctx, path, id, isInt ? "integer" : "number");
    return;
  }
  if (node.length === 1) return;
  const checks: readonly [number, string, string, (val: number, bound: number) => boolean][] = [
    [1, "minimum", ">=", (val, bound) => val < bound],
    [2, "maximum", "<=", (val, bound) => val > bound],
    [3, "exclusiveMinimum", ">", (val, bound) => val <= bound],
    [4, "exclusiveMaximum", "<", (val, bound) => val >= bound],
  ];
  for (const [idx, keyword, comparison, fails] of checks) {
    const bound = node[idx] as number | null;
    if (bound !== null && fails(v, bound)) {
      pushError(ctx, {
        keyword,
        instancePath: path,
        nodeId: id,
        params: { limit: bound, comparison },
        message: `must be ${comparison} ${bound}`,
      });
    }
  }
}

function collectArray(
  id: number,
  node: CompactNode,
  v: unknown,
  path: string,
  ctx: Collector,
): void {
  if (!Array.isArray(v)) {
    pushTypeError(ctx, path, id, "array");
    return;
  }
  if (node.length > 2) {
    const minItems = node[2] as number;
    const maxItems = node[3] as number;
    if (minItems >= 0 && v.length < minItems) {
      pushError(ctx, {
        keyword: "minItems",
        instancePath: path,
        nodeId: id,
        params: { limit: minItems },
        message: `must not have fewer than ${minItems} items`,
      });
    }
    if (maxItems >= 0 && v.length > maxItems) {
      pushError(ctx, {
        keyword: "maxItems",
        instancePath: path,
        nodeId: id,
        params: { limit: maxItems },
        message: `must not have more than ${maxItems} items`,
      });
    }
  }
  const itemId = node[1] as number;
  if (itemId < 0) return;
  for (let i = 0; i < v.length && ctx.out.length < ctx.limit; i++) {
    if (i in v && !CheckNode(itemId, v[i])) {
      collectNode(itemId, v[i], `${path}/${i}`, ctx);
    }
  }
}

function collectDiscriminated(
  id: number,
  node: CompactNode,
  v: unknown,
  path: string,
  ctx: Collector,
): void {
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    pushTypeError(ctx, path, id, "object");
    return;
  }
  const rec = v as Record<string, unknown>;
  const discKey = node[1] as string;
  const discMap = node[2] as Record<string, readonly number[]>;
  const rawKey = rec[discKey];
  if (typeof rawKey === "string" && Object.hasOwn(discMap, rawKey)) {
    const branches = discMap[rawKey]!;
    if (branches.length === 1) {
      collectNode(branches[0]!, v, path, ctx);
    } else {
      pushError(ctx, {
        keyword: "anyOf",
        instancePath: path,
        nodeId: id,
        params: {},
        message: "must match a schema in anyOf",
      });
      collectBranches(branches, v, path, ctx);
    }
    return;
  }
  if (!(discKey in rec)) {
    pushError(ctx, {
      keyword: "required",
      instancePath: path,
      nodeId: id,
      params: { requiredProperties: [discKey] },
      message: `must have required property '${discKey}'`,
    });
    return;
  }
  // Emit a single anyOf at the discriminator path; compactUnionMembers reads
  // the allowed keys directly from the discriminated node.
  pushError(ctx, {
    keyword: "anyOf",
    instancePath: `${path}/${discKey}`,
    nodeId: id,
    params: {},
    message: "must match a schema in anyOf",
  });
}

function collectExtraObjectKey(
  rec: Record<string, unknown>,
  k: string,
  add: number,
  pats: readonly number[] | undefined,
  path: string,
  badAdditional: string[],
  ctx: Collector,
): void {
  let matchedPat = false;
  if (pats !== undefined) {
    for (let j = 0; j < pats.length; j += 2) {
      if (!REGEXES[pats[j]!]!.test(k)) continue;
      matchedPat = true;
      if (Object.prototype.propertyIsEnumerable.call(rec, k) && !CheckNode(pats[j + 1]!, rec[k])) {
        collectNode(pats[j + 1]!, rec[k], `${path}/${k}`, ctx);
      }
    }
  }
  if (!matchedPat && (add === ADDL_CLOSED || (add >= 0 && !CheckNode(add, rec[k])))) {
    badAdditional.push(k);
  }
}

function collectObject(
  id: number,
  node: CompactNode,
  v: unknown,
  path: string,
  ctx: Collector,
): void {
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    pushTypeError(ctx, path, id, "object");
    return;
  }
  const rec = v as Record<string, unknown>;
  const props = node[1] as Record<string, number>;
  const req = getReqList(node[2] as string);
  const add = node[3] as number;
  const pats = node[4] as readonly number[] | undefined;

  const missing: string[] = [];
  for (const reqKey of req) {
    if (!(reqKey in rec)) missing.push(reqKey);
  }
  if (missing.length > 0) {
    pushError(ctx, {
      keyword: "required",
      instancePath: path,
      nodeId: id,
      params: { requiredProperties: missing },
      message: `must have required property '${missing.join("', '")}'`,
    });
  }

  // Match run(): check own properties on plain/null-prototype objects, and
  // own + inherited properties on custom prototypes, in schema declaration order.
  const proto: unknown = Object.getPrototypeOf(rec);
  const checkInherited = proto !== Object.prototype && proto !== null;
  for (const k of Object.keys(props)) {
    if (ctx.out.length >= ctx.limit) break;
    const present = checkInherited ? k in rec : Object.hasOwn(rec, k);
    if (present && !CheckNode(props[k]!, rec[k])) {
      collectNode(props[k]!, rec[k], `${path}/${k}`, ctx);
    }
  }

  const badAdditional: string[] = [];
  for (const k of Object.getOwnPropertyNames(rec)) {
    if (ctx.out.length >= ctx.limit) break;
    if (Object.hasOwn(props, k)) continue;
    collectExtraObjectKey(rec, k, add, pats, path, badAdditional, ctx);
  }
  if (badAdditional.length > 0) {
    pushError(ctx, {
      keyword: "additionalProperties",
      instancePath: path,
      nodeId: id,
      params: { additionalProperties: badAdditional },
      message: "must not have additional properties",
    });
  }
}

function collectBranches(
  branches: readonly number[],
  v: unknown,
  path: string,
  ctx: Collector,
): void {
  for (const branch of branches) {
    if (ctx.out.length >= ctx.limit) break;
    collectNode(branch, v, path, ctx);
  }
}

function collectNode(rawId: number, v: unknown, path: string, ctx: Collector): void {
  if (ctx.out.length >= ctx.limit || CheckNode(rawId, v)) return;
  const id = resolveNodeId(rawId);
  const node = NODES[id] as CompactNode;
  switch (node[0]) {
    case NODE_NULL:
      pushTypeError(ctx, path, id, "null");
      break;
    case NODE_BOOLEAN:
      pushTypeError(ctx, path, id, "boolean");
      break;
    case NODE_STRING:
      collectString(id, node, v, path, ctx);
      break;
    case NODE_NUMBER:
    case NODE_INTEGER:
      collectNumber(id, node, v, path, ctx);
      break;
    case NODE_CONST:
      pushError(ctx, {
        keyword: "const",
        instancePath: path,
        nodeId: id,
        params: { allowedValue: node[1] },
        message: "must be equal to constant",
      });
      break;
    case NODE_STRING_ENUM:
      pushError(ctx, {
        keyword: "anyOf",
        instancePath: path,
        nodeId: id,
        params: {},
        message: "must match a schema in anyOf",
      });
      break;
    case NODE_ARRAY:
      collectArray(id, node, v, path, ctx);
      break;
    case NODE_ANY_OF:
      pushError(ctx, {
        keyword: "anyOf",
        instancePath: path,
        nodeId: id,
        params: {},
        message: "must match a schema in anyOf",
      });
      collectBranches(node[1] as readonly number[], v, path, ctx);
      break;
    case NODE_DISCRIMINATED:
      collectDiscriminated(id, node, v, path, ctx);
      break;
    case NODE_ALL_OF:
      collectBranches(node[1] as readonly number[], v, path, ctx);
      break;
    case NODE_NOT:
      pushError(ctx, {
        keyword: "not",
        instancePath: path,
        nodeId: id,
        params: {},
        message: "must not be valid",
      });
      break;
    case NODE_OBJECT:
      collectObject(id, node, v, path, ctx);
      break;
    default:
      break;
  }
}

export function collectCompactErrors(
  nodeId: number,
  value: unknown,
  maxErrors: number,
): CompactValidationError[] {
  const ctx: Collector = { out: [], limit: maxErrors };
  collectNode(nodeId, value, "", ctx);
  return ctx.out;
}
