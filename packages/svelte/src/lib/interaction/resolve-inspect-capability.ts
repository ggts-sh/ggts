/**
 * Resolve host inspect capability from the GGPlot prop and registered
 * capability children (declaration-only `<Inspect>`). Pure — no registry I/O.
 *
 * Child presence enables inspect; empty child bag ≡ `inspect={true}`.
 * When any child is registered, the last child's options replace the prop
 * whole (no deep-merge). Multiple children set `multiChild` for diagnostics.
 */
import { resolveInspectIdentity, type DatumKey } from "@ggts-sh/compose/internal";
import type { InspectInput, InspectOptions } from "./interaction.js";

/** Options bag registered by one `<Inspect>` (empty object = defaults). */
export type InspectCapabilityChild = InspectOptions;

export type ResolveInspectCapabilityInput = {
  readonly prop?: InspectInput | undefined;
  readonly children?: readonly InspectCapabilityChild[] | undefined;
};

export type ResolveInspectCapabilityResult = {
  /** Value for normalizeInteractionConfig / resolveCapabilities override. */
  readonly input: InspectInput;
  /** True when more than one inspect capability child is registered. */
  readonly multiChild: boolean;
  /** Row identity the winning source asks for; undefined means "use the default". */
  readonly identity: DatumKey | undefined;
  /** True when the prop named an identity that the winning child replaced away. */
  readonly droppedPropIdentity: boolean;
};

function childToInput(child: InspectCapabilityChild): InspectInput {
  return Object.keys(child).length === 0 ? true : child;
}

/**
 * Prefer the last capability child over the prop. No children → prop ?? false.
 *
 * Resolving `identity` via `@ggts-sh/compose` makes the REPLACE rule visible:
 * an `<Inspect>` child that names no identity drops one the prop asked for,
 * and `droppedPropIdentity` says so instead of the identity vanishing into a
 * row-index default.
 */
export function resolveInspectCapability(
  input: ResolveInspectCapabilityInput,
): ResolveInspectCapabilityResult {
  const children = input.children ?? [];
  const { identity, droppedPropIdentity } = resolveInspectIdentity({
    prop: input.prop,
    children,
  });
  if (children.length === 0) {
    return {
      input: input.prop ?? false,
      multiChild: false,
      identity,
      droppedPropIdentity,
    };
  }
  return {
    input: childToInput(children.at(-1)!),
    multiChild: children.length > 1,
    identity,
    droppedPropIdentity,
  };
}
