import type { ReactNode } from "react";
import { registerFacets } from "@ggts-sh/core";
import type { FacetFieldInput, FacetInput } from "@ggts-sh/spec";

import { definedProps } from "./defined-props.js";
import { usePlotLayerValue } from "./geom-factory.js";

// Self-registration: keep facet runtime out of grammar.tsx so non-faceted
// lean React apps do not pull facet layout or color-contrast code.
registerFacets();

export function Facet(props: FacetInput): ReactNode {
  usePlotLayerValue("facet", () => definedProps(props));
  return null;
}

export function FacetWrap(props: {
  field: FacetFieldInput;
  ncol?: number;
  scales?: FacetInput["scales"];
  strip?: FacetInput["strip"];
}): ReactNode {
  usePlotLayerValue("facet", () => {
    const defined = definedProps(props);
    return {
      wrap: defined.field,
      ...(defined.ncol !== undefined && { ncol: defined.ncol }),
      ...(defined.scales !== undefined && { scales: defined.scales }),
      ...(defined.strip !== undefined && { strip: defined.strip }),
    };
  });
  return null;
}

export function FacetGrid(props: FacetInput): ReactNode {
  usePlotLayerValue("facet", () => definedProps(props));
  return null;
}
