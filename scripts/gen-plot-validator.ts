/**
 * gen-plot-validator — compile PlotSpecSchema.$defs into a hash-consed schema
 * table and compact evaluator, so `validate()` skips runtime `Compile()` and
 * avoids duplicating `$defs` across all 45+ geom branches.
 *
 * Usage:
 *   bun run validator:gen           # rewrite packages/spec/src/generated/plot-spec-validator.ts
 *   bun run validator:check         # exit 1 on drift
 */
import { join } from "node:path";

import { PlotSpecSchema } from "../packages/spec/src/schema.ts";

import { defineArtifact, formatGeneratedSource } from "./artifact.ts";
import { renderValidatorSource } from "./gen-plot-validator-runtime.ts";

const REL = "packages/spec/src/generated/plot-spec-validator.ts";

const META_KEYWORDS = new Set(["description", "$id", "~kind"]);
const ALLOWED_KEYWORDS = new Set([
  "$defs",
  "$id",
  "$ref",
  "~kind",
  "additionalProperties",
  "allOf",
  "anyOf",
  "const",
  "description",
  "exclusiveMaximum",
  "exclusiveMinimum",
  "items",
  "maxItems",
  "maxLength",
  "maximum",
  "minItems",
  "minLength",
  "minimum",
  "not",
  "pattern",
  "patternProperties",
  "properties",
  "required",
  "type",
]);

interface SchemaObject {
  $defs?: Record<string, SchemaObject>;
  $ref?: string;
  const?: unknown;
  type?: string;
  anyOf?: SchemaObject[];
  allOf?: SchemaObject[];
  not?: SchemaObject;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  items?: SchemaObject | SchemaObject[];
  minItems?: number;
  maxItems?: number;
  properties?: Record<string, SchemaObject>;
  required?: string[];
  additionalProperties?: boolean | SchemaObject;
  patternProperties?: Record<string, SchemaObject>;
  [key: string]: unknown;
}

interface CompileContext {
  defs: Record<string, SchemaObject>;
  defIdx: Map<string, number>;
  regId(pattern: string): number;
  encodeNode(schema: SchemaObject, path: string): number;
}

function assertKeywords(schema: SchemaObject, allowed: readonly string[], path: string): void {
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(schema)) {
    if (META_KEYWORDS.has(key)) continue;
    if (!ALLOWED_KEYWORDS.has(key) || !allowedSet.has(key)) {
      throw new Error(`gen-plot-validator: unsupported JSON Schema keyword "${key}" at ${path}`);
    }
  }
}

const UNSAFE_PROP_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function resolveRef(ctx: CompileContext, schema: SchemaObject, path: string): number {
  assertKeywords(schema, ["$ref"], path);
  const target = ctx.defIdx.get(schema.$ref!);
  if (target === undefined) {
    throw new Error(`gen-plot-validator: unresolved $ref "${schema.$ref}" at ${path}`);
  }
  return target;
}

function findDiscriminator(
  ctx: CompileContext,
  branches: readonly SchemaObject[],
  path: string,
): { key: string; map: Record<string, number[]> } | null {
  if (branches.length < 4) return null;
  const resolved = branches.map((branch) =>
    typeof branch.$ref === "string" ? ctx.defs[branch.$ref] : branch,
  );
  for (const candidateKey of ["geom", "type"]) {
    const map = Object.create(null) as Record<string, number[]>;
    let ok = true;
    for (let i = 0; i < branches.length; i++) {
      const target = resolved[i];
      const prop = target?.properties?.[candidateKey];
      const isRequired = Array.isArray(target?.required) && target.required.includes(candidateKey);
      if (
        target?.type === "object" &&
        isRequired &&
        prop &&
        typeof prop.const === "string" &&
        prop.const !== "__proto__"
      ) {
        const list = (map[prop.const] ??= []);
        list.push(ctx.encodeNode(branches[i]!, `${path}.anyOf[${i}]`));
      } else {
        ok = false;
        break;
      }
    }
    if (ok && Object.keys(map).length >= 3) return { key: candidateKey, map };
  }
  return null;
}

function constMatchesType(val: unknown, declaredType: string | undefined): boolean {
  if (declaredType === undefined) return true;
  if (declaredType === "null") return val === null;
  if (declaredType === "integer") return typeof val === "number" && Number.isInteger(val);
  return typeof val === declaredType;
}

function encodeConst(schema: SchemaObject, path: string): unknown {
  assertKeywords(schema, ["const", "type"], path);
  const val = schema.const;
  if (
    val !== null &&
    typeof val !== "string" &&
    typeof val !== "boolean" &&
    !(typeof val === "number" && Number.isFinite(val))
  ) {
    throw new Error(`gen-plot-validator: unsupported const value at ${path}`);
  }
  if (!constMatchesType(val, schema.type)) {
    throw new Error(`gen-plot-validator: const/type mismatch at ${path}`);
  }
  return [6, val];
}

function encodeAnyOf(
  ctx: CompileContext,
  branches: readonly SchemaObject[],
  path: string,
): unknown {
  const allSimpleStrings =
    branches.length >= 3 &&
    branches.every(
      (branch) =>
        typeof branch.const === "string" &&
        !branch.const.includes("|") &&
        (branch.type === undefined || branch.type === "string") &&
        Object.keys(branch).every((k) => k === "const" || k === "type" || META_KEYWORDS.has(k)),
    );
  if (allSimpleStrings) {
    return [7, branches.map((branch) => branch.const as string).join("|")];
  }
  const disc = findDiscriminator(ctx, branches, path);
  if (disc !== null) return [11, disc.key, disc.map];
  return [10, branches.map((branch, i) => ctx.encodeNode(branch, `${path}.anyOf[${i}]`))];
}

function encodeString(ctx: CompileContext, schema: SchemaObject, path: string): unknown {
  assertKeywords(schema, ["type", "minLength", "maxLength", "pattern"], path);
  const node: unknown[] = [3];
  if (
    schema.minLength !== undefined ||
    schema.maxLength !== undefined ||
    schema.pattern !== undefined
  ) {
    node.push(
      schema.minLength ?? -1,
      schema.maxLength ?? -1,
      schema.pattern === undefined ? -1 : ctx.regId(schema.pattern),
    );
  }
  return node;
}

function encodeNumber(schema: SchemaObject, path: string): unknown {
  assertKeywords(
    schema,
    ["type", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum"],
    path,
  );
  const bounds = [schema.minimum, schema.maximum, schema.exclusiveMinimum, schema.exclusiveMaximum];
  for (const bound of bounds) {
    if (bound !== undefined && !Number.isFinite(bound)) {
      throw new Error(`gen-plot-validator: non-finite numeric bound at ${path}`);
    }
  }
  const node: unknown[] = [schema.type === "integer" ? 5 : 4];
  if (bounds.some((bound) => bound !== undefined)) {
    node.push(...bounds.map((bound) => bound ?? null));
  }
  return node;
}

function encodeArray(ctx: CompileContext, schema: SchemaObject, path: string): unknown {
  assertKeywords(schema, ["type", "items", "minItems", "maxItems"], path);
  if (Array.isArray(schema.items)) {
    throw new TypeError(`gen-plot-validator: tuple items array is unsupported at ${path}`);
  }
  const itemId =
    schema.items !== undefined && typeof schema.items === "object"
      ? ctx.encodeNode(schema.items, `${path}.items`)
      : -1;
  const node: unknown[] = [8, itemId];
  if (schema.minItems !== undefined || schema.maxItems !== undefined) {
    node.push(schema.minItems ?? -1, schema.maxItems ?? -1);
  }
  return node;
}

function encodeObject(ctx: CompileContext, schema: SchemaObject, path: string): unknown {
  assertKeywords(
    schema,
    ["type", "properties", "required", "additionalProperties", "patternProperties"],
    path,
  );
  const props = Object.create(null) as Record<string, number>;
  if (schema.properties !== undefined) {
    for (const [key, value] of Object.entries(schema.properties)) {
      if (key === "__proto__") {
        throw new Error(`gen-plot-validator: unsupported "__proto__" property key at ${path}`);
      }
      props[key] = ctx.encodeNode(value, `${path}.properties.${key}`);
    }
  }
  const reqList = Array.isArray(schema.required) ? schema.required : [];
  if (reqList.some((key) => key.includes("|") || UNSAFE_PROP_KEYS.has(key))) {
    throw new Error(`gen-plot-validator: unsupported required key at ${path}`);
  }
  const addProp = schema.additionalProperties;
  const add =
    addProp === false
      ? -2
      : addProp !== undefined && typeof addProp === "object"
        ? ctx.encodeNode(addProp, `${path}.additionalProperties`)
        : -1;
  const pats: number[] = [];
  if (schema.patternProperties !== undefined) {
    for (const [pattern, value] of Object.entries(schema.patternProperties)) {
      pats.push(ctx.regId(pattern), ctx.encodeNode(value, `${path}.patternProperties[${pattern}]`));
    }
  }
  const node: unknown[] = [14, props, reqList.join("|"), add];
  if (pats.length > 0) node.push(pats);
  return node;
}

function encodeRaw(ctx: CompileContext, schema: SchemaObject, path: string): unknown {
  for (const key of Object.keys(schema)) {
    if (!ALLOWED_KEYWORDS.has(key)) {
      throw new Error(`gen-plot-validator: unsupported JSON Schema keyword "${key}" at ${path}`);
    }
  }
  if (typeof schema.$ref === "string") return resolveRef(ctx, schema, path);
  if ("const" in schema) return encodeConst(schema, path);
  if (Array.isArray(schema.anyOf)) {
    assertKeywords(schema, ["anyOf"], path);
    return encodeAnyOf(ctx, schema.anyOf, path);
  }
  if (Array.isArray(schema.allOf)) {
    assertKeywords(schema, ["allOf"], path);
    return [12, schema.allOf.map((branch, i) => ctx.encodeNode(branch, `${path}.allOf[${i}]`))];
  }
  if (schema.not !== undefined) {
    assertKeywords(schema, ["not"], path);
    return [13, ctx.encodeNode(schema.not, `${path}.not`)];
  }
  if (schema.type === "null") {
    assertKeywords(schema, ["type"], path);
    return [1];
  }
  if (schema.type === "boolean") {
    assertKeywords(schema, ["type"], path);
    return [2];
  }
  if (schema.type === "string") return encodeString(ctx, schema, path);
  if (schema.type === "number" || schema.type === "integer") return encodeNumber(schema, path);
  if (schema.type === "array") return encodeArray(ctx, schema, path);
  if (
    schema.type === "object" ||
    schema.properties !== undefined ||
    schema.patternProperties !== undefined
  ) {
    return encodeObject(ctx, schema, path);
  }
  const constraintKeys = Object.keys(schema).filter((k) => !META_KEYWORDS.has(k));
  if (constraintKeys.length === 0) return [0];
  throw new Error(
    `gen-plot-validator: unhandled schema shape (${constraintKeys.join(", ")}) at ${path}`,
  );
}

function extractPlotMetadata(
  defIdx: Map<string, number>,
  nodes: readonly unknown[],
  requirePlotMetadata: boolean,
): { geomNodeIds: Record<string, number>; unionTagNodeIds: Record<string, number> } {
  const geomNodeIds: Record<string, number> = {};
  let layerSpecIdx = defIdx.get("LayerSpec");
  while (layerSpecIdx !== undefined && typeof nodes[layerSpecIdx] === "number") {
    layerSpecIdx = nodes[layerSpecIdx] as number;
  }
  if (layerSpecIdx !== undefined) {
    const layerNode = nodes[layerSpecIdx];
    if (Array.isArray(layerNode) && layerNode[0] === 11 && layerNode[1] === "geom") {
      const discMap = layerNode[2] as Record<string, number[]>;
      for (const [geom, branchIds] of Object.entries(discMap)) {
        if (branchIds.length !== 1) {
          throw new Error(
            `gen-plot-validator: expected single branch for geom "${geom}", got ${branchIds.length}`,
          );
        }
        geomNodeIds[geom] = branchIds[0]!;
      }
    }
  }
  const unionTagNodeIds: Record<string, number> = {
    FieldRef: defIdx.get("FieldRef") ?? -1,
    DataValues: defIdx.get("DataValues") ?? -1,
    DataColumns: defIdx.get("DataColumns") ?? -1,
    DataName: defIdx.get("DataName") ?? -1,
  };
  if (requirePlotMetadata) {
    if (Object.keys(geomNodeIds).length === 0) {
      throw new Error("gen-plot-validator: failed to extract geom branches from LayerSpec");
    }
    for (const [tag, id] of Object.entries(unionTagNodeIds)) {
      if (id < 0) {
        throw new Error(`gen-plot-validator: required semantic $defs entry "${tag}" not found`);
      }
    }
  }
  return { geomNodeIds, unionTagNodeIds };
}

/**
 * Compile a cyclic JSON Schema (`$defs` + `$ref`) into a standalone TypeScript
 * module exporting `Check(value: unknown): boolean`. Fails loudly if any schema
 * node uses an unsupported JSON Schema keyword or keyword combination.
 */
export function compileSchemaValidatorSource(
  rootSchema: {
    $defs: Record<string, unknown>;
    $ref: string;
  },
  options?: { requirePlotMetadata?: boolean },
): string {
  const defs = rootSchema.$defs as Record<string, SchemaObject>;
  const defNames = Object.keys(defs);
  const defIdx = new Map(defNames.map((name, index) => [name, index]));
  const rootIdx = defIdx.get(rootSchema.$ref);
  if (rootIdx === undefined) {
    throw new Error(`gen-plot-validator: root $ref "${rootSchema.$ref}" not found in $defs`);
  }

  const nodes: unknown[] = Array.from({ length: defNames.length }, () => null);
  const nodeMemo = new Map<string, number>();
  const regexes: string[] = [];
  const regexMap = new Map<string, number>();

  const ctx: CompileContext = {
    defs,
    defIdx,
    regId(pattern) {
      let id = regexMap.get(pattern);
      if (id === undefined) {
        id = regexes.length;
        regexes.push(pattern);
        regexMap.set(pattern, id);
      }
      return id;
    },
    encodeNode(schema, path) {
      if (typeof schema.$ref === "string") return resolveRef(ctx, schema, path);
      const encoded = encodeRaw(ctx, schema, path);
      const key = JSON.stringify(encoded);
      let id = nodeMemo.get(key);
      if (id === undefined) {
        id = nodes.length;
        nodes.push(encoded);
        nodeMemo.set(key, id);
      }
      return id;
    },
  };

  for (let i = 0; i < defNames.length; i++) {
    const name = defNames[i]!;
    nodes[i] = encodeRaw(ctx, defs[name]!, `$defs.${name}`);
  }
  for (let i = 0; i < defNames.length; i++) {
    const seen = new Set<number>([i]);
    let cur = nodes[i];
    while (typeof cur === "number") {
      if (seen.has(cur)) {
        throw new Error(`gen-plot-validator: pure $ref cycle at $defs.${defNames[i]}`);
      }
      seen.add(cur);
      cur = nodes[cur];
    }
  }

  const regexLiterals = regexes.map((pattern) => new RegExp(pattern, "u").toString()).join(", ");
  const hasMinOrMaxLength = nodes.some(
    (node) =>
      Array.isArray(node) && node[0] === 3 && node.length > 1 && (node[1] >= 0 || node[2] >= 0),
  );
  const { geomNodeIds, unionTagNodeIds } = extractPlotMetadata(
    defIdx,
    nodes,
    options?.requirePlotMetadata === true,
  );
  return renderValidatorSource({
    regexLiterals,
    nodesJson: JSON.stringify(nodes),
    rootIdx,
    hasMinOrMaxLength,
    geomNodeIdsJson: JSON.stringify(geomNodeIds),
    unionTagNodeIdsJson: JSON.stringify(unionTagNodeIds),
  });
}

export function plotSpecValidatorArtifact(repoRoot: string) {
  return defineArtifact({
    path: join(repoRoot, REL),
    label: REL,
    regenerateWith: "validator:gen",
    build: () =>
      formatGeneratedSource(
        join(repoRoot, REL),
        compileSchemaValidatorSource(PlotSpecSchema, { requirePlotMetadata: true }),
      ),
  });
}

if (import.meta.main) {
  await plotSpecValidatorArtifact(join(import.meta.dir, "..")).cli();
}
