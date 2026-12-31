import {
  identityFromSelectInput,
  pickExplicitDatumKey,
  resolveDatumKey,
  resolveInspectIdentity,
  type DatumKey,
} from "@ggts-sh/compose/internal";
import { rowIndexDatumKey } from "@ggts-sh/core/interaction";
import type { LayerRegistry } from "./registry.js";
import type { GGPlotProps } from "./plot-props.js";

function inspectChildrenForIdentity(
  registry: LayerRegistry,
): readonly { readonly identity?: DatumKey }[] {
  return registry.capabilities("inspect").map((child) => {
    const identity = child["identity"];
    if (
      typeof identity === "function" ||
      typeof identity === "string" ||
      typeof identity === "number" ||
      typeof identity === "symbol"
    ) {
      return { identity: identity as DatumKey };
    }
    return {};
  });
}

export function resolveHostIdentity(
  props: Pick<GGPlotProps, "inspect" | "select" | "interaction" | "identity" | "data">,
  registry: LayerRegistry,
  identityKey: GGPlotProps["key"],
  assembledData: unknown,
): { readonly datumKey: DatumKey; readonly droppedPropIdentity: boolean } {
  const { identity: inspectIdentity, droppedPropIdentity } = resolveInspectIdentity({
    prop: props.inspect,
    children: inspectChildrenForIdentity(registry),
  });
  const explicit = pickExplicitDatumKey({
    inspect: inspectIdentity,
    select: identityFromSelectInput(props.select),
    controller: props.interaction?.identity,
    plot: props.identity,
    legacy: identityKey,
  });
  return {
    datumKey: resolveDatumKey({
      explicit,
      data: props.data ?? assembledData,
      indexKey: rowIndexDatumKey,
    }),
    droppedPropIdentity,
  };
}
