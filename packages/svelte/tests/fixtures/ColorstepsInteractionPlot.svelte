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
    breaks = [0, 10, 20],
    guideFocus = true,
    guideFilter = true,
    preview = true,
    filterMode = "exclude",
    filterMultiple = true,
    showInspect = true,
    select,
    tool,
    ondiagnostic,
  }: {
    guidePosition?: "auto" | "right" | "bottom";
    guideDirection?: "auto" | "vertical" | "horizontal";
    breaks?: readonly number[] | null;
    guideFocus?: boolean;
    guideFilter?: boolean;
    preview?: boolean;
    filterMode?: "exclude" | "include";
    filterMultiple?: boolean;
    showInspect?: boolean;
    select?: "area";
    tool?: "inspect";
    ondiagnostic?: (diagnostic: { code: string }) => void;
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
    {select}
    {tool}
    {ondiagnostic}
    onlegendfocus={guideFocus
      ? (event) => {
          focusEvents = [...focusEvents, event];
          interactionTypes = [...interactionTypes, event.type];
        }
      : undefined}
    onlegendfilter={guideFilter
      ? (event) => {
          filterEvents = [...filterEvents, event];
          interactionTypes = [...interactionTypes, event.type];
        }
      : undefined}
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
    {#if showInspect}
      <Inspect mode="exact" />
    {/if}
    <GeomPoint size={5} />
    <ScaleFillBinned
      {...breaks === null ? {} : { breaks }}
      range={["#111111", "#eeeeee"]}
    />
    <GuideColorsteps
      channel="fill"
      focus={guideFocus ? (preview ? true : { preview: false }) : false}
      filter={guideFilter
        ? { mode: filterMode, multiple: filterMultiple }
        : false}
      position={guidePosition}
      direction={guideDirection}
    />
  </GGPlot>
</div>
