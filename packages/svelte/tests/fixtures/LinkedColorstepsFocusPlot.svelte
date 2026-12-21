<script lang="ts">
  import {
    createPlotInteraction,
    GeomPoint,
    GGPlot,
    GuideColorsteps,
    Inspect,
    ScaleFillBinned,
  } from "../../src/lib/index.js";

  const scope = { keys: "colorsteps-row-id" } as const;
  const rows = [
    { id: "a", x: 1, y: 4, score: 0 },
    { id: "b", x: 2, y: 2, score: 5 },
    { id: "c", x: 3, y: 3, score: 10 },
    { id: "d", x: 4, y: 1, score: 20 },
  ];
  const interaction = createPlotInteraction<string>({
    onchange: () => (transitions += 1),
  });
  let transitions = $state(0);
  let callbacksA = $state(0);
  let callbacksB = $state(0);
  let rendersA = $state(0);
  let rendersB = $state(0);
  const emphasized = $derived(interaction.emphasized(scope));
</script>

<div
  data-linked-colorsteps-state
  data-transitions={transitions}
  data-callbacks-a={callbacksA}
  data-callbacks-b={callbacksB}
  data-renders-a={rendersA}
  data-renders-b={rendersB}
  data-emphasized={emphasized.join(",")}
>
  <div data-plot-a>
    <GGPlot
      data={rows}
      aes={{ x: "x", y: "y", fill: "score" }}
      layers={[{ geom: "point" }]}
      key="id"
      {interaction}
      interactionScope={scope}
      width={360}
      height={260}
      ariaLabel="Linked colorsteps plot A"
      onlegendfocus={() => (callbacksA += 1)}
      onrender={() => (rendersA += 1)}
    >
      <Inspect mode="exact" />
      <GeomPoint size={4} />
      <ScaleFillBinned breaks={[0, 10, 20]} range={["#111111", "#eeeeee"]} />
      <GuideColorsteps channel="fill" focus />
    </GGPlot>
  </div>
  <div data-plot-b>
    <GGPlot
      data={rows}
      aes={{ x: "x", y: "y", fill: "score" }}
      layers={[{ geom: "point" }]}
      key="id"
      {interaction}
      interactionScope={scope}
      width={360}
      height={260}
      ariaLabel="Linked colorsteps plot B"
      onlegendfocus={() => (callbacksB += 1)}
      onrender={() => (rendersB += 1)}
    >
      <GeomPoint size={4} />
      <ScaleFillBinned breaks={[0, 10, 20]} range={["#111111", "#eeeeee"]} />
      <GuideColorsteps channel="fill" focus />
    </GGPlot>
  </div>
</div>
