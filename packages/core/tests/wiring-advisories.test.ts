import { describe, expect, it } from "bun:test";

import {
  collectWiringDiagnostics,
  droppedInspectIdentityDiagnostics,
  duplicateInspectCapabilityDiagnostics,
  type WiringDiagnosticInput,
} from "../src/interaction-entry.js";

function snapshot(overrides: Partial<WiringDiagnosticInput> = {}): WiringDiagnosticInput {
  return {
    interactionScope: undefined,
    interaction: undefined,
    handlers: {
      oninspect: undefined,
      onselect: undefined,
      onzoom: undefined,
      onlegendfocus: undefined,
      onlegendfilter: undefined,
    },
    capabilities: {
      inspect: false,
      select: false,
      zoom: false,
      legendFocus: false,
      legendFilter: false,
    },
    ...overrides,
  };
}

describe("collectWiringDiagnostics", () => {
  it("returns empty when nothing is miswired", () => {
    expect(collectWiringDiagnostics(snapshot())).toEqual([]);
  });

  it("reports scope without controller and handlers without capability", () => {
    const list = collectWiringDiagnostics(
      snapshot({
        interactionScope: { keys: "k" },
        handlers: {
          oninspect: () => {},
          onselect: () => {},
          onzoom: undefined,
          onlegendfocus: () => {},
          onlegendfilter: () => {},
        },
        capabilities: {
          inspect: true,
          select: false,
          zoom: false,
          legendFocus: false,
          legendFilter: true,
        },
      }),
    );
    expect(list.map((d) => [d.code, d.prop, d.actual])).toEqual([
      ["INTERACTION_SCOPE_WITHOUT_CONTROLLER", "interactionScope", undefined],
      ["INTERACTION_HANDLER_WITHOUT_CAPABILITY", "onselect", "select"],
      ["INTERACTION_HANDLER_WITHOUT_CAPABILITY", "onlegendfocus", "legendFocus"],
    ]);
  });
});

describe("inspect capability advisories", () => {
  it("emits dropped identity and multi-inspect diagnostics only when flagged", () => {
    expect(droppedInspectIdentityDiagnostics(false)).toEqual([]);
    expect(droppedInspectIdentityDiagnostics(true).map((d) => d.code)).toEqual([
      "INTERACTION_INSPECT_IDENTITY_DROPPED",
    ]);
    expect(duplicateInspectCapabilityDiagnostics(false)).toEqual([]);
    expect(duplicateInspectCapabilityDiagnostics(true).map((d) => d.code)).toEqual([
      "INTERACTION_DUPLICATE_INSPECT_CAPABILITY",
    ]);
  });
});
