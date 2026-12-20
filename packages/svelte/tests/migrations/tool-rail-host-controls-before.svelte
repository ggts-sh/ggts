<script lang="ts">
  import { GeomPoint, GGPlot, Inspect } from "../../src/lib/index.js";

  const rows = [
    { id: "a", x: 1, y: 10 },
    { id: "b", x: 2, y: 20 },
    { id: "c", x: 3, y: 15 },
  ];
</script>

<!-- Before 0.52: GGPlot mounted a built-in tool rail to switch modes and reset zoom. -->
<GGPlot
  data={rows}
  aes={{ x: "x", y: "y" }}
  select={{ type: "interval" }}
  zoom={{ mode: "xy" }}
>
  <GeomPoint />
  <Inspect identity="id" />
</GGPlot>
