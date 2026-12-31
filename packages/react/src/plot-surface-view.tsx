import { isContainerWidthProp } from "@ggts-sh/compose/internal";
import { shouldRenderInteractionLiveRegion, themeTokensToCssVars } from "@ggts-sh/core/interaction";
import {
  CanvasAccessibility,
  InspectTooltip,
  tooltipOptions,
  visuallyHidden,
} from "./plot-accessibility.js";
import { ReactLegendChrome } from "./plot-legend-chrome.js";
import { PlotOverlay } from "./plot-overlay.js";
import type { PlotSurfaceState } from "./plot-surface-state.js";

function shouldShowLegendChrome(
  model: PlotSurfaceState["model"],
  legends: PlotSurfaceState["legends"],
): boolean {
  if (model === null) return false;
  return (
    legends.focusEntries.length > 0 || (legends.focusEnabled && legends.pressedIdentity !== null)
  );
}

export function PlotSurfaceView({ state }: { state: PlotSurfaceState }) {
  const {
    ready,
    props,
    config,
    interactions,
    legends,
    onZoom,
    root,
    capture,
    stack,
    model,
    height,
    initialHTML,
    selectedAnchors,
    emphasizedAnchors,
    rectangles,
    assembled,
    interactive,
    plotId,
    label,
    liveText,
    canvasBatches,
  } = state;
  const containerWidth = isContainerWidthProp(props.width);
  return (
    <div>
      <div
        ref={root}
        className={`gg-plot-root${containerWidth ? " gg-container-width" : ""}`}
        data-gg-ready={ready ? "true" : "false"}
        style={{
          position: "relative",
          width: containerWidth ? "100%" : props.width,
          height,
          ...(model === null ? {} : themeTokensToCssVars(model.scene.theme)),
        }}
      >
        <div
          ref={stack}
          className="gg-stratum-stack"
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          suppressHydrationWarning
          dangerouslySetInnerHTML={initialHTML}
        />
        {model !== null && (
          <PlotOverlay
            model={model}
            inspection={interactions.inspection}
            seed={interactions.seed}
            selectedAnchors={selectedAnchors}
            emphasizedAnchors={emphasizedAnchors}
            rectangles={rectangles}
            flipped={assembled?.coord?.type === "flip"}
            crosshair={config.inspect?.crosshair}
          />
        )}
        {interactive && (
          <div
            ref={capture}
            className="gg-capture"
            role="group"
            tabIndex={0}
            aria-label={label}
            aria-describedby={`${plotId}-description ${plotId}-active`}
            aria-controls={
              tooltipOptions(config.inspect) !== null && interactions.inspection !== null
                ? `${plotId}-tooltip`
                : undefined
            }
            style={{
              position: "absolute",
              inset: 0,
              touchAction: interactions.activeTool.endsWith("-area") ? "none" : "pan-y pinch-zoom",
              cursor: interactions.activeTool.endsWith("-area") ? "crosshair" : "auto",
            }}
            onPointerDown={interactions.onPointerDown}
            onPointerMove={interactions.onPointerMove}
            onPointerUp={interactions.onPointerUp}
            onPointerCancel={interactions.onPointerCancel}
            onLostPointerCapture={interactions.onLostPointerCapture}
            onPointerLeave={interactions.onPointerLeave}
            onFocus={interactions.onFocus}
            onBlur={interactions.onBlur}
            onKeyDown={interactions.onKeyDown}
            onDoubleClick={() => {
              if (config.zoom !== null) onZoom(null, "pointer");
            }}
          />
        )}
        {shouldShowLegendChrome(model, legends) && (
          <ReactLegendChrome
            model={model!}
            focusEnabled={legends.focusEnabled}
            entries={legends.focusEntries}
            previewIdentity={legends.previewIdentity}
            pressedIdentity={legends.pressedIdentity}
            rovingIndex={legends.rovingIndex}
            onPreviewIndex={legends.onPreviewIndex}
            onPreviewClear={legends.onPreviewClear}
            onPointerDown={legends.onPointerDown}
            onPointerUp={legends.onPointerUp}
            onPointerCancel={legends.onPointerCancel}
            onFocus={legends.onFocus}
            onBlur={legends.onBlur}
            onClick={legends.onClick}
            onKeyDown={legends.onKeyDown}
            onClearPointerDown={legends.onClearPointerDown}
            onClearPointerCancel={legends.onClearPointerCancel}
            onClearClick={legends.onClearClick}
          />
        )}
        <InspectTooltip
          model={model}
          assembled={assembled}
          inspect={config.inspect}
          inspection={interactions.inspection}
          pointer={interactions.pointer}
          plotId={plotId}
          onClose={interactions.closeInspection}
          onEnter={interactions.onTooltipEnter}
          onLeave={interactions.onTooltipLeave}
        />
        {interactive && (
          <>
            <p id={`${plotId}-description`} style={visuallyHidden}>
              Use arrow keys to explore data. Enter pins inspection or selects a point. For area
              tools, Enter starts and finishes a selection; arrow keys move its boundary. Escape
              cancels. Delete clears selection.
            </p>
            <p id={`${plotId}-active`} style={visuallyHidden}>
              {liveText}
            </p>
          </>
        )}
        {shouldRenderInteractionLiveRegion(
          interactive,
          legends.focusEnabled,
          legends.filterEnabled,
        ) && (
          <div role="status" aria-live="polite" aria-atomic="true" style={visuallyHidden}>
            {liveText}
          </div>
        )}
      </div>
      {legends.controls}
      {model !== null && canvasBatches.length > 0 && (
        <CanvasAccessibility model={model} batches={canvasBatches} label={label} />
      )}
    </div>
  );
}
