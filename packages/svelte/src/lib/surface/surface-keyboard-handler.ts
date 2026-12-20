/**
 * Surface keyboard side-effect dispatcher extracted from
 * surface-handlers.svelte.ts so pointer and keyboard handlers stay cohesive
 * and under the complexity and LOC budgets.
 */
import type { InteractionContext } from "../interaction/interaction-context.svelte.js";
import type { InteractionSource, InteractionTool } from "../interaction/interaction.js";
import { applyInspectionDismissSideEffects } from "../interaction/transition-owner.js";
import { BRUSH_SECOND_CORNER_ANNOUNCEMENT } from "../assembly/labels.js";
import { panelBoundsFrom } from "../scene/geometry.js";
import { brushAtPoint } from "./area-brush.js";
import type { FinishBrushAction } from "./brush-finish.js";
import {
  resolveSurfaceKeyAction,
  type SurfaceKeyAction,
  type SurfaceKeyboardInput,
} from "./keyboard.js";
import type { BrushRect, InteractionReducer, SurfaceStateOptions } from "./surface-state.svelte.js";

type SurfaceKeyboardPorts = {
  readonly context: InteractionContext;
  readonly reducer: () => InteractionReducer;
  readonly activeTool: () => InteractionTool;
  readonly getBrushRect: () => BrushRect | null;
  readonly setBrushRect: (rect: BrushRect | null) => void;
  readonly chooseTool: (next: InteractionTool) => void;
} & Pick<
  SurfaceStateOptions,
  "inspection" | "interval" | "togglePointKeys" | "clearPointSelection"
>;

export interface SurfaceKeyboardDeps {
  readonly ports: SurfaceKeyboardPorts;
  readonly panelAtPoint: (
    point: Readonly<{ x: number; y: number }>,
  ) => { readonly id: string } | null;
  readonly applyFinishBrush: (finish: FinishBrushAction, source: InteractionSource) => void;
}

function buildSurfaceKeyInput(
  event: KeyboardEvent,
  ports: SurfaceKeyboardPorts,
): SurfaceKeyboardInput {
  const inspection = ports.inspection();
  const focus = inspection.inspection?.focus;
  // Viewport is the sole panel authority — not scene.panels[0] (#1038).
  const firstViewportPanel = ports.context.model()?.viewport.panels[0];
  return {
    key: event.key,
    shiftKey: event.shiftKey,
    activeTool: ports.activeTool(),
    brushCorners: ports.getBrushRect(),
    hasInspection: inspection.inspection !== null,
    pinEnabled: ports.context.inspectConfig()?.pin === true,
    focusKey: focus?.key ?? null,
    sourceKeys: focus?.sourceKeys ?? [],
    inspectionAnchor: focus?.anchor ?? null,
    inspectionPanel: inspection.inspectionPanel,
    firstPanel:
      firstViewportPanel === undefined ? undefined : panelBoundsFrom(firstViewportPanel.bounds),
  };
}

function applySurfaceKeyAction(action: SurfaceKeyAction, deps: SurfaceKeyboardDeps): void {
  const { ports, panelAtPoint, applyFinishBrush } = deps;
  const inspection = ports.inspection();
  switch (action.type) {
    case "nudge-brush": {
      // Pure table owns clamp panel policy and free-corner nudge.
      ports.setBrushRect(action.corners);
      ports.reducer().dispatch({
        type: "move-area",
        point: { x: action.corners.x1, y: action.corners.y1 },
      });
      return;
    }
    case "begin-area": {
      // Pure table owns inspection-anchor vs panel-center policy.
      // R3: the brush is panel-scoped — anchor to the panel under it.
      const originPanel = panelAtPoint(action.anchor);
      if (originPanel === null) return;
      ports.setBrushRect(brushAtPoint(action.anchor));
      ports.reducer().dispatch({
        type: "begin-area",
        point: action.anchor,
        panelId: originPanel.id,
      });
      ports.context.announce(BRUSH_SECOND_CORNER_ANNOUNCEMENT);
      return;
    }
    case "complete-area":
      // finish payload is pure-owned (normalize + select/zoom/end routing).
      applyFinishBrush(action.finish, "keyboard");
      return;
    case "cycle-coincident":
      inspection.cycleCoincident(action.delta);
      return;
    case "navigate-direction":
      inspection.navigateDirection(action.dx, action.dy);
      return;
    case "toggle-point-keys":
      ports.togglePointKeys(action.keys, "keyboard");
      return;
    case "toggle-pin":
      inspection.toggleInspectionPin("keyboard");
      return;
    case "clear-intervals":
      ports.interval().clearIntervalSelection("keyboard");
      return;
    case "clear-point-selection":
      ports.clearPointSelection("keyboard");
      return;
    case "escape": {
      const plan = inspection.dismissInspection("escape", "keyboard", {
        returnToInspect: action.returnToInspect,
      });
      applyInspectionDismissSideEffects(plan, {
        clearBrush: () => {
          ports.setBrushRect(null);
        },
        chooseTool: ports.chooseTool,
      });
      break;
    }
    case "none":
      break;
  }
}

export function handleSurfaceKeyDown(event: KeyboardEvent, deps: SurfaceKeyboardDeps): void {
  // Decision table is pure (surface/keyboard); this dispatcher owns side
  // effects only. brushCorners is the draft source of truth (not reducer
  // brushing); nudge/complete-area carry pure payloads so host only applies.
  const { action, preventDefault } = resolveSurfaceKeyAction(
    buildSurfaceKeyInput(event, deps.ports),
  );
  if (preventDefault) event.preventDefault();
  applySurfaceKeyAction(action, deps);
}
