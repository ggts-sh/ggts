<script lang="ts">
  import { registerBasicBars } from "@ggts-sh/core";
  import GGPlot from "../../src/lib/GGPlot.svelte";
  import GeomCol from "../../src/lib/geoms/GeomCol.svelte";
  import CoordPolar from "../../src/lib/coord/CoordPolar.svelte";

  registerBasicBars();

  const data = [
    { k: "a", v: 10 },
    { k: "b", v: 20 },
  ];
</script>

<GGPlot {data} aes={{ x: "k", y: "v" }} width={320} height={220}>
  <GeomCol />
  <CoordPolar />
</GGPlot>
