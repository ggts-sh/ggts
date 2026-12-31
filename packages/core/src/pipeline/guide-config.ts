/** Resolve guide precedence, visibility, strict merge identity, and ordering. */
import { humanizeFieldTitle } from "@ggts-sh/spec/internal";
import {
  STYLE_AESTHETIC_GEOMS,
  type GuideSpec,
  type GuidesSpec,
  type PortableSpec,
  type Scales,
  type StyleAesthetic,
} from "@ggts-sh/spec";

import type { GuidePlan } from "../layout/guide-plan-types.js";
import type { DiscreteLegendInput, LegendInput, ResolvedLegendAppearance } from "../legend.js";
import { encodeKey } from "../scales/state.js";
import type { ThemeTokens } from "../theme.js";

import { enrichPaintLegendKeys, paintLineLinetypeLookup } from "./guide-paint-keys.js";
import { PipelineError, type LayerBinding, type LayerFrame } from "./types.js";

type GuideAesthetic = "x" | "y" | "color" | "fill" | StyleAesthetic;
export type NonPositionAesthetic = Exclude<GuideAesthetic, "x" | "y">;

type NonPositionGuide = Exclude<GuideSpec, { type: "axis" }>;
type LegendKeyStyle = ReturnType<NonNullable<DiscreteLegendInput["keyOf"]>>;

function typedGuide(value: unknown): GuideSpec | undefined {
  if (typeof value !== "object" || value === null || !("type" in value)) return undefined;
  return value as GuideSpec;
}

export interface AxisGuideAppearance {
  visible: boolean;
  title?: string;
  showTicks: boolean;
  showLabels: boolean;
  collision: "auto" | "preserve" | "ellipsis";
  theme?: import("@ggts-sh/spec").GuideThemeSpec;
}

export function resolveAxisGuide(
  aesthetic: "x" | "y",
  scales: Scales,
  guides: GuidesSpec | undefined,
  /**
   * Resolved plot theme. `labelsX` / `labelsY` AND with guide showLabels so
   * theme_void (and role overrides) suppress tick labels and margin reserve
   * without touching showTicks (render already gates tick marks via theme.ticks*).
   */
  theme?: Pick<ThemeTokens, "labelsX" | "labelsY">,
): AxisGuideAppearance {
  const local = typedGuide(scales[aesthetic]?.guide);
  const top = guides?.[aesthetic];
  if (axisHidden(local, top)) {
    return { visible: false, showTicks: false, showLabels: false, collision: "auto" };
  }
  const chosen = chooseAxisGuide(local, top);
  return {
    visible: true,
    ...(chosen?.title !== undefined && { title: chosen.title }),
    showTicks: chosen?.showTicks ?? true,
    showLabels: (chosen?.showLabels ?? true) && axisThemeAllowsLabels(aesthetic, theme),
    collision: chosen?.collision ?? "auto",
    ...(chosen?.theme !== undefined && { theme: chosen.theme }),
  };
}

function axisHidden(local: GuideSpec | undefined, top: GuideSpec | undefined): boolean {
  return top?.type === "none" || (top === undefined && local?.type === "none");
}

function chooseAxisGuide(
  local: GuideSpec | undefined,
  top: GuideSpec | undefined,
): Extract<GuideSpec, { type: "axis" }> | undefined {
  const localAxis = local?.type === "axis" ? local : undefined;
  if (top?.type === "axis")
    return { ...localAxis, ...top, theme: { ...localAxis?.theme, ...top.theme } };
  return top === undefined ? localAxis : undefined;
}

function axisThemeAllowsLabels(
  aesthetic: "x" | "y",
  theme: Pick<ThemeTokens, "labelsX" | "labelsY"> | undefined,
): boolean {
  return theme === undefined || (aesthetic === "x" ? theme.labelsX : theme.labelsY);
}

export interface LegendResolutionItem {
  input: LegendInput | null;
  plan: Exclude<GuidePlan, { type: "axis" }> | null;
}

export function effectiveGuide(
  aesthetic: GuideAesthetic,
  defaultType: "legend" | "colorbar" | "colorsteps",
  scales: Scales,
  guides: GuidesSpec | undefined,
): NonPositionGuide {
  const local = typedGuide(scales[aesthetic]?.guide);
  const top = guides?.[aesthetic];
  const fallback = { type: defaultType } as NonPositionGuide;
  if (local === undefined && top === undefined) return fallback;
  if (top === undefined) return local as NonPositionGuide;
  if (local === undefined || local.type !== top.type) return top as NonPositionGuide;
  return {
    ...local,
    ...top,
    ...(local.type !== "none" &&
      top.type !== "none" &&
      (local.theme !== undefined || top.theme !== undefined) && {
        theme: { ...local.theme, ...top.theme },
      }),
  } as NonPositionGuide;
}

function bindingSource(aesthetic: NonPositionAesthetic, binding: LayerBinding): string | null {
  const style = binding[aesthetic];
  if (style.field !== null) return `field:${style.field}`;
  if ("statColumn" in style && style.statColumn !== null) return `stat:${style.statColumn}`;
  if (style.scaledConstant !== null) return `constant:${encodeKey(style.scaledConstant)}`;
  return null;
}

function isPaintAesthetic(aesthetic: NonPositionAesthetic): aesthetic is "color" | "fill" {
  return aesthetic === "color" || aesthetic === "fill";
}

function geomAcceptsAesthetic(aesthetic: NonPositionAesthetic, geom: string): boolean {
  if (isPaintAesthetic(aesthetic)) return true;
  return (STYLE_AESTHETIC_GEOMS[aesthetic] as readonly string[]).includes(geom);
}

/**
 * Two discrete aesthetics share compatible layer sources when every layer whose
 * geom accepts both binds them to the same source, and any layer missing one
 * aesthetic cannot accept it while its other aesthetic binds a source already
 * mapped by the missing aesthetic (no conflicting fields).
 */
function sourcesCompatible(
  left: NonPositionAesthetic,
  right: NonPositionAesthetic,
  bindings: readonly LayerBinding[],
): boolean {
  const leftSources = bindings.map((binding) => bindingSource(left, binding));
  const rightSources = bindings.map((binding) => bindingSource(right, binding));
  if (leftSources.every((source, index) => source === rightSources[index])) return true;
  if (isPaintAesthetic(left) && isPaintAesthetic(right)) return false;

  const leftMapped = new Set(leftSources.filter((source): source is string => source !== null));
  const rightMapped = new Set(rightSources.filter((source): source is string => source !== null));
  if (leftMapped.size === 0 || rightMapped.size === 0) return false;

  for (let index = 0; index < bindings.length; index++) {
    const ls = leftSources[index]!;
    const rs = rightSources[index]!;
    if (ls === rs) continue;
    const geom = bindings[index]!.layer.geom;
    if (rs === null && ls !== null && !geomAcceptsAesthetic(right, geom) && rightMapped.has(ls))
      continue;
    if (ls === null && rs !== null && !geomAcceptsAesthetic(left, geom) && leftMapped.has(rs))
      continue;
    return false;
  }
  return true;
}

function appearanceOf(guide: NonPositionGuide, resolvedTitle: string): ResolvedLegendAppearance {
  if (guide.type === "none") {
    return { type: "none", title: resolvedTitle, order: 0, position: "auto", direction: "auto" };
  }
  return {
    type: guide.type,
    title: resolvedTitle,
    order: guide.order ?? 0,
    position: guide.position ?? "auto",
    direction: guide.direction ?? "auto",
    ...(guide.type === "legend" &&
      guide.titlePosition !== undefined && { titlePosition: guide.titlePosition }),
    ...(guide.type === "legend" && guide.keySize !== undefined && { keySize: guide.keySize }),
    ...(guide.collision !== undefined && { collision: guide.collision }),
    ...(guide.force !== undefined && { force: guide.force }),
    ...(guide.theme !== undefined && { theme: guide.theme }),
    ...("showTicks" in guide && guide.showTicks !== undefined && { showTicks: guide.showTicks }),
    ...("showLabels" in guide &&
      guide.showLabels !== undefined && { showLabels: guide.showLabels }),
  };
}

function appearanceIdentity(appearance: ResolvedLegendAppearance) {
  const theme = appearance.theme;
  return {
    type: appearance.type,
    title: appearance.title,
    order: appearance.order,
    position: appearance.position,
    direction: appearance.direction,
    titlePosition: appearance.titlePosition ?? null,
    keySize: appearance.keySize ?? null,
    collision: appearance.collision ?? null,
    force: appearance.force ?? false,
    showTicks: appearance.showTicks ?? true,
    showLabels: appearance.showLabels ?? true,
    theme:
      theme === undefined
        ? null
        : {
            titleSize: theme.titleSize ?? null,
            labelSize: theme.labelSize ?? null,
            keyGap: theme.keyGap ?? null,
            itemGap: theme.itemGap ?? null,
            rowGap: theme.rowGap ?? null,
            blockGap: theme.blockGap ?? null,
            colorbarThickness: theme.colorbarThickness ?? null,
            colorbarLength: theme.colorbarLength ?? null,
          },
  };
}

function appearanceIdentityKey(appearance: ResolvedLegendAppearance): string {
  return JSON.stringify(appearanceIdentity(appearance));
}

function semanticIdentity(
  input: DiscreteLegendInput,
  plan: Exclude<GuidePlan, { type: "axis" }>,
): string {
  if (plan.type !== "discrete" || input.interactive === false) return `unique:${plan.id}`;
  return JSON.stringify({
    domain: plan.domain.map(encodeKey),
    labels: plan.entries.map((entry) => entry.label),
    distinguishesNaFromUnknown: encodeKey(plan.naValue) !== encodeKey(plan.unknownValue),
    interactive: input.interactive ?? true,
  });
}

function isPaintLegend(input: LegendInput): boolean {
  return input.scale === "color" || input.scale === "fill";
}

function paintCompatible(
  left: Readonly<{ input: LegendInput; plan: Exclude<GuidePlan, { type: "axis" }> }>,
  right: Readonly<{ input: LegendInput; plan: Exclude<GuidePlan, { type: "axis" }> }>,
): boolean {
  if (!isPaintLegend(left.input) || !isPaintLegend(right.input)) return true;
  if (left.plan.type !== "discrete" || right.plan.type !== "discrete") return false;
  const rightEntries = right.plan.entries;
  return left.plan.entries.every((entry, index) => entry.color === rightEntries[index]?.color);
}

function mergeDiscrete(
  group: readonly DiscreteLegendInput[],
  bindings: readonly LayerBinding[],
): DiscreteLegendInput {
  const first = group[0]!;
  const hasShapeScale = group.some((input) => input.scale === "shape");
  const colorInput = group.find((input) => input.scale === "color");
  const lineLinetypeOf =
    hasShapeScale && colorInput !== undefined
      ? paintLineLinetypeLookup(colorInput.domain, bindings)
      : undefined;
  return {
    ...first,
    aesthetics: Object.freeze(group.flatMap((input) => input.aesthetics ?? [input.scale])),
    colorOf(value: unknown): string | undefined {
      for (const input of group) {
        const color = input.colorOf?.(value) ?? input.keyOf?.(value)?.color;
        if (color !== undefined) return color;
      }
      return undefined;
    },
    keyOf(value: unknown): LegendKeyStyle {
      const key: LegendKeyStyle = {};
      for (const input of group) Object.assign(key, input.keyOf?.(value));
      // Paint enrichment may stamp a solid linetype fallback on colour keys.
      // Dedicated style scales must win regardless of input order.
      for (const input of group) {
        if (input.scale === "color" || input.scale === "fill") continue;
        Object.assign(key, input.keyOf?.(value));
      }
      // A merged color+shape legend on a line+point plot keeps the contributing
      // line layer's constant/fallback stroke so renderers draw composite keys.
      if (
        key.linetype === undefined &&
        key.linewidth === undefined &&
        lineLinetypeOf !== undefined
      ) {
        const stroke = lineLinetypeOf(value);
        if (stroke !== undefined) key.linetype = stroke;
      }
      // Paint enrichment may stamp shape:"circle" onto colour keys. When the
      // same domain also carries linetype (line+point dual layers), keep the
      // dash pattern unless a shape scale is in the merge group — otherwise
      // the centered shape obscures short dash patterns.
      if (
        key.shape !== undefined &&
        (key.linetype !== undefined || key.linewidth !== undefined) &&
        !hasShapeScale
      ) {
        delete key.shape;
      }
      return key;
    },
  };
}

export interface PreparedLegendResult {
  legendInputs: LegendInput[];
  guidePlans: Exclude<GuidePlan, { type: "axis" }>[];
}

export function prepareLegendInputs(input: {
  items: readonly LegendResolutionItem[];
  allFrames: readonly LayerFrame[];
  bindings: readonly LayerBinding[];
  scales: Scales;
  guides: GuidesSpec | undefined;
  labs?: PortableSpec["labs"];
}): PreparedLegendResult {
  const prepared: PreparedLegend[] = [];
  const guidePlans: Exclude<GuidePlan, { type: "axis" }>[] = [];
  for (const item of input.items) {
    const result = prepareLegendItem(item, input);
    if (result.plan !== null) guidePlans.push(result.plan);
    if (result.prepared !== undefined) prepared.push(result.prepared);
  }
  return {
    legendInputs: mergePreparedLegends(prepared, input.bindings),
    guidePlans,
  };
}

function firstMappedField(
  aesthetic: NonPositionAesthetic,
  allFrames: readonly LayerFrame[],
  bindings: readonly LayerBinding[],
): string {
  return (
    allFrames.find((frame) => frame.binding[aesthetic].field !== null)?.binding[aesthetic].field ??
    bindings.find((binding) => binding[aesthetic].field !== null)?.[aesthetic].field ??
    ""
  );
}

type PreparedLegend = {
  input: LegendInput;
  plan: Exclude<GuidePlan, { type: "axis" }>;
  guide: NonPositionGuide;
  appearance: ResolvedLegendAppearance;
  appearanceKey: string;
  hasExplicitTitle: boolean;
  semanticId: string;
};

function prepareLegendItem(
  item: LegendResolutionItem,
  input: Parameters<typeof prepareLegendInputs>[0],
): { plan: Exclude<GuidePlan, { type: "axis" }> | null; prepared: PreparedLegend | undefined } {
  if (item.plan === null) return { plan: null, prepared: undefined };
  const aesthetic = item.plan.aesthetic;
  const defaultType =
    item.plan.type === "colorbar"
      ? "colorbar"
      : item.plan.type === "colorsteps"
        ? "colorsteps"
        : "legend";
  const guide = effectiveGuide(aesthetic, defaultType, input.scales, input.guides);
  const baseTitle =
    input.labs?.[aesthetic] ??
    humanizeFieldTitle(firstMappedField(aesthetic, input.allFrames, input.bindings));
  const resolvedTitle = guide.type === "none" ? baseTitle : (guide.title ?? baseTitle);
  const plan =
    item.plan.title === resolvedTitle
      ? item.plan
      : Object.freeze({ ...item.plan, title: resolvedTitle });
  if (item.input === null || guide.type === "none") return { plan, prepared: undefined };
  const appearance = appearanceOf(guide, resolvedTitle);
  if (appearance.type !== defaultType)
    throwGuideCompatibilityError(input, aesthetic, appearance.type, defaultType);
  if (singleManualLegend(plan, appearance)) return { plan, prepared: undefined };
  const decorated = {
    ...item.input,
    title: appearance.title,
    aesthetics: Object.freeze([item.input.scale]),
    appearance,
  } as LegendInput;
  const withMarkKeys =
    decorated.kind === "discrete" && isPaintLegend(decorated)
      ? enrichPaintLegendKeys(decorated, input.bindings)
      : decorated;
  const hasExplicitTitle = guide.title !== undefined || input.labs?.[aesthetic] !== undefined;
  return {
    plan,
    prepared: {
      input: withMarkKeys,
      plan,
      guide,
      appearance,
      appearanceKey: appearanceIdentityKey(appearance),
      hasExplicitTitle,
      semanticId:
        withMarkKeys.kind === "discrete"
          ? semanticIdentity(withMarkKeys, plan)
          : `unique:${plan.id}`,
    },
  };
}

function throwGuideCompatibilityError(
  input: Parameters<typeof prepareLegendInputs>[0],
  aesthetic: GuideAesthetic,
  actual: string,
  expected: string,
): never {
  throw new PipelineError(
    "guide-aesthetic-incompatible",
    input.guides?.[aesthetic] === undefined ? `/scales/${aesthetic}/guide` : `/guides/${aesthetic}`,
    `The ${actual} guide is incompatible with the trained ${expected} guide for ${aesthetic}. Use ${expected}, none, or choose a matching explicit scale family.`,
  );
}

function singleManualLegend(
  plan: Exclude<GuidePlan, { type: "axis" }>,
  appearance: ResolvedLegendAppearance,
): boolean {
  return (
    plan.type === "discrete" &&
    (plan.scaleType === "manual" || plan.scaleType === "identity") &&
    plan.entries.length < 2 &&
    appearance.force !== true
  );
}

function inheritPaintGuideAppearance(
  candidate: PreparedLegend,
  primary: PreparedLegend,
): ResolvedLegendAppearance {
  if (isPaintLegend(candidate.input) || !isPaintLegend(primary.input)) {
    return candidate.appearance;
  }
  const guide = candidate.guide;
  if (guide.type === "none") return candidate.appearance;
  return {
    ...candidate.appearance,
    ...(guide.position === undefined && { position: primary.appearance.position }),
    ...(guide.direction === undefined && { direction: primary.appearance.direction }),
    ...(!candidate.hasExplicitTitle && { title: primary.appearance.title }),
  };
}

function mergePreparedLegends(
  prepared: readonly PreparedLegend[],
  bindings: readonly LayerBinding[],
): LegendInput[] {
  const out: LegendInput[] = [];
  const merged = new Set<number>();
  for (let index = 0; index < prepared.length; index++) {
    if (merged.has(index)) continue;
    const current = prepared[index]!;
    if (current.input.kind !== "discrete" || current.semanticId.startsWith("unique:")) {
      out.push(current.input);
      continue;
    }
    const group = [current];
    for (let other = index + 1; other < prepared.length; other++) {
      if (merged.has(other)) continue;
      const candidate = prepared[other]!;
      const inheritedAppearance = inheritPaintGuideAppearance(candidate, current);
      if (
        candidate.semanticId !== current.semanticId ||
        candidate.input.kind !== "discrete" ||
        appearanceIdentityKey(inheritedAppearance) !== current.appearanceKey ||
        !group.every(
          (member) =>
            sourcesCompatible(member.input.scale, candidate.input.scale, bindings) &&
            paintCompatible(member, candidate),
        )
      )
        continue;
      merged.add(other);
      group.push(candidate);
    }
    out.push(
      mergeDiscrete(
        group.map((member) => member.input as DiscreteLegendInput),
        bindings,
      ),
    );
  }
  return out.toSorted(
    (left, right) => (left.appearance?.order ?? 0) - (right.appearance?.order ?? 0),
  );
}
