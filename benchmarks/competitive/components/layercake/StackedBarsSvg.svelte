<script>
  import { getLayerCakeContext } from "layercake";

  const k = getLayerCakeContext();

  // Rows are long-form with stacked offsets precomputed by the adapter via
  // d3-shape stack(): { category, y0, y1, stack, color }. x is a band scale
  // (passed as xScale on <LayerCake>); y domain covers the stacked totals
  // because the y accessor spans [y0, y1].
</script>

{#each k.data as d}
  <rect
    x={k.xScale(d.category)}
    y={k.yScale(d.y1)}
    width={k.xScale.bandwidth()}
    height={Math.max(0, k.yScale(d.y0) - k.yScale(d.y1))}
    fill={d.color}
  />
{/each}
