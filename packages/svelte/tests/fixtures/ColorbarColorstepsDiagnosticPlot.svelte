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
  }: {
    ondiagnostic?: (diagnostic: PlotDiagnostic) => void;
    onrender?: (model: RenderModel, spec: PortableSpec) => void;
  } = $props();

  const rows = [
    { id: "a", x: 1, y: 1, score: 1 },
    { id: "b", x: 2, y: 2, score: 2 },
    { id: "c", x: 3, y: 3, score: 3 },
  ];
</script>

<GGPlot
  data={rows}
  aes={{ x: "x", y: "y", color: "score" }}
  layers={[{ geom: "point" }]}
  key="id"
  width={360}
  height={260}
  ariaLabel="Continuous colorbar with colorsteps focus"
  {onrender}
  {ondiagnostic}
>
  <GuideColorsteps channel="color" focus filter />
</GGPlot>
