/**
 * Ambiguous-wiring and inspect-capability advisories (ADR 0013 audit): prop
 * combinations that silently do nothing or drop identity.
 */
import {
  INTERACTION_DIAGNOSTIC_CATALOG,
  type InteractionDiagnostic,
} from "./interaction-diagnostics.js";

/** Handler prop → matching capability prop. */
const HANDLER_CAPABILITY_PAIRS = [
  ["oninspect", "inspect"],
  ["onselect", "select"],
  ["onzoom", "zoom"],
  ["onlegendfocus", "legendFocus"],
  ["onlegendfilter", "legendFilter"],
] as const;

type WiringHandlerName = (typeof HANDLER_CAPABILITY_PAIRS)[number][0];
type WiringCapabilityName = (typeof HANDLER_CAPABILITY_PAIRS)[number][1];

/**
 * Full handler/capability bags (not Partial): missing keys would silently
 * drop advisories when the pair table grows.
 */
export type WiringDiagnosticInput = {
  readonly interactionScope: unknown;
  readonly interaction: unknown;
  /** Present handlers only need defined vs undefined; values are not inspected. */
  readonly handlers: Record<WiringHandlerName, unknown>;
  /** Capability "requested" means not undefined and not false. */
  readonly capabilities: Record<WiringCapabilityName, unknown>;
};

/**
 * Collect scope-without-controller and handler-without-capability advisories
 * from a plain snapshot. Hosts deduplicate once per `code:prop`.
 */
export function collectWiringDiagnostics(input: WiringDiagnosticInput): InteractionDiagnostic[] {
  const list: InteractionDiagnostic[] = [];
  if (input.interactionScope !== undefined && input.interaction === undefined) {
    list.push({ ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_SCOPE_WITHOUT_CONTROLLER });
  }
  for (const [handler, capability] of HANDLER_CAPABILITY_PAIRS) {
    if (input.handlers[handler] === undefined) continue;
    const capabilityValue = input.capabilities[capability];
    if (capabilityValue !== undefined && capabilityValue !== false) continue;
    list.push({
      ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_HANDLER_WITHOUT_CAPABILITY,
      prop: handler,
      actual: capability,
    });
  }
  return list;
}

/** Zero or one multi-Inspect advisory. */
export function duplicateInspectCapabilityDiagnostics(
  multiChild: boolean,
): InteractionDiagnostic[] {
  if (!multiChild) return [];
  return [{ ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_DUPLICATE_INSPECT_CAPABILITY }];
}

/** Zero or one advisory for a prop identity replaced away by an `<Inspect>` child. */
export function droppedInspectIdentityDiagnostics(
  droppedPropIdentity: boolean,
): InteractionDiagnostic[] {
  if (!droppedPropIdentity) return [];
  return [{ ...INTERACTION_DIAGNOSTIC_CATALOG.INTERACTION_INSPECT_IDENTITY_DROPPED }];
}
