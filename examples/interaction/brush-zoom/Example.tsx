"use client";

import { useState, useSyncExternalStore } from "react";
import {
  createPlotInteraction,
  GGPlot,
  GeomPoint,
  Inspect,
  Labs,
  ThemeLight,
  type InteractionTool,
} from "@ggts-sh/react";
import { palmerPenguins } from "@ggts-sh/core/data";

const scope = {
  keys: "brush-zoom-penguins",
  intervals: "brush-zoom-intervals",
  x: "brush-zoom-x",
  y: "brush-zoom-y",
} as const;

export default function SelectAndZoom() {
  const [interaction] = useState(() => createPlotInteraction<string>());
  useSyncExternalStore(
    (listener) => interaction.subscribe(listener),
    () => interaction.revision,
    () => 0,
  );
  const [activeTool, setActiveTool] = useState<InteractionTool>("select-area");
  const [selection, setSelection] = useState("Drag a rectangle to select an interval.");
  const [zoom, setZoom] = useState("Switch to Zoom area to rescale, then Reset zoom.");
  const hasIntervals = interaction.intervals(scope).length > 0;
  const hasZoom = interaction.zoom(scope) !== null;

  return (
    <div>
      <div
        role="group"
        aria-label="Demo interaction mode"
        style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}
      >
        {(
          [
            ["select-area", "Select area"],
            ["zoom-area", "Zoom area"],
            ["inspect", "Inspect"],
          ] as const
        ).map(([tool, label]) => (
          <button
            key={tool}
            type="button"
            style={{ minHeight: 44 }}
            aria-pressed={activeTool === tool}
            onClick={() => {
              setActiveTool(tool);
            }}
          >
            {label}
          </button>
        ))}
        {hasIntervals && (
          <button
            type="button"
            style={{ minHeight: 44 }}
            onClick={() => {
              interaction.clearIntervals({ scope, source: "pointer" });
              setSelection("Selection cleared.");
            }}
          >
            Clear selection
          </button>
        )}
        {hasZoom && (
          <button
            type="button"
            style={{ minHeight: 44 }}
            onClick={() => {
              interaction.resetZoom({ scope, source: "pointer" });
              setZoom("Zoom reset.");
            }}
          >
            Reset zoom
          </button>
        )}
      </div>
      <GGPlot
        data={palmerPenguins}
        aes={{ x: "billLengthMm", y: "bodyMassG", color: "species" }}
        identity="id"
        select={{ type: "interval", mode: "xy", persistent: true }}
        zoom={{ mode: "xy" }}
        tool={activeTool}
        interaction={interaction}
        interactionScope={scope}
        height={400}
        ariaLabel="Select an interval or zoom through penguin measurements"
        onselect={(event) => {
          if (event.mode === "point") return;
          setSelection(
            event.phase === "clear"
              ? "Selection cleared."
              : `${event.keys.length} penguins selected (${event.source}).`,
          );
        }}
        onzoom={(event) => {
          setZoom(
            event.phase === "clear"
              ? "Zoom reset."
              : `Zoom applied (${event.source}). Use Reset zoom or double-click to restore the view.`,
          );
        }}
      >
        <GeomPoint size={3} alpha={0.8} />
        <ThemeLight />
        <Labs
          title="Select an interval or brush to zoom"
          x="Bill length (mm)"
          y="Body mass (g)"
          color="Species"
        />
        <Inspect mode="xy" pin identity="id" />
      </GGPlot>
      <p>
        <strong>Selection:</strong> {selection}
      </p>
      <p>
        <strong>Zoom:</strong> {zoom}
      </p>
    </div>
  );
}
