import type { ReactNode } from "react";
import { registerPolar } from "@ggts-sh/core";
import {
  coordPolar,
  coordRadial,
  type CoordPolarOptions,
  type CoordRadialOptions,
} from "@ggts-sh/spec";

import { definedProps } from "./defined-props.js";
import { usePlotLayerValue } from "./geom-factory.js";

// Self-registration: keep polar runtime out of grammar.tsx so Cartesian
// lean React apps do not pull polar or tessellation code.
registerPolar();

export function CoordPolar(props: CoordPolarOptions = {}): ReactNode {
  usePlotLayerValue("coord", () => coordPolar(definedProps(props)));
  return null;
}

export function CoordRadial(props: CoordRadialOptions = {}): ReactNode {
  usePlotLayerValue("coord", () => coordRadial(definedProps(props)));
  return null;
}
