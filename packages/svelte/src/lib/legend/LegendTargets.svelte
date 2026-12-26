<script lang="ts">
  /**
   * Interactive legend hit targets + clear control for GGPlot.
   * Uses pure target geometry and labels from `@ggts-sh/core/interaction` with
   * zero z-index declarations (document order after CaptureSurface per ADR-0006).
   */
  import {
    CLEAR_HIDE_DELAY_MS,
    legendTargetAriaLabel,
    resolveLegendTargetRect,
    sameLegendEntryIdentity,
    shouldRevealClearControl,
    type ClearControlLayout,
    type InteractiveLegendEntry,
    type LegendEntryIdentity,
  } from "@ggts-sh/core/interaction";

  const {
    entries,
    previewIdentity = null,
    pressedIdentity = null,
    rovingIndex = 0,
    sceneWidth: _sceneWidth,
    sceneHeight: _sceneHeight,
    clearLayout = null,
    onPreviewIndex,
    onPreviewClear,
    onPointerDown,
    onPointerUp,
    onPointerCancel,
    onFocus,
    onBlur,
    onClick,
    onKeyDown,
    onClearPointerDown,
    onClearPointerCancel,
    onClearClick,
  }: {
    entries: readonly InteractiveLegendEntry[];
    previewIdentity?: LegendEntryIdentity | null;
    pressedIdentity?: LegendEntryIdentity | null;
    rovingIndex?: number;
    sceneWidth: number;
    sceneHeight: number;
    clearLayout?: ClearControlLayout | null;
    onPreviewIndex: (index: number) => void;
    onPreviewClear: () => void;
    onPointerDown: (event: PointerEvent, index: number) => void;
    onPointerUp: (event: PointerEvent, index: number) => void;
    onPointerCancel: () => void;
    onFocus: (index: number) => void;
    onBlur: (event: FocusEvent) => void;
    onClick: (event: MouseEvent, index: number) => void;
    onKeyDown: (event: KeyboardEvent, index: number) => void;
    onClearPointerDown: (pointerType: string) => void;
    onClearPointerCancel: () => void;
    onClearClick: (event: MouseEvent) => void;
  } = $props();

  let chromeActive = $state(false);
  let hideElapsed = $state(false);
  let hideTimer: ReturnType<typeof setTimeout> | null = null;

  const clearVisible = $derived(
    shouldRevealClearControl({
      pressed: clearLayout !== null,
      chromeActive,
      hideElapsed,
    }),
  );

  function clearHideTimer(): void {
    if (hideTimer === null) return;
    clearTimeout(hideTimer);
    hideTimer = null;
  }

  function pinChrome(): void {
    clearHideTimer();
    chromeActive = true;
    hideElapsed = false;
  }

  function startHideTimer(): void {
    clearHideTimer();
    hideTimer = setTimeout(() => {
      hideElapsed = true;
      hideTimer = null;
    }, CLEAR_HIDE_DELAY_MS);
  }

  function scheduleHide(): void {
    chromeActive = false;
    startHideTimer();
  }

  function stillInsideChrome(
    current: EventTarget | null,
    next: EventTarget | null,
  ): boolean {
    return (
      current instanceof Element &&
      next instanceof Node &&
      current.closest(".gg-legend-chrome")?.contains(next) === true
    );
  }

  function onChromeChildPointerLeave(event: PointerEvent): void {
    if (stillInsideChrome(event.currentTarget, event.relatedTarget)) return;
    scheduleHide();
  }

  function onChromeFocusOut(event: FocusEvent): void {
    if (stillInsideChrome(event.currentTarget, event.relatedTarget)) return;
    scheduleHide();
  }

  // Derive boolean so the hide-timer $effect only re-runs on pressed transitions,
  // not on every clearLayout coordinate update.
  const clearPressed = $derived(clearLayout !== null);

  $effect(() => {
    if (!clearPressed || chromeActive) {
      clearHideTimer();
      hideElapsed = false;
      return;
    }
    startHideTimer();
    return clearHideTimer;
  });
</script>

{#if entries.length > 0 || clearLayout !== null}
  <div
    class="gg-legend-chrome"
    role="presentation"
    onfocusin={pinChrome}
    onfocusout={onChromeFocusOut}
  >
    {#if entries.length > 0}
      <div
        class="gg-legend-targets"
        role="group"
        aria-label="Interactive legends"
      >
        {#each entries as target, index (`${target.identity.scale}:${target.identity.entryIndex}`)}
          {@const rect = resolveLegendTargetRect(entries, index)}
          <button
            type="button"
            class="gg-legend-target"
            class:gg-legend-target-active={sameLegendEntryIdentity(
              previewIdentity,
              target.identity,
            )}
            aria-label={legendTargetAriaLabel(target)}
            aria-pressed={sameLegendEntryIdentity(
              pressedIdentity,
              target.identity,
            )}
            tabindex={index === rovingIndex ? 0 : -1}
            data-gg-legend-target
            data-index={index}
            style:left={`${rect.left}px`}
            style:top={`${rect.top}px`}
            style:width={`${rect.width}px`}
            style:height={`${rect.height}px`}
            onpointerenter={(event) => {
              pinChrome();
              if (event.pointerType !== "touch") onPreviewIndex(index);
            }}
            onpointerleave={(event) => {
              onPreviewClear();
              onChromeChildPointerLeave(event);
            }}
            onpointerdown={(event) => onPointerDown(event, index)}
            onpointerup={(event) => onPointerUp(event, index)}
            onpointercancel={() => onPointerCancel()}
            onfocus={() => onFocus(index)}
            onblur={onBlur}
            onclick={(event) => onClick(event, index)}
            onkeydown={(event) => onKeyDown(event, index)}
          >
            <span class="gg-legend-target-label">{target.entry.label}</span>
          </button>
        {/each}
      </div>
    {/if}
    {#if clearLayout !== null}
      <button
        type="button"
        class="gg-legend-clear"
        class:gg-legend-clear-faded={!clearVisible}
        aria-label="Clear legend focus"
        aria-hidden={!clearVisible ? true : undefined}
        tabindex={clearVisible ? 0 : -1}
        style:left={`${clearLayout.left}px`}
        style:top={`${clearLayout.top}px`}
        onpointerenter={pinChrome}
        onpointerleave={onChromeChildPointerLeave}
        onpointerdown={(event) => onClearPointerDown(event.pointerType)}
        onpointercancel={() => onClearPointerCancel()}
        onclick={(event) => onClearClick(event)}>Clear</button
      >
    {/if}
  </div>
{/if}

<style>
  .gg-legend-chrome {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .gg-legend-clear {
    position: absolute;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 24px;
    min-height: 24px;
    height: 24px;
    margin: 0;
    border: 1px solid
      var(--gg-tooltipBorder, var(--gg-theme-tooltipBorder, currentColor));
    border-radius: 0.2rem;
    padding: 0 0.4rem;
    background: var(
      --gg-tooltipPaper,
      var(
        --gg-tooltip-background,
        var(--gg-theme-tooltipPaper, var(--gg-paper, #fff))
      )
    );
    color: var(
      --gg-tooltipInk,
      var(
        --gg-tooltip-foreground,
        var(--gg-theme-tooltipInk, var(--gg-ink, #1f2328))
      )
    );
    font: 600 0.75rem/1 var(--gg-font-family, system-ui, sans-serif);
    letter-spacing: -0.01em;
    white-space: nowrap;
    pointer-events: auto;
    cursor: pointer;
    opacity: 1;
    transition: opacity 180ms ease;
  }

  .gg-legend-clear-faded {
    opacity: 0;
    pointer-events: none;
  }

  .gg-legend-clear:hover {
    background: color-mix(
      in srgb,
      var(--gg-tooltipInk, var(--gg-theme-tooltipInk, var(--gg-ink, #1f2328)))
        6%,
      var(
        --gg-tooltipPaper,
        var(--gg-theme-tooltipPaper, var(--gg-paper, #fff))
      )
    );
  }

  .gg-legend-targets {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .gg-legend-target {
    position: absolute;
    min-width: 24px;
    min-height: 24px;
    margin: 0;
    border: 1px solid transparent;
    border-radius: 3px;
    padding: 0;
    background: transparent;
    color: transparent;
    pointer-events: auto;
    touch-action: manipulation;
  }

  .gg-legend-target:hover,
  .gg-legend-target-active,
  .gg-legend-target[aria-pressed="true"] {
    border-color: var(
      --gg-interactionInk,
      var(--gg-theme-interactionInk, currentColor)
    );
    background: color-mix(in srgb, currentColor 7%, transparent);
  }

  .gg-legend-target:focus-visible {
    outline: 2px solid var(--gg-focusRing, var(--gg-theme-focusRing, Highlight));
    outline-offset: -2px;
  }

  .gg-legend-clear:focus-visible {
    outline: 2px solid var(--gg-focusRing, var(--gg-theme-focusRing, Highlight));
    outline-offset: 2px;
  }

  @media (forced-colors: active) {
    .gg-legend-target:hover,
    .gg-legend-target-active,
    .gg-legend-target[aria-pressed="true"] {
      border-color: Highlight;
      background: Canvas;
    }

    .gg-legend-clear {
      border-color: ButtonText;
      background: Canvas;
      color: CanvasText;
    }
  }

  .gg-legend-target-label {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }
</style>
