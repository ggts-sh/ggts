<script lang="ts">
  import { registerBasicPoints } from "@ggts-sh/core";
  import GGPlot from "../../src/lib/GGPlot.svelte";
  import GeomPoint from "../../src/lib/geoms/GeomPoint.svelte";
  import FacetWrap from "../../src/lib/facet/FacetWrap.svelte";

  registerBasicPoints();

  const data = [
    { x: 1, y: 2, g: "a" },
    { x: 2, y: 3, g: "b" },
  ];
</script>

<GGPlot {data} aes={{ x: "x", y: "y" }} width={320} height={220}>
  <GeomPoint />
  <FacetWrap field="g" />
</GGPlot>
