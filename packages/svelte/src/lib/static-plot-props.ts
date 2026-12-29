/**
 * Public props contract for `<GGPlotStatic>`.
 */
import type { Snippet } from "svelte";

import type { CellValue, RenderModel } from "@ggts-sh/core";
import type {
  AesInput,
  DataInput,
  Labs,
  LayerInput,
  PortableSpec,
  SpecInput,
  ThemeName,
  ThemeSpec,
} from "@ggts-sh/spec";

/** Props for `<GGPlotStatic>` — declarative plotting without interaction state. */
export interface GGPlotStaticProps<
  Row extends Record<string, CellValue> = Record<string, CellValue>,
> {
  /** A complete spec (bare-string channel shorthand allowed). Wins over other props. */
  spec?: SpecInput;
  /** Data rows, columns, or a DataRef ({values}/{columns}/{name}). */
  data?: DataInput | readonly Row[];
  /** Plot-level aesthetic mapping (inherited by every layer). */
  aes?: AesInput;
  /** Layers (props-first canonical form). Wins over declaration-only children. */
  layers?: LayerInput[];
  /** Plot width in px. Omitted is container-responsive. */
  width?: number | "container";
  /** Plot height in px (falls back to spec.height, then 400). */
  height?: number;
  /** Plot theme name or theme token overrides (children win when both are set). */
  theme?: ThemeName | ThemeSpec;
  /** Plot labels (children merge after this prop). */
  labs?: Labs;
  /** Defaults edition stamp passed to normalize() when assembling from props. */
  edition?: number;
  /** Accessible chart name; falls back to the plot title/generated label. */
  ariaLabel?: string;
  /** Called after each committed render with the model and normalized PortableSpec. */
  onrender?: (model: RenderModel, spec: PortableSpec) => void;
  children?: Snippet;
}
