/** The options of a facet for /reference/facets. A test compares them with the schema. */
export interface FacetOption {
  name: string;
  value: string;
  /** The value that an absent option has, if the schema names one. */
  fallback?: string;
  description: string;
}

const FIELD = "name or { field, levels, labels }";
const SCALES: FacetOption = {
  name: "scales",
  value: '"fixed", "free", "free_x", "free_y"',
  fallback: '"fixed"',
  description: "Position scales scoped per panel. Color and fill scales stay shared across panels.",
};
const STRIP: FacetOption = {
  name: "strip",
  value: "{ position, show }",
  description: "Panel strip titles.",
};

export const FACET_WRAP: readonly FacetOption[] = [
  { name: "field", value: FIELD, description: "Required. Creates one panel per value." },
  {
    name: "ncol",
    value: "integer",
    description: "Column count. Defaults to a near-square grid.",
  },
  SCALES,
  STRIP,
];

export const FACET_GRID: readonly FacetOption[] = [
  { name: "rows", value: FIELD, description: "Creates one row per value." },
  { name: "cols", value: FIELD, description: "Creates one column per value." },
  SCALES,
  {
    name: "space",
    value: '"fixed", "free", "free_x", "free_y"',
    fallback: '"fixed"',
    description: "Panel axes sized to their scale range. Requires matching free scales.",
  },
  STRIP,
];

export const FACET_FIELD: readonly FacetOption[] = [
  { name: "field", value: "string", description: "Required. Source column name." },
  {
    name: "levels",
    value: "array",
    fallback: "sorted values",
    description: "Panel set and order. Rows with unlisted values are omitted.",
  },
  {
    name: "labels",
    value: "{ value: text }",
    fallback: "the value",
    description: "Custom title for each panel.",
  },
];

export const FACET_STRIP: readonly FacetOption[] = [
  {
    name: "position",
    value: '"top", "bottom", "left", "right"',
    fallback: '"top"',
    description: "Edge of the panel carrying the strip.",
  },
  {
    name: "show",
    value: "boolean",
    fallback: "true",
    description: "Set false to hide panel strips.",
  },
];
