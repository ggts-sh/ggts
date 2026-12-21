import type { ColorScaleSpec } from "@ggts-sh/spec";

import type { CellValue } from "../table.js";

import type { BinnedRuntimeSemantics } from "./scale-color-binned-core.js";

type BinnedRuntimeSemanticsFactory = (input: {
  name: "color" | "fill";
  config: ColorScaleSpec;
  column: readonly CellValue[];
}) => BinnedRuntimeSemantics | null;

let factory: BinnedRuntimeSemanticsFactory | undefined;

export function registerBinnedRuntimeSemantics(create: BinnedRuntimeSemanticsFactory): void {
  factory = create;
}

export function createRegisteredBinnedRuntimeSemantics(input: {
  name: "color" | "fill";
  config: ColorScaleSpec;
  column: readonly CellValue[];
}): BinnedRuntimeSemantics | null {
  return factory?.(input) ?? null;
}
