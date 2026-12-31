/**
 * Inspect-mode × geom advisories. The collectors live in core, so `<GGPlot>` and
 * the CLI share one implementation (#1531). INTERACTION_DIAGNOSTIC_CATALOG
 * spreads the messages of `INSPECT_GEOM_DIAGNOSTIC_CATALOG`.
 */
export {
  discreteColorFillDomainSizes,
  inspectAxisOnBarColDiagnostics,
  inspectAxisOnDistributionDiagnostics,
  inspectHighCardinalityDiagnostics,
  layerGeomsFromSpecLayers,
} from "@ggts-sh/core/internal";
