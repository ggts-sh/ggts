<script lang="ts">
  import {
    createPlotInteraction,
    GeomPoint,
    GGPlot,
    Inspect,
    Labs,
    ThemeLight,
    type InteractionTool,
  } from "@ggts-sh/svelte";

  import { field } from "./data.js";

  const scope = {
    keys: "brush-zoom-penguins",
    intervals: "brush-zoom-intervals",
    x: "brush-zoom-x",
    y: "brush-zoom-y",
  } as const;
  const interaction = createPlotInteraction<number>();

  function initialDemoTool(): InteractionTool {
    if (typeof window === "undefined") return "select-area";
    const param = new URLSearchParams(window.location.search).get("tool");
    if (
      param === "inspect" ||
      param === "select-area" ||
      param === "zoom-area"
    ) {
      return param;
    }
    return "select-area";
  }

  let activeTool = $state<InteractionTool>(initialDemoTool());
  let selectionStatus = $state("Drag a rectangle to select an interval.");
  let zoomStatus = $state(
    "Switch to Zoom area to rescale, then double-click or Reset zoom.",
  );

  const hasIntervals = $derived(interaction.intervals(scope).length > 0);
  const hasZoom = $derived(interaction.zoom(scope) !== null);
</script>

<!-- Host controls bind `tool` and `createPlotInteraction` — GGPlot does not
     inject a built-in tool rail. A finished zoom drag inverts the rect
     through trained scales into explicit continuous domains; prevScales keep
     group colors fixed. Double-click resets zoom; Delete clears selection. -->
<div class="brush-zoom-demo">
  <div
    class="mode-controls gg-demo-chrome"
    role="group"
    aria-label="Demo interaction mode"
  >
    {#each [["select-area", "Select area"], ["zoom-area", "Zoom area"], ["inspect", "Inspect"]] as const as [tool, label] (tool)}
      <button
        type="button"
        aria-pressed={activeTool === tool}
        onclick={() => (activeTool = tool)}>{label}</button
      >
    {/each}
    {#if hasIntervals}
      <button
        type="button"
        onclick={() => {
          interaction.clearIntervals({ scope, source: "pointer" });
          selectionStatus = "Selection cleared.";
        }}>Clear selection</button
      >
    {/if}
    {#if hasZoom}
      <button
        type="button"
        onclick={() => {
          interaction.resetZoom({ scope, source: "pointer" });
          zoomStatus = "Zoom reset.";
        }}>Reset zoom</button
      >
    {/if}
  </div>

  <GGPlot
    data={field}
    aes={{ x: "bill", y: "mass", color: "species" }}
    select={{ type: "interval", mode: "xy", persistent: true }}
    zoom={{ mode: "xy" }}
    tool={activeTool}
    {interaction}
    interactionScope={scope}
    onselect={(event) => {
      if (event.mode !== "point") {
        selectionStatus =
          event.phase === "clear"
            ? "Selection cleared."
            : `${event.phase}: ${String(event.keys.length)} keyed rows, ${String(event.lineageCount)} marks`;
      }
    }}
    onzoom={(event) => {
      zoomStatus =
        event.phase === "clear"
          ? "Zoom reset."
          : `Zoomed to x ${event.domains?.x?.map((value) => value.toFixed(2)).join("–") ?? "all"}, y ${event.domains?.y?.map((value) => value.toFixed(2)).join("–") ?? "all"}.`;
    }}
    width="container"
    height={400}
  >
    <GeomPoint size={2.5} alpha={0.8} />
    <ThemeLight />
    <Labs
      title="Select an interval or brush to zoom"
      x="x"
      y="y"
      color="Group"
    />
    <Inspect />
  </GGPlot>

  <!-- Visual callback evidence only. GGPlot owns the single concise live region. -->
  <div class="event-status gg-demo-chrome">
    <p><strong>Selection:</strong> {selectionStatus}</p>
    <p><strong>Zoom:</strong> {zoomStatus}</p>
  </div>
</div>

<style>
  .brush-zoom-demo {
    display: grid;
    gap: 0.6rem;
  }

  .mode-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }

  .mode-controls button {
    min-height: 44px;
    padding: 0.4rem 0.75rem;
    border: 1px solid color-mix(in srgb, var(--fg, #1f2328) 26%, transparent);
    border-radius: 0.4rem;
    background: var(--surface, #f6f8fa);
    color: var(--fg, #1f2328);
    font: 600 0.84rem/1.2 var(--gg-font-family, system-ui, sans-serif);
    cursor: pointer;
  }

  .mode-controls button[aria-pressed="true"] {
    border-color: var(--accent, #4269d0);
    background: color-mix(
      in srgb,
      var(--accent, #4269d0) 14%,
      var(--surface, #f6f8fa)
    );
  }

  .mode-controls button:focus-visible {
    outline: 2px solid var(--accent, #4269d0);
    outline-offset: 2px;
  }

  .event-status {
    max-width: 640px;
    color: var(--muted, #59636e);
    font: 0.82rem/1.4 var(--gg-font-family, system-ui, sans-serif);
  }

  .event-status p {
    margin: 0.15rem 0;
  }
</style>
