/** The rows and the filters of the Palettes pages. This module has no chart code. */
import type { CATEGORICAL_SCHEME_NAMES } from "@ggts-sh/spec";

export type RampType = "Sequential" | "Diverging" | "Multi-sequential" | "Cyclic";

export interface PaletteRow {
  readonly name: string;
  readonly label: string;
  readonly colors: readonly string[];
  /** Only a ramp has a type. */
  readonly type?: RampType;
  readonly colorblindSafe?: boolean;
}

/**
 * Author-declared CVD-safe qualitative palettes: Okabe-Ito/ggthemes (colorblind,
 * pander), Tableau Color Blind, Paul Tol SRON/EPS/TN/09-002 (ptol), and Fabio
 * Crameri Scientific colour maps v8.0.1 (*S).
 */
export const COLORBLIND_SAFE_SCHEMES = [
  "colorblind",
  "tableau_colorblind",
  "pander",
  "ptol",
  "actonS",
  "bamakoS",
  "batlowS",
  "batlowWS",
  "batlowKS",
  "bilbaoS",
  "budaS",
  "davosS",
  "devonS",
  "glasgowS",
  "grayCS",
  "hawaiiS",
  "imolaS",
  "lajollaS",
  "lapazS",
  "lipariS",
  "naviaS",
  "nuukS",
  "osloS",
  "tokyoS",
  "turkuS",
] as const satisfies readonly (typeof CATEGORICAL_SCHEME_NAMES)[number][];

const COLORBLIND_SAFE = new Set<string>(COLORBLIND_SAFE_SCHEMES);

export const isColorblindSafe = (name: string): boolean => COLORBLIND_SAFE.has(name);

export interface PaletteFilters {
  readonly query: string;
  /** The smallest number of colors. */
  readonly minimum: number;
  readonly colorblindSafe: boolean;
  readonly type: RampType | "";
  /** `source` keeps the order of the registry, where palettes of one source are together. */
  readonly sort: "source" | "name" | "colors";
}

const COMPARE = {
  name: (a: PaletteRow, b: PaletteRow) => a.label.localeCompare(b.label),
  colors: (a: PaletteRow, b: PaletteRow) =>
    a.colors.length - b.colors.length || a.label.localeCompare(b.label),
};

export function filterPalettes(
  rows: readonly PaletteRow[],
  { query, minimum, colorblindSafe, type, sort }: PaletteFilters,
): readonly PaletteRow[] {
  const text = query.trim().toLowerCase();
  const matches = rows.filter(
    (row) =>
      (row.label.toLowerCase().includes(text) || row.name.toLowerCase().includes(text)) &&
      row.colors.length >= minimum &&
      (!colorblindSafe || row.colorblindSafe === true) &&
      (type === "" || row.type === type),
  );
  return sort === "source" ? matches : matches.toSorted((a, b) => COMPARE[sort](a, b));
}

/** The facts under the name of a palette, for example `8 colors, colorblind-safe`. */
export function paletteDetail({ colors, type, colorblindSafe }: PaletteRow): string {
  if (type !== undefined) return type;
  return `${String(colors.length)} colors${colorblindSafe === true ? ", colorblind-safe" : ""}`;
}

/**
 * The domain of a ramp for the data of the Palettes page: metres above or below a
 * height, or the degrees of one turn.
 */
export function rampDomain(type: RampType): [number, number] | undefined {
  if (type === "Sequential") return undefined;
  return type === "Cyclic" ? [0, 360] : [-60, 60];
}

/** What the reader changes in the domain. */
export function domainNote(type: RampType | undefined): string | undefined {
  if (type === "Cyclic") return "Set the domain to one period of your data.";
  if (type === "Diverging" || type === "Multi-sequential")
    return "Set the domain to the limits of your data, with the middle value at the center.";
  return undefined;
}

/** The scale component of a palette. It is the same in Svelte and React. */
export function paletteUsage({ name, type }: PaletteRow, reverse: boolean): string {
  const domain = type === undefined ? undefined : rampDomain(type);
  return [
    `<ScaleFill${type === undefined ? "Discrete" : "Continuous"} scheme="${name}"`,
    ...(domain === undefined ? [] : [`domain={[${domain.join(", ")}]}`]),
    ...(reverse ? ["reverse"] : []),
    "/>",
  ].join(" ");
}
