<script lang="ts">
  import {
    GGPlot,
    GuideColorsteps,
    type PlotDiagnostic,
    type PortableSpec,
    type RenderModel,
  } from "../../src/lib/index.js";

  const {
    ondiagnostic,
    onrender,
    focus = true,
    filter = true,
    unrelatedFill = false,
  }: {
    ondiagnostic?: (diagnostic: PlotDiagnostic) => void;
    onrender?: (model: RenderModel, spec: PortableSpec) => void;
    focus?: boolean;
    filter?: boolean;
    unrelatedFill?: boolean;
  } = $props();

  const rows = [
    { id: "a", x: 1, y: 1, score: 1, group: "north" },
    { id: "b", x: 2, y: 2, score: 2, group: "south" },
    { id: "c", x: 3, y: 3, score: 3, group: "north" },
  ];
</script>

<GGPlot
  data={rows}
  aes={{
    x: "x",
    y: "y",
    color: "score",
    ...(unrelatedFill && { fill: "group" }),
  }}
  layers={[{ geom: "point" }]}
  key="id"
  width={360}
  height={260}
  ariaLabel="Continuous colorbar with colorsteps focus"
  {onrender}
  {ondiagnostic}
>
  <GuideColorsteps channel="color" {focus} {filter} />
</GGPlot>
