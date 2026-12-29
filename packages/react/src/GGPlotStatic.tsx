import type { CellValue } from "@ggts-sh/core";
import { forwardRef, useMemo, type ReactElement, type RefAttributes } from "react";

import { LayerRegistry, PlotRegistryContext } from "./registry.js";
import type { GGPlotStaticHandle, GGPlotStaticProps } from "./static-plot-props.js";
import { StaticPlotSurface } from "./static-plot-surface.js";

function restWithoutChildren(props: GGPlotStaticProps): Omit<GGPlotStaticProps, "children"> {
  const { children: _children, ...rest } = props;
  void _children;
  return rest;
}

export const GGPlotStatic = forwardRef<GGPlotStaticHandle, GGPlotStaticProps>(
  function GGPlotStatic(props, ref) {
    const registry = useMemo(() => new LayerRegistry(), []);
    const rest = restWithoutChildren(props);
    const pass = registry.beginPass();
    return (
      <PlotRegistryContext.Provider value={registry}>
        {props.children}
        <StaticPlotSurface {...rest} registry={registry} pass={pass} plotRef={ref} />
      </PlotRegistryContext.Provider>
    );
  },
) as <Row extends Record<string, CellValue> = Record<string, CellValue>>(
  props: GGPlotStaticProps<Row> & RefAttributes<GGPlotStaticHandle>,
) => ReactElement | null;
