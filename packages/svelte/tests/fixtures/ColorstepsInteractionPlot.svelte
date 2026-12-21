<script lang="ts">
  import {
    GeomPoint,
    GGPlot,
    GuideColorsteps,
    Inspect,
    ScaleFillBinned,
    type LegendFilterEvent,
    type LegendFocusEvent,
  } from "../../src/lib/index.js";

  const {
    guidePosition,
    guideDirection,
  }: {
    guidePosition?: "auto" | "right" | "bottom";
    guideDirection?: "auto" | "vertical" | "horizontal";
  } = $props();

  const rows = [
    { id: "a", x: 1, y: 1, score: 0 },
    { id: "b", x: 2, y: 2, score: 5 },
    { id: "c", x: 3, y: 3, score: 10 },
    { id: "d", x: 4, y: 4, score: 20 },
  ];

  let renders = $state(0);
  let candidates = $state(0);
  let legendType = $state("");
  let focusEvents = $state<LegendFocusEvent[]>([]);
  let filterEvents = $state<LegendFilterEvent[]>([]);
  let interactionTypes = $state<string[]>([]);
</script>

<div
  data-colorsteps-interaction
  data-renders={renders}
  data-candidates={candidates}
  data-legend-type={legendType}
  data-focus-events={JSON.stringify(focusEvents)}
  data-filter-events={JSON.stringify(filterEvents)}
  data-interaction-types={JSON.stringify(interactionTypes)}
>
  <GGPlot
    data={rows}
    aes={{ x: "x", y: "y", fill: "score" }}
    layers={[{ geom: "point" }]}
    key="id"
    width={420}
    height={320}
    ariaLabel="Binned colorsteps interaction plot"
    onlegendfocus={(event) => {
      focusEvents = [...focusEvents, event];
      interactionTypes = [...interactionTypes, event.type];
    }}
    onlegendfilter={(event) => {
      filterEvents = [...filterEvents, event];
      interactionTypes = [...interactionTypes, event.type];
    }}
    oninteraction={(event) =>
      (interactionTypes = [...interactionTypes, event.type])}
    onrender={(model) => {
      renders += 1;
      candidates = model.candidates.size;
      const legend = model.scene.legends.find(
        (candidate) => candidate.scale === "fill",
      );
      legendType = legend?.type ?? "";
    }}
  >
    <Inspect mode="exact" />
    <GeomPoint size={5} />
    <ScaleFillBinned breaks={[0, 10, 20]} range={["#111111", "#eeeeee"]} />
    <GuideColorsteps
      channel="fill"
      focus
      filter
      position={guidePosition}
      direction={guideDirection}
    />
  </GGPlot>
</div>
