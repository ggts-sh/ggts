import type { ReactNode } from "react";
import { registerCoordTransform } from "@ggts-sh/core";
import { coordTransform, type CoordTransformOptions } from "@ggts-sh/spec";

import { definedProps } from "./defined-props.js";
import { usePlotLayerValue } from "./geom-factory.js";

// Self-registration: keep coord-transform runtime out of grammar.tsx so
// Cartesian lean React apps do not pull projection or tessellation code.
registerCoordTransform();

export function CoordTransform(props: CoordTransformOptions = {}): ReactNode {
  usePlotLayerValue("coord", () => coordTransform(definedProps(props)));
  return null;
}
