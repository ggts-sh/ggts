/**
 * Compact schema error collector and node queries over the compiled `$defs`
 * table (`generated/plot-spec-validator.ts`).
 *
 * Replaces runtime TypeBox `Errors()` + `PlotSpecSchema` imports on the
 * `validate()` path while feeding the exact keyword/node metadata consumed
 * by `validate-map-errors.ts`.
 */
import { Guard } from "typebox/guard";

import { CheckNode, NODES, REGEXES, TAG_NODE_IDS } from "./generated/plot-spec-validator.js";
import type { UnionMemberInfo } from "./validate-schema-walk.js";

export interface CompactValidationError {
  readonly keyword: string;
  readonly instancePath: string;
  readonly nodeId: number;
  readonly params: Record<string, unknown>;
  readonly message: string;
}

type CompactNode = readonly [number, ...unknown[]];

const reqListCache = new Map<string, readonly string[]>();

function getReqList(packed: string): readonly string[] {
  let list = reqListCache.get(packed);
  if (list === undefined) {
    list = packed === "" ? [] : packed.split("|");
    reqListCache.set(packed, list);
  }
  return list;
}

function resolveNodeId(id: number): number {
  let cur = id;
  let entry = NODES[cur];
  while (typeof entry === "number") {
    cur = entry;
    entry = NODES[cur];
  }
  return cur;
}

function nodeAt(id: number): CompactNode {
  return NODES[resolveNodeId(id)] as CompactNode;
}

function pushTypeError(
  out: CompactValidationError[],
  path: string,
  nodeId: number,
  expected: string,
): void {
  out.push({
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
  out: CompactValidationError[],
): void {
  if (typeof v !== "string") {
    pushTypeError(out, path, id, "string");
    return;
  }
  if (node.length === 1) return;
  const minLen = node[1] as number;
  const maxLen = node[2] as number;
  const patIdx = node[3] as number;
  if (minLen >= 0 && !Guard.IsMinLength(v, minLen)) {
    out.push({
      keyword: "minLength",
      instancePath: path,
      nodeId: id,
      params: { limit: minLen },
      message: `must not have fewer than ${minLen} characters`,
    });
  }
  if (maxLen >= 0 && !Guard.IsMaxLength(v, maxLen)) {
    out.push({
      keyword: "maxLength",
      instancePath: path,
      nodeId: id,
      params: { limit: maxLen },
      message: `must not have more than ${maxLen} characters`,
    });
  }
  if (patIdx >= 0 && !REGEXES[patIdx]!.test(v)) {
    out.push({
      keyword: "pattern",
      instancePath: path,
      nodeId: id,
      params: { pattern: REGEXES[patIdx]!.source },
      message: `must match pattern "${REGEXES[patIdx]!.source}"`,
    });
  }
}

function collectNumber(
  id: number,
  node: CompactNode,
  v: unknown,
  path: string,
  out: CompactValidationError[],
): void {
  const isInt = node[0] === 5;
  if (typeof v !== "number" || (isInt ? !Number.isInteger(v) : !Number.isFinite(v))) {
    pushTypeError(out, path, id, isInt ? "integer" : "number");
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
      out.push({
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
  out: CompactValidationError[],
  limit: number,
): void {
  if (!Array.isArray(v)) {
    pushTypeError(out, path, id, "array");
    return;
  }
  if (node.length > 2) {
    const minItems = node[2] as number;
    const maxItems = node[3] as number;
    if (minItems >= 0 && v.length < minItems) {
      out.push({
        keyword: "minItems",
        instancePath: path,
        nodeId: id,
        params: { limit: minItems },
        message: `must not have fewer than ${minItems} items`,
      });
    }
    if (maxItems >= 0 && v.length > maxItems) {
      out.push({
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
  for (let i = 0; i < v.length && out.length < limit; i++) {
    if (i in v && !CheckNode(itemId, v[i])) {
      collectNode(itemId, v[i], `${path}/${i}`, out, limit);
    }
  }
}

function collectDiscriminated(
  id: number,
  node: CompactNode,
  v: unknown,
  path: string,
  out: CompactValidationError[],
  limit: number,
): void {
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    pushTypeError(out, path, id, "object");
    return;
  }
  const rec = v as Record<string, unknown>;
  const discKey = node[1] as string;
  const discMap = node[2] as Record<string, readonly number[]>;
  const rawKey = rec[discKey];
  if (typeof rawKey === "string" && Object.hasOwn(discMap, rawKey)) {
    const branches = discMap[rawKey]!;
    if (branches.length === 1) {
      collectNode(branches[0]!, v, path, out, limit);
      return;
    }
    out.push({
      keyword: "anyOf",
      instancePath: path,
      nodeId: id,
      params: {},
      message: "must match a schema in anyOf",
    });
    for (const branch of branches) {
      if (out.length >= limit) break;
      collectNode(branch, v, path, out, limit);
    }
    return;
  }
  if (!(discKey in rec)) {
    out.push({
      keyword: "required",
      instancePath: path,
      nodeId: id,
      params: { requiredProperties: [discKey] },
      message: `must have required property '${discKey}'`,
    });
    return;
  }
  const keyPath = `${path}/${discKey}`;
  for (const allowedValue of Object.keys(discMap)) {
    out.push({
      keyword: "const",
      instancePath: keyPath,
      nodeId: id,
      params: { allowedValue },
      message: "must be equal to constant",
    });
  }
}

function collectExtraObjectKey(
  rec: Record<string, unknown>,
  k: string,
  add: number,
  pats: readonly number[] | undefined,
  path: string,
  badAdditional: string[],
  out: CompactValidationError[],
  limit: number,
): void {
  let matchedPat = false;
  if (pats !== undefined) {
    for (let j = 0; j < pats.length; j += 2) {
      if (!REGEXES[pats[j]!]!.test(k)) continue;
      matchedPat = true;
      if (Object.prototype.propertyIsEnumerable.call(rec, k) && !CheckNode(pats[j + 1]!, rec[k])) {
        collectNode(pats[j + 1]!, rec[k], `${path}/${k}`, out, limit);
      }
    }
  }
  if (!matchedPat && (add === -2 || (add >= 0 && !CheckNode(add, rec[k])))) {
    badAdditional.push(k);
  }
}

function collectObject(
  id: number,
  node: CompactNode,
  v: unknown,
  path: string,
  out: CompactValidationError[],
  limit: number,
): void {
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    pushTypeError(out, path, id, "object");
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
    out.push({
      keyword: "required",
      instancePath: path,
      nodeId: id,
      params: { requiredProperties: missing },
      message: `must have required property '${missing.join("', '")}'`,
    });
  }

  // Walk declared properties in schema order (matches TypeBox error order and covers inherited keys).
  for (const k of Object.keys(props)) {
    if (out.length >= limit) break;
    if (k in rec && !CheckNode(props[k]!, rec[k])) {
      collectNode(props[k]!, rec[k], `${path}/${k}`, out, limit);
    }
  }

  const badAdditional: string[] = [];
  for (const k of Object.getOwnPropertyNames(rec)) {
    if (out.length >= limit) break;
    if (Object.hasOwn(props, k)) continue;
    collectExtraObjectKey(rec, k, add, pats, path, badAdditional, out, limit);
  }
  if (badAdditional.length > 0) {
    out.push({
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
  out: CompactValidationError[],
  limit: number,
): void {
  for (const branch of branches) {
    if (out.length >= limit) break;
    collectNode(branch, v, path, out, limit);
  }
}

function collectNode(
  rawId: number,
  v: unknown,
  path: string,
  out: CompactValidationError[],
  limit: number,
): void {
  if (out.length >= limit || CheckNode(rawId, v)) return;
  const id = resolveNodeId(rawId);
  const node = NODES[id] as CompactNode;
  switch (node[0]) {
    case 1:
      pushTypeError(out, path, id, "null");
      break;
    case 2:
      pushTypeError(out, path, id, "boolean");
      break;
    case 3:
      collectString(id, node, v, path, out);
      break;
    case 4:
    case 5:
      collectNumber(id, node, v, path, out);
      break;
    case 6:
      out.push({
        keyword: "const",
        instancePath: path,
        nodeId: id,
        params: { allowedValue: node[1] },
        message: "must be equal to constant",
      });
      break;
    case 7:
      out.push({
        keyword: "anyOf",
        instancePath: path,
        nodeId: id,
        params: {},
        message: "must match a schema in anyOf",
      });
      break;
    case 8:
      collectArray(id, node, v, path, out, limit);
      break;
    case 10:
      out.push({
        keyword: "anyOf",
        instancePath: path,
        nodeId: id,
        params: {},
        message: "must match a schema in anyOf",
      });
      collectBranches(node[1] as readonly number[], v, path, out, limit);
      break;
    case 11:
      collectDiscriminated(id, node, v, path, out, limit);
      break;
    case 12:
      collectBranches(node[1] as readonly number[], v, path, out, limit);
      break;
    case 13:
      out.push({
        keyword: "not",
        instancePath: path,
        nodeId: id,
        params: {},
        message: "must not be valid",
      });
      break;
    case 14:
      collectObject(id, node, v, path, out, limit);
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
  const out: CompactValidationError[] = [];
  collectNode(nodeId, value, "", out, maxErrors);
  return out;
}

function tagNameForNode(resolvedId: number): string | null {
  if (resolvedId === TAG_NODE_IDS.FieldRef) return "FieldRef";
  if (resolvedId === TAG_NODE_IDS.DataValues) return "DataValues";
  if (resolvedId === TAG_NODE_IDS.DataColumns) return "DataColumns";
  if (resolvedId === TAG_NODE_IDS.DataName) return "DataName";
  return null;
}

export function compactUnionMembers(rawId: number): UnionMemberInfo {
  const node = nodeAt(rawId);
  if (node[0] === 7) {
    return { refs: [], consts: (node[1] as string).split("|"), allConst: true };
  }
  if (node[0] !== 10) return { refs: [], consts: [], allConst: false };
  const branches = node[1] as readonly number[];
  const info: UnionMemberInfo = { refs: [], consts: [], allConst: branches.length > 0 };
  for (const branchId of branches) {
    const resolved = resolveNodeId(branchId);
    const tag = tagNameForNode(resolved);
    if (tag !== null) info.refs.push(tag);
    const branch = NODES[resolved] as CompactNode;
    if (branch[0] === 6) {
      const val = branch[1];
      if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
        info.consts.push(String(val));
      } else {
        info.allConst = false;
      }
    } else if (branch[0] === 7) {
      info.consts.push(...(branch[1] as string).split("|"));
    } else if (branch[0] === 10) {
      const nested = compactUnionMembers(resolved);
      info.refs.push(...nested.refs);
      if (nested.allConst && nested.consts.length > 0) {
        info.consts.push(...nested.consts);
      } else {
        info.allConst = false;
      }
    } else {
      info.allConst = false;
    }
  }
  return info;
}

export function compactAdditionalPropertiesIsClosed(nodeId: number): boolean {
  const node = nodeAt(nodeId);
  if (node[0] !== 14) return true;
  // add === -2 (false) or -1 (absent) is closed; add >= 0 is a value schema.
  return (node[3] as number) < 0;
}

export function compactObjectPropertyNames(nodeId: number): string[] {
  const node = nodeAt(nodeId);
  if (node[0] !== 14) return [];
  return Object.keys(node[1] as Record<string, number>);
}

export function compactNumberBounds(nodeId: number): string[] {
  const node = nodeAt(nodeId);
  if ((node[0] !== 4 && node[0] !== 5) || node.length === 1) return [];
  const bounds: string[] = [];
  if (typeof node[1] === "number") bounds.push(`>= ${node[1]}`);
  if (typeof node[3] === "number") bounds.push(`> ${node[3]}`);
  if (typeof node[2] === "number") bounds.push(`<= ${node[2]}`);
  if (typeof node[4] === "number") bounds.push(`< ${node[4]}`);
  return bounds;
}
