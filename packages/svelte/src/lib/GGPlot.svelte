<script
  lang="ts"
  generics="Row extends Record<string, CellValue> = Record<string, CellValue>, Identity extends keyof Row | ((row: Row, index: number) => PropertyKey) = keyof Row"
>
  /**
   * <GGPlot> — the props-first Svelte adapter (plan: "Svelte adapter").
   *
   * Guaranteed API: `spec={...}` or `data`/`aes`/`layers` props. Declaration-
   * only children (<GeomPoint>/<GeomLine>) are OPTIONAL sugar; explicit
   * `layers` props win over children when both are present.
   *
   * Reactivity: spec assembly is $derived; model production runs in the plot
   * runtime with run-id gating; the committed scale
   * state lives in a NON-reactive box (never read-modify-write shared reactive
   * state across init/teardown — decision 0001, finding 3). That box is what
   * makes discrete colors value-stable across data changes AND across
   * brush-to-zoom respecs.
   *
   * M2 compositing (decision 0006): when any layer resolves to the canvas
   * backend, the plot root becomes an ordered list of full-size sibling
   * strata (SVG chrome-bottom, mark strata in svg/canvas, SVG chrome-top) —
   * document order = paint order, no z-index anywhere. Every stratum is
   * pointer-events: none; ONE transparent capture layer (last child) owns
   * all pointer events and resolves them through the semantic viewport, so
   * hover/tooltip/brush never care which stratum painted a mark. Hover,
   * tooltip, and the transient brush are pure overlays — the pipeline NEVER
   * re-runs for them. Brush-to-zoom is an intentional respec (explicit
   * continuous domains via scale inversion) with prevScales flowing, so
   * color assignments never shift. Double-click resets the zoom;
   * resetScales() (component export) also clears grow-mode scale state.
   *
   * Memory (plan: "Memory ownership"): the previous RenderModel is disposed
   * on commit ($effect cleanup — runs after the DOM has moved to the new
   * model) and the last one on unmount.
   *
   * Controller wiring lives in `plot-engine.svelte.ts` (construction /
   * effect-order contract documented there).
   */
  import type { CellValue } from "@ggts-sh/core";
  import { sceneLabel } from "@ggts-sh/core";
  import { exportPlotPng, exportPlotSvg } from "@ggts-sh/core/dom";
  import type { ExportPngOptions, ExportSvgOptions } from "@ggts-sh/core/dom";

  import type { ZoomDomains } from "./interaction/interaction.js";
  import { provideRegistry } from "./geoms/registry.svelte.js";
  import { createTooltipPresenceState } from "./inspection/tooltip-presence.svelte.js";
  import { shouldRenderInteractionLiveRegion } from "./legend/surface.js";
  import { resolveInteractionLiveText } from "./assembly/labels.js";
  import {
    isContainerWidthProp,
    isTooltipDocked,
    plotTooltipDomId,
    resolveCaptureAriaControls,
    resolveClearControlLayout,
  } from "./assembly/layout.js";
  import type { EnginePlotProps, GGPlotProps } from "./plot-props.js";
  import { widenPlotProps } from "./plot-props.js";
  import { createPlotEngine } from "./plot-engine.svelte.js";
  import CaptureSurface from "./surface/CaptureSurface.svelte";
  import LegendFilters from "./legend/LegendFilters.svelte";
  import LegendTargets from "./legend/LegendTargets.svelte";
  import MarkStrata from "./scene/MarkStrata.svelte";
  import SceneOverlays from "./scene/SceneOverlays.svelte";
  import StatusChrome from "./chrome/StatusChrome.svelte";
  import Tooltip from "./inspection/Tooltip.svelte";

  // Do not destructure $props — later destructure freezes values (#1040 / Claude).
  // Markup reads props.width / props.ariaLabel / props.children; engine gets a
  // lazy widened view (six PublicKey casts live in widenPlotProps).
  const props: GGPlotProps<Row, Identity> = $props();

  const registry = provideRegistry();
  let root = $state<HTMLDivElement | null>(null);
  let captureSurface = $state<HTMLDivElement | null>(null);
  let a11yTableOpen = $state(false);
  const plotId = $props.id();

  // Getter so construction does not snapshot $props (state_referenced_locally).
  // The widened proxy is memoized once; field access stays lazy on the source.
  let engineProps: EnginePlotProps | undefined;
  const engine = createPlotEngine({
    registry,
    plotId,
    root: () => root,
    captureSurface: () => captureSurface,
    get props() {
      return (engineProps ??= widenPlotProps(props));
    },
  });

  const {
    zoomState,
    legendFilterState,
    runtime,
    inspectionState,
    surfaceState,
    legendFocusState,
    intervalState,
    chromeState,
    announcer,
  } = engine;

  // Tooltip session/ghost/presence lives in its own factory (live inspection
  // getter; timer/rAF cleanup on unmount; SSR-safe). Call must stay here,
  // during component init, after the engine destructure.
  const presence = createTooltipPresenceState({
    getInspection: () => inspectionState.inspection,
  });
  /** Last pointer position in scene coordinates. A pinned tooltip keeps its own. */
  let pointer = $state.raw<Readonly<{ x: number; y: number }> | null>(null);
  function trackPointer(event: MouseEvent): void {
    if (root === null || inspectionState.inspection?.state === "pinned") return;
    pointer =
      runtime.model?.viewport.locate(
        event.clientX,
        event.clientY,
        root.getBoundingClientRect(),
      ) ?? null;
  }
  // `tooltip={false}` keeps crosshair guides and readouts but mounts no card.
  const tooltipEnabled = $derived(
    engine.interactionConfig.inspect?.tooltip !== false,
  );

  /**
   * Clear committed grow-mode scale state and any brush zoom so the next
   * render re-trains scales from the current data. Call after data changes
   * that drop categories whose reserved colors should not persist.
   */
  export function resetScales(): void {
    runtime.resetScales();
  }

  /** Replace one or both continuous zoom domains without disturbing the
   *  other channel. This is the controlled linking/programmatic-zoom path. */
  export function setZoom(domains: Partial<ZoomDomains>): void {
    zoomState.setZoomDomains(domains);
  }

  function exportInput() {
    const model = runtime.model;
    const spec = zoomState.effectiveSpec;
    if (root === null || model === null || spec === null) {
      throw new Error("Plot export requires a rendered plot.");
    }
    return {
      root,
      spec,
      width: model.scene.width,
      height: model.scene.height,
      prevScales: model.scales.state,
      rowFilters: legendFilterState.filters,
    };
  }

  /** Return a clean standalone SVG, optionally re-rendered at a new size. */
  export function exportSvg(options: ExportSvgOptions = {}): string {
    return exportPlotSvg(exportInput(), options);
  }

  /** Rasterize a clean standalone SVG at 2× unless scale is specified. */
  export function exportPng(options: ExportPngOptions = {}): Promise<Blob> {
    return exportPlotPng(exportInput(), options);
  }
</script>

<!-- Declaration-only children emit no markup. Render them outside and before
     the root so SSR registers every layer before root attributes read derived
     plot state; placing them inside the root is too late in Svelte's one-pass
     server evaluation even when they appear first in source order. -->
{@render props.children?.()}

<!-- The root div is the plot's stable mount point and carries the
     data-gg-ready readiness signal. Compositing (decision 0006): ordered
     full-size sibling strata, document order = paint order, no z-index;
     all strata inert; the capture layer (last child) owns pointer events. -->
<div
  bind:this={root}
  class="gg-plot-root"
  class:gg-container-width={isContainerWidthProp(props.width)}
  class:gg-with-legend-clear={engine.legendClearActive}
  class:gg-with-legend-filters={engine.filterableLegendEntries.length > 0}
  class:gg-with-docked-tooltip={tooltipEnabled &&
    isTooltipDocked({
      inspectionState: inspectionState.inspection?.state,
      widthPx: runtime.resolvedWidth,
    })}
  data-gg-ready={runtime.ready ? "true" : "false"}
  style={chromeState.rootStyle}
>
  {#if runtime.model !== null}
    {@const currentModel = runtime.model}
    <MarkStrata
      model={currentModel}
      strata={runtime.strata}
      ariaLabel={props.ariaLabel}
      markLabel={chromeState.markLabel}
      interactionMasks={engine.interactionMasks}
      {a11yTableOpen}
      onA11yToggle={() => (a11yTableOpen = !a11yTableOpen)}
      onPainted={runtime.notifyPainted}
    />
    <LegendTargets
      entries={engine.interactiveLegendEntries}
      previewIdentity={engine.legendPreviewIdentity}
      pressedIdentity={engine.effectiveLegendPressed}
      rovingIndex={legendFocusState.rovingIndex}
      sceneWidth={currentModel.scene.width}
      sceneHeight={currentModel.scene.height}
      clearLayout={resolveClearControlLayout({
        legendFocusEnabled: engine.legendFocusEnabled,
        pressedScale: engine.effectiveLegendPressed?.scale ?? null,
        legends: currentModel.scene.legends,
        sceneWidth: currentModel.scene.width,
        sceneHeight: currentModel.scene.height,
      })}
      onPreviewIndex={legendFocusState.onPreviewIndex}
      onPreviewClear={legendFocusState.onPreviewClear}
      onPointerDown={legendFocusState.onLegendPointerDown}
      onPointerUp={legendFocusState.onLegendPointerUp}
      onPointerCancel={legendFocusState.setTouchIndexCleared}
      onFocus={legendFocusState.onLegendFocus}
      onBlur={legendFocusState.onLegendBlur}
      onClick={legendFocusState.onLegendClick}
      onKeyDown={legendFocusState.onLegendKeydown}
      onClearPointerDown={legendFocusState.setClearPointerType}
      onClearPointerCancel={() => legendFocusState.setClearPointerType(null)}
      onClearClick={legendFocusState.clearLegendFromControl}
    />
    <LegendFilters
      controller={legendFilterState}
      entries={engine.filterableLegendEntries}
    />
    <SceneOverlays
      width={currentModel.scene.width}
      height={currentModel.scene.height}
      interactive={engine.interactive}
      surfaceInteractive={engine.surfaceInteractive}
      inspection={inspectionState.inspection}
      inspectionPanel={inspectionState.inspectionPanel}
      coordFlipped={engine.coordFlipped}
      crosshair={engine.interactionConfig.inspect?.crosshair}
      hoverChrome={engine.hoverChrome}
      hoverBoxWidth={engine.hoverBoxWidth}
      hoverBoxHeight={engine.hoverBoxHeight}
      hoverBoxAnchor={engine.hoverBoxAnchor}
      crosshairGapObstacles={engine.crosshairGapObstacles}
      selectedAnchors={engine.selectedAnchors}
      emphasizedAnchors={engine.emphasizedAnchors}
      brushRect={surfaceState.brushRect}
      activeTool={surfaceState.activeTool}
      areaAwaitingSecond={surfaceState.areaAwaitingSecond}
      committedInterval={intervalState.committedInterval}
    />
    {#if engine.surfaceInteractive}
      <!-- Order (document = paint): overlay → capture → status chrome. The floating
           Tooltip is in the browser top layer (decision 0006). -->
      <CaptureSurface
        bind:element={captureSurface}
        {plotId}
        activeTool={surfaceState.activeTool}
        ariaLabel={props.ariaLabel ??
          engine.assembled?.labs?.title ??
          sceneLabel(currentModel.scene)}
        ariaControls={tooltipEnabled
          ? resolveCaptureAriaControls({
              inspectionState: inspectionState.inspection?.state,
              contentMode: engine.interactionConfig.inspect?.contentMode,
              plotId,
            })
          : undefined}
        onFocus={() => {
          if (inspectionState.inspection === null) inspectionState.navigate(1);
          presence.queueSync();
        }}
        onBlur={(event) => {
          presence.markExplicitClose();
          surfaceState.onSurfaceBlur(event);
          presence.queueSync();
        }}
        onPointerMove={(event) => {
          presence.setPointerOnCapture(true);
          surfaceState.onPointerMove(event);
          trackPointer(event);
          presence.queueSync();
        }}
        onPointerLeave={() => {
          presence.setPointerOnCapture(false);
          surfaceState.onPointerLeave();
          queueMicrotask(presence.queueSync);
        }}
        onPointerDown={(event) => {
          surfaceState.onPointerDown(event);
          presence.queueSync();
        }}
        onPointerUp={(event) => {
          surfaceState.onPointerUp(event);
          presence.queueSync();
        }}
        onPointerCancel={() => {
          surfaceState.onPointerCancel();
          presence.queueSync();
        }}
        onLostPointerCapture={() => {
          surfaceState.onLostPointerCapture();
          presence.queueSync();
        }}
        onClick={(event) => {
          surfaceState.onCaptureClick(event);
          trackPointer(event);
          presence.queueSync();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") presence.markExplicitClose();
          surfaceState.onSurfaceKeyDown(event);
          presence.queueSync();
        }}
        onDblClick={zoomState.onDblClick}
      />
      {#if inspectionState.inspection !== null && tooltipEnabled}
        {@const currentInspection = inspectionState.inspection}
        <Tooltip
          id={plotTooltipDomId(plotId)}
          inspection={currentInspection}
          width={currentModel.scene.width}
          height={currentModel.scene.height}
          {pointer}
          content={engine.interactionConfig.inspect?.content}
          interactive={engine.interactionConfig.inspect?.contentMode ===
            "interactive"}
          docked={isTooltipDocked({
            inspectionState: currentInspection.state,
            widthPx: runtime.resolvedWidth,
          })}
          motion={!presence.sessionActive() && !presence.reducedMotion()
            ? "enter"
            : "none"}
          labs={engine.assembled?.labs ?? null}
          fontSizePx={currentModel.scene.theme.fontSize}
          pin={surfaceState.activeTool === "inspect" &&
            (engine.interactionConfig.inspect?.pin ?? true)}
          tooltipBorder={currentModel.scene.theme.tooltipBorder}
          axisFormatters={currentModel.axisFormatters}
          tooltipTotal={engine.interactionConfig.inspect?.tooltipTotal ??
            "auto"}
          onenter={() => (engine.tooltipHovered = true)}
          onleave={() => {
            engine.tooltipHovered = false;
            if (inspectionState.inspection?.state !== "pinned")
              inspectionState.setInspection(null, "pointer");
            presence.queueSync();
          }}
          onclose={(source) => {
            presence.markExplicitClose();
            inspectionState.closeInspection(source, true);
            presence.queueSync();
          }}
        />
      {/if}
      {#if presence.ghost !== null && tooltipEnabled}
        {@const ghostGenerationAtMount = presence.ghostEpoch}
        <Tooltip
          inspection={presence.ghost}
          width={currentModel.scene.width}
          height={currentModel.scene.height}
          {pointer}
          content={engine.interactionConfig.inspect?.content}
          docked={isTooltipDocked({
            inspectionState: presence.ghost.state,
            widthPx: runtime.resolvedWidth,
          })}
          motion="exit"
          labs={engine.assembled?.labs ?? null}
          fontSizePx={currentModel.scene.theme.fontSize}
          pin={surfaceState.activeTool === "inspect" &&
            (engine.interactionConfig.inspect?.pin ?? true)}
          tooltipBorder={currentModel.scene.theme.tooltipBorder}
          axisFormatters={currentModel.axisFormatters}
          tooltipTotal={engine.interactionConfig.inspect?.tooltipTotal ??
            "auto"}
          onexited={() => presence.clearGhost(ghostGenerationAtMount)}
        />
      {/if}
    {/if}
    <!-- Status chrome after capture/tooltip; ids stay plot-scoped for
         aria-describedby. Parent reduced-motion rule does not match child
         nodes (chrome has no transitions — intentional no-op). -->
    <StatusChrome
      {plotId}
      showInstructions={engine.surfaceInteractive}
      description={surfaceState.surfaceDescription}
      activeDatumLabel={chromeState.datumLabel(
        inspectionState.inspection?.focus.row ?? null,
      )}
      showAreaInstruction={engine.surfaceInteractive &&
        surfaceState.areaAwaitingSecond}
      showLiveRegion={shouldRenderInteractionLiveRegion({
        surfaceInteractive: engine.surfaceInteractive,
        legendFocusEnabled: engine.legendFocusEnabled,
        legendFilterEnabled: legendFilterState.options !== null,
      })}
      liveText={resolveInteractionLiveText({
        announcement: announcer.text,
        model: currentModel,
        inspection: inspectionState.inspection,
      })}
      emptyPlot={chromeState.emptyPlot}
      capabilityStatus={chromeState.capabilityStatus}
    />
  {/if}
</div>

<style>
  .gg-plot-root {
    position: relative;
    display: inline-block;
    line-height: 0;
    max-width: 100%;
    container: gg-plot / inline-size;
  }

  .gg-container-width {
    display: block;
    width: 100%;
  }

  /* Clear sits top-right inside the scene (absolute) — no layout margin.
     Filters still need a bottom row when present. */
  .gg-with-legend-filters {
    margin-bottom: 58px;
  }

  .gg-with-docked-tooltip {
    margin-bottom: 260px;
  }

  /* Strata: full-size positioned siblings; document order = paint order
     (no z-index anywhere — decision 0006). All inert; the capture layer
     owns pointer events. Parent-owned so extracted overlay SVGs with
     class gg-stratum stay absolutely positioned. */
  .gg-plot-root :global(.gg-stratum) {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  @media (prefers-reduced-motion: reduce) {
    /* :global so the policy reaches extracted child components (mark strata,
       capture surface, status chrome) whose nodes are outside this scope. */
    .gg-plot-root :global(*) {
      scroll-behavior: auto;
      transition: none !important;
      animation: none !important;
    }
  }
</style>
