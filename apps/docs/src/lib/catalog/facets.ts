/** The options of a facet for /reference/facets. A test compares them with the schema. */
export interface FacetOption {
  name: string;
  value: string;
  /** Without a default, the option is required or has no effect when it is absent. */
  fallback?: string;
  description: string;
}

const FIELD = "name or { field, levels, labels }";
const SCALES: FacetOption = {
  name: "scales",
  value: '"fixed", "free", "free_x", "free_y"',
  fallback: '"fixed"',
  description:
    "The position scales that each panel has for itself. Colors are the same in all panels.",
};
const STRIP: FacetOption = {
  name: "strip",
  value: "{ position, show }",
  description: "The titles of the panels.",
};

export const FACET_WRAP: readonly FacetOption[] = [
  { name: "field", value: FIELD, description: "Required. Each value gets a panel." },
  {
    name: "ncol",
    value: "integer",
    description: "The number of columns. The default makes a grid that is near to a square.",
  },
  SCALES,
  STRIP,
];

export const FACET_GRID: readonly FacetOption[] = [
  { name: "rows", value: FIELD, description: "Each value gets a row." },
  { name: "cols", value: FIELD, description: "Each value gets a column." },
  SCALES,
  {
    name: "space",
    value: '"fixed", "free", "free_x", "free_y"',
    fallback: '"fixed"',
    description:
      "The sides of a panel that follow the length of its scale. It needs the same free scales.",
  },
  STRIP,
];

export const FACET_FIELD: readonly FacetOption[] = [
  { name: "field", value: "string", description: "Required. The column." },
  {
    name: "levels",
    value: "array",
    fallback: "sorted values",
    description: "The panels and their order. Rows with another value are not in the chart.",
  },
  {
    name: "labels",
    value: "{ value: text }",
    fallback: "the value",
    description: "The title of each panel.",
  },
];

export const FACET_STRIP: readonly FacetOption[] = [
  {
    name: "position",
    value: '"top", "bottom", "left", "right"',
    fallback: '"top"',
    description: "The side of the panel.",
  },
  { name: "show", value: "boolean", fallback: "true", description: "false removes the titles." },
];
