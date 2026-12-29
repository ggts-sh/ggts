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
import type { ReactNode } from "react";

export interface GGPlotStaticHandle {
  resetScales(): void;
}

export interface GGPlotStaticProps<
  Row extends Record<string, CellValue> = Record<string, CellValue>,
> {
  spec?: SpecInput;
  data?: DataInput | readonly Row[];
  aes?: AesInput;
  layers?: LayerInput[];
  width?: number | "container";
  height?: number;
  theme?: ThemeName | ThemeSpec;
  labs?: Labs;
  edition?: number;
  ariaLabel?: string;
  onrender?: (model: RenderModel, spec: PortableSpec) => void;
  children?: ReactNode;
}
