import { assemblePortableSpec } from "@ggts-sh/compose";
import { isHostPlotLayer, toLayerInput } from "@ggts-sh/compose/internal";
import type { PortableSpec } from "@ggts-sh/spec";

import type { GGPlotProps } from "./plot-props.js";
import type { LayerRegistry } from "./registry.js";

export function assembleFromProps(
  props: Pick<GGPlotProps, "spec" | "data" | "a11y">,
  aes: GGPlotProps["aes"],
  layers: GGPlotProps["layers"],
  registry: LayerRegistry,
  drawn: PortableSpec | null,
): PortableSpec | null {
  if (props.spec !== undefined) {
    return assemblePortableSpec({ spec: props.spec, layers: [] });
  }
  return assemblePortableSpec({
    ...(props.data !== undefined && { data: props.data }),
    ...(aes !== undefined && { aes }),
    layers: layers ?? registry.markLayers.map(toLayerInput),
    plotLayers: registry.layers.filter((layer) => layer.kind !== "mark" && !isHostPlotLayer(layer)),
    ...(props.a11y !== undefined && { a11y: props.a11y }),
    drawn,
  });
}
