// Shared pure behavior used by React and Svelte.
export {
  type LegendFilterBin,
  type LegendFilterClause,
  type LegendFilterOptions,
  type LegendFilterInput,
  type LegendFilterEvent,
  legendFilterValueKeys,
  isLegendValueKeyVisible,
  isLegendValueVisible,
  isLegendBinVisible,
  reconcileLegendFilterValues,
  reconcileLegendFilterBins,
  nextLegendFilterValues,
  nextLegendFilterBins,
} from "@ggts-sh/core/interaction";
