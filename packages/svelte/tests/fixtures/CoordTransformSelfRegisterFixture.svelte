<script lang="ts">
  import { registerBasicPoints } from "@ggts-sh/core";
  import GGPlot from "../../src/lib/GGPlot.svelte";
  import GeomPoint from "../../src/lib/geoms/GeomPoint.svelte";
  import CoordTransform from "../../src/lib/coord/CoordTransform.svelte";

  registerBasicPoints();

  const data = [
    { x: 1, y: 2 },
    { x: 10, y: 20 },
  ];
</script>

<GGPlot {data} aes={{ x: "x", y: "y" }} width={320} height={220}>
  <GeomPoint />
  <CoordTransform x="log10" />
</GGPlot>
