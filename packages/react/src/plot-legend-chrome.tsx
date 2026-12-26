import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import type { RenderModel } from "@ggts-sh/core";
import {
  CLEAR_HIDE_DELAY_MS,
  legendTargetAriaLabel,
  resolveClearControlLayout,
  resolveLegendTargetRect,
  sameLegendEntryIdentity,
  shouldRevealClearControl,
  type InteractiveLegendEntry,
  type LegendEntryIdentity,
} from "@ggts-sh/core/interaction";

import { ensureReactPlotChrome } from "./plot-chrome.js";

function stillInsideChrome(current: EventTarget | null, next: EventTarget | null): boolean {
  return (
    current instanceof Element &&
    next instanceof Node &&
    current.closest(".gg-legend-chrome")?.contains(next) === true
  );
}

export function ReactLegendChrome(props: {
  readonly model: RenderModel;
  readonly focusEnabled: boolean;
  readonly entries: readonly InteractiveLegendEntry[];
  readonly previewIdentity: LegendEntryIdentity | null;
  readonly pressedIdentity: LegendEntryIdentity | null;
  readonly rovingIndex: number;
  readonly onPreviewIndex: (index: number) => void;
  readonly onPreviewClear: () => void;
  readonly onPointerDown: (event: { readonly pointerType: string }, index: number) => void;
  readonly onPointerUp: (event: { readonly pointerType: string }, index: number) => void;
  readonly onPointerCancel: () => void;
  readonly onFocus: (index: number) => void;
  readonly onBlur: (event: { readonly relatedTarget: EventTarget | null }) => void;
  readonly onClick: (event: { readonly detail: number }, index: number) => void;
  readonly onKeyDown: (
    event: { readonly key: string; readonly preventDefault: () => void },
    index: number,
  ) => void;
  readonly onClearPointerDown: (pointerType: string) => void;
  readonly onClearPointerCancel: () => void;
  readonly onClearClick: (event: { readonly detail: number }) => void;
}): ReactNode {
  ensureReactPlotChrome();
  const { entries } = props;
  const [chromeActive, setChromeActive] = useState(false);
  const [hideElapsed, setHideElapsed] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearLayout = resolveClearControlLayout({
    legendFocusEnabled: props.focusEnabled,
    pressedScale: props.pressedIdentity?.scale ?? null,
    legends: props.model.scene.legends,
    sceneWidth: props.model.scene.width,
    sceneHeight: props.model.scene.height,
  });
  const clearPressed = clearLayout !== null;
  const clearVisible = shouldRevealClearControl({
    pressed: clearPressed,
    chromeActive,
    hideElapsed,
  });

  const clearHideTimer = () => {
    if (hideTimerRef.current === null) return;
    clearTimeout(hideTimerRef.current);
    hideTimerRef.current = null;
  };
  const startHideTimer = () => {
    clearHideTimer();
    hideTimerRef.current = setTimeout(() => {
      setHideElapsed(true);
      hideTimerRef.current = null;
    }, CLEAR_HIDE_DELAY_MS);
  };
  const pinChrome = () => {
    clearHideTimer();
    setChromeActive(true);
    setHideElapsed(false);
  };
  const scheduleHide = () => {
    setChromeActive(false);
    startHideTimer();
  };
  const onChromeChildPointerLeave = (event: PointerEvent<HTMLElement>) => {
    if (stillInsideChrome(event.currentTarget, event.relatedTarget)) return;
    if (event.currentTarget.closest(".gg-legend-chrome")?.contains(document.activeElement) === true)
      return;
    scheduleHide();
  };
  const onChromeFocusOut = (event: FocusEvent<HTMLDivElement>) => {
    if (stillInsideChrome(event.currentTarget, event.relatedTarget)) return;
    scheduleHide();
  };

  useEffect(() => {
    if (!clearPressed || chromeActive) {
      clearHideTimer();
      setHideElapsed(false);
      return () => {};
    }
    startHideTimer();
    return clearHideTimer;
  }, [clearPressed, chromeActive]);

  useEffect(() => clearHideTimer, []);

  if (entries.length === 0 && clearLayout === null) return null;
  return (
    <div
      className="gg-legend-chrome"
      role="presentation"
      onFocus={pinChrome}
      onBlur={onChromeFocusOut}
    >
      {entries.length > 0 && (
        <div className="gg-legend-targets" role="group" aria-label="Interactive legends">
          {entries.map((target, index) => {
            const rect = resolveLegendTargetRect(entries, index);
            return (
              <button
                key={`${target.identity.scale}:${String(target.identity.entryIndex)}`}
                type="button"
                className={`gg-legend-target${sameLegendEntryIdentity(props.previewIdentity, target.identity) ? " gg-legend-target-active" : ""}`}
                aria-label={legendTargetAriaLabel(target)}
                aria-pressed={sameLegendEntryIdentity(props.pressedIdentity, target.identity)}
                tabIndex={index === props.rovingIndex ? 0 : -1}
                data-gg-legend-target=""
                data-index={index}
                style={{
                  left: rect.left,
                  top: rect.top,
                  width: rect.width,
                  height: rect.height,
                }}
                onPointerEnter={(event) => {
                  pinChrome();
                  if (event.pointerType !== "touch") props.onPreviewIndex(index);
                }}
                onPointerLeave={(event) => {
                  props.onPreviewClear();
                  onChromeChildPointerLeave(event);
                }}
                onPointerDown={(event) => {
                  props.onPointerDown(event, index);
                }}
                onPointerUp={(event) => {
                  props.onPointerUp(event, index);
                }}
                onPointerCancel={props.onPointerCancel}
                onFocus={() => {
                  props.onFocus(index);
                }}
                onBlur={(event) => {
                  props.onBlur(event);
                }}
                onClick={(event) => {
                  props.onClick(event, index);
                }}
                onKeyDown={(event) => {
                  props.onKeyDown(event, index);
                }}
              >
                <span className="gg-legend-target-label">{target.entry.label}</span>
              </button>
            );
          })}
        </div>
      )}
      {clearLayout !== null && (
        <button
          type="button"
          className={`gg-legend-clear${clearVisible ? "" : " gg-legend-clear-faded"}`}
          aria-label="Clear legend focus"
          aria-hidden={clearVisible ? undefined : true}
          tabIndex={clearVisible ? 0 : -1}
          style={{ left: clearLayout.left, top: clearLayout.top }}
          onPointerEnter={pinChrome}
          onPointerLeave={onChromeChildPointerLeave}
          onPointerDown={(event) => {
            props.onClearPointerDown(event.pointerType);
          }}
          onPointerCancel={props.onClearPointerCancel}
          onClick={(event) => {
            setChromeActive(false);
            props.onClearClick(event);
          }}
        >
          Clear
        </button>
      )}
    </div>
  );
}
