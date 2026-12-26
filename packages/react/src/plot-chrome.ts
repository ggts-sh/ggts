const CHROME_STYLE_ID = "gg-react-plot-chrome";

const REACT_PLOT_CHROME_CSS = `
.gg-tooltip {
  position: fixed;
  inset: auto;
  margin: 0;
  pointer-events: none;
  background: var(--gg-tooltipPaper, var(--gg-tooltip-background, var(--gg-theme-tooltipPaper, var(--gg-paper, #fff))));
  color: var(--gg-tooltipInk, var(--gg-tooltip-foreground, var(--gg-theme-tooltipInk, var(--gg-ink, #1f2328))));
  border: 1px solid var(--gg-tooltipBorder, var(--gg-tooltip-border, var(--gg-theme-tooltipBorder, var(--gg-grid, #b8b8b8))));
  border-radius: var(--gg-tooltip-radius, 3px);
  padding: 8px 10px;
  font-family: var(--gg-font-family, inherit);
  font-size: 12.5px;
  line-height: 1.4;
  width: max-content;
  max-width: min(280px, calc(100vw - 16px));
  max-height: min(320px, calc(100vh - 16px));
  box-sizing: border-box;
  overflow: auto;
  overflow-wrap: anywhere;
  box-shadow: var(--gg-tooltip-shadow, none);
  user-select: text;
}
.gg-tooltip.gg-tooltip-interactive.gg-tooltip-pinned {
  pointer-events: auto;
}
.gg-tooltip-members {
  display: grid;
  gap: 6px;
}
.gg-tooltip dl {
  margin: 0;
  display: grid;
  grid-template-columns: auto auto;
  gap: 0 10px;
}
.gg-tooltip dt {
  font-weight: 600;
}
.gg-tooltip dd {
  margin: 0;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.gg-tooltip-focus {
  font-weight: 600;
}
.gg-tooltip-total {
  border-top: 1px solid color-mix(in srgb, currentColor 18%, transparent);
  padding-top: 4px;
  margin-top: 2px;
}
.gg-tooltip-total-top {
  border-top: none;
  padding-top: 0;
  margin-top: 0;
  border-bottom: 1px solid color-mix(in srgb, currentColor 18%, transparent);
  padding-bottom: 4px;
  margin-bottom: 2px;
}
.gg-tooltip-axis {
  margin-bottom: 6px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.gg-tooltip-more {
  margin: 7px 0 0;
  color: color-mix(in srgb, currentColor 72%, var(--gg-tooltipPaper, var(--gg-tooltip-background, var(--gg-theme-tooltipPaper, var(--gg-paper, #fff)))));
  font-size: 10px;
}
.gg-legend-chrome {
  position: absolute;
  inset: 0;
  pointer-events: none;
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
  border-color: var(--gg-interactionInk, var(--gg-theme-interactionInk, currentColor));
  background: color-mix(in srgb, currentColor 7%, transparent);
}
.gg-legend-target:focus-visible {
  outline: 2px solid var(--gg-focusRing, var(--gg-theme-focusRing, Highlight));
  outline-offset: -2px;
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
.gg-legend-clear {
  position: absolute;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  min-height: 24px;
  height: 24px;
  margin: 0;
  border: 1px solid var(--gg-tooltipBorder, var(--gg-theme-tooltipBorder, currentColor));
  border-radius: 0.2rem;
  padding: 0 0.4rem;
  background: var(--gg-tooltipPaper, var(--gg-tooltip-background, var(--gg-theme-tooltipPaper, var(--gg-paper, #fff))));
  color: var(--gg-tooltipInk, var(--gg-tooltip-foreground, var(--gg-theme-tooltipInk, var(--gg-ink, #1f2328))));
  font: 600 0.75rem/1 var(--gg-font-family, system-ui, sans-serif);
  letter-spacing: -0.01em;
  white-space: nowrap;
  pointer-events: auto;
  cursor: pointer;
  opacity: 1;
  transition: opacity 180ms ease;
}
@media (prefers-reduced-motion: reduce) {
  .gg-legend-clear {
    transition: none;
  }
}
.gg-legend-clear-faded {
  opacity: 0;
  pointer-events: none;
}
.gg-legend-clear:hover {
  background: color-mix(
    in srgb,
    var(--gg-tooltipInk, var(--gg-theme-tooltipInk, var(--gg-ink, #1f2328))) 6%,
    var(--gg-tooltipPaper, var(--gg-theme-tooltipPaper, var(--gg-paper, #fff)))
  );
}
.gg-legend-clear:focus-visible {
  outline: 2px solid var(--gg-focusRing, var(--gg-theme-focusRing, Highlight));
  outline-offset: 2px;
}
.gg-legend-filters {
  display: flex;
  min-height: 44px;
  max-width: calc(100% - 8px);
  margin: 4px 0 0 4px;
  padding: 0;
  border: 0;
  gap: 4px;
  align-items: center;
  overflow-x: auto;
  color: var(--gg-ink, var(--gg-theme-ink, currentColor));
  font: 11px/1.2 var(--gg-font-family, sans-serif);
  pointer-events: auto;
}
.gg-legend-filters legend {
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
.gg-legend-filters label,
.gg-legend-filters button {
  display: inline-flex;
  min-height: 44px;
  margin: 0;
  padding: 0 8px;
  align-items: center;
  gap: 5px;
  border: 1px solid var(--gg-tooltipBorder, var(--gg-theme-tooltipBorder, currentColor));
  border-radius: 3px;
  background: var(--gg-tooltipPaper, var(--gg-tooltip-background, var(--gg-theme-tooltipPaper, var(--gg-paper, #fff))));
  color: var(--gg-tooltipInk, var(--gg-tooltip-foreground, var(--gg-theme-tooltipInk, var(--gg-ink, #1f2328))));
  font: inherit;
  white-space: nowrap;
}
.gg-legend-filters button {
  min-width: 44px;
  justify-content: center;
}
.gg-legend-filters input {
  width: 18px;
  height: 18px;
  margin: 0;
}
.gg-legend-filters label:has(:focus-visible),
.gg-legend-filters button:focus-visible {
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
  .gg-legend-clear,
  .gg-legend-filters label,
  .gg-legend-filters button {
    border-color: ButtonText;
    background: Canvas;
    color: CanvasText;
  }
}
`;

export function ensureReactPlotChrome(): void {
  if (typeof document === "undefined") return;
  if (document.querySelector(`#${CHROME_STYLE_ID}`) !== null) return;
  const style = document.createElement("style");
  style.id = CHROME_STYLE_ID;
  style.textContent = REACT_PLOT_CHROME_CSS;
  document.head.append(style);
}
