<script lang="ts">
  import {
    GeomBin2d,
    GGPlot,
    GuideColorsteps,
    ScaleFillBinned,
    type LegendFilterEvent,
    type LegendFocusEvent,
  } from "../../src/lib/index.js";

  const rows = [
    { id: "a", x: 0.25, y: 0.25 },
    { id: "b", x: 1.75, y: 0.25 },
    { id: "c", x: 1.75, y: 0.25 },
    { id: "d", x: 1.75, y: 1.75 },
    { id: "e", x: 1.75, y: 1.75 },
    { id: "f", x: 1.75, y: 1.75 },
  ];

  let candidates = $state(0);
  let focusEvents = $state<LegendFocusEvent[]>([]);
  let filterEvents = $state<LegendFilterEvent[]>([]);
</script>

<div
  data-bin2d-colorsteps
  data-candidates={candidates}
  data-focus-events={JSON.stringify(focusEvents)}
  data-filter-events={JSON.stringify(filterEvents)}
>
  <GGPlot
    data={rows}
    aes={{ x: "x", y: "y" }}
    width={360}
    height={260}
    ariaLabel="Bin2d colorsteps plot"
    onlegendfocus={(event) => (focusEvents = [...focusEvents, event])}
    onlegendfilter={(event) => (filterEvents = [...filterEvents, event])}
    onrender={(model) => (candidates = model.candidates.size)}
  >
    <GeomBin2d bins={2} />
    <ScaleFillBinned breaks={[1, 2, 3, 4]} range={["#111111", "#eeeeee"]} />
    <GuideColorsteps channel="fill" focus filter />
  </GGPlot>
</div>
