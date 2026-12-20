<script lang="ts">
  import {
    createPlotInteraction,
    GeomPoint,
    GGPlot,
    Inspect,
    type InteractionTool,
  } from "../../src/lib/index.js";

  const rows = [
    { id: "a", x: 1, y: 10 },
    { id: "b", x: 2, y: 20 },
    { id: "c", x: 3, y: 15 },
  ];
  const interaction = createPlotInteraction<string>();
  const scope = { keys: "rows", intervals: "range", x: "x", y: "y" } as const;
  let activeTool = $state<InteractionTool>("select-area");
</script>

<button type="button" onclick={() => (activeTool = "select-area")}
  >Select</button
>
<button type="button" onclick={() => (activeTool = "zoom-area")}>Zoom</button>
<button type="button" onclick={() => interaction.resetZoom({ scope })}
  >Reset zoom</button
>

<GGPlot
  data={rows}
  aes={{ x: "x", y: "y" }}
  select={{ type: "interval" }}
  zoom={{ mode: "xy" }}
  tool={activeTool}
  {interaction}
  interactionScope={scope}
>
  <GeomPoint />
  <Inspect identity="id" />
</GGPlot>
