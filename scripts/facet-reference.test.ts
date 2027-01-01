/** The tables of /reference/facets against the schema of a facet. */
import { describe, expect, it } from "bun:test";

import schema from "../packages/spec/schema/v1.json";
import {
  FACET_FIELD,
  FACET_GRID,
  FACET_STRIP,
  FACET_WRAP,
} from "../apps/docs/src/lib/catalog/facets.ts";

interface Node {
  anyOf?: { const: string }[];
  $ref?: string;
}
const definitions = schema.$defs as unknown as Record<
  string,
  Node & { properties: Record<string, Node> }
>;
const properties = (name: string) => definitions[name]!.properties;
const names = (rows: readonly { name: string }[]) => rows.map((row) => row.name);

/** The values of a property, such as "free_x", in the order of the schema. */
function choices(node: Node): string[] {
  const target = node.$ref === undefined ? node : definitions[node.$ref.split("/").at(-1)!]!;
  return (target.anyOf ?? []).map((choice) => `"${choice.const}"`);
}

describe("facet reference", () => {
  it("has each property of the schema", () => {
    const wrap = names(FACET_WRAP).map((name) => (name === "field" ? "wrap" : name));
    expect(new Set([...wrap, ...names(FACET_GRID)])).toEqual(
      new Set(Object.keys(properties("FacetSpec"))),
    );
    expect(names(FACET_FIELD)).toEqual(Object.keys(properties("FacetFieldRef")));
    expect(names(FACET_STRIP)).toEqual(Object.keys(properties("FacetStripSpec")));
  });

  it("has each value of a property with a list of values", () => {
    for (const [rows, definition] of [
      [FACET_WRAP, "FacetSpec"],
      [FACET_GRID, "FacetSpec"],
      [FACET_STRIP, "FacetStripSpec"],
    ] as const) {
      for (const { name, value } of rows) {
        const node = properties(definition)[name];
        const expected = node === undefined ? [] : choices(node);
        if (expected.length > 0) expect(value.split(", "), name).toEqual(expected);
      }
    }
  });
});
