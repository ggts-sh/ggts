/**
 * ColorBrewer palettes (Cynthia Brewer; public domain color specifications).
 * Max-n hex tables for clean-room ggplot2 scale_*_brewer / distiller / fermenter (#825).
 * Qualitative sets train ordinal schemes; sequential/diverging tables act as ramps.
 */
import { hexStops } from "./hex-stops.js";

/** Qualitative (max-n) */
const CB_DARK2 = [
  "#1b9e77",
  "#d95f02",
  "#7570b3",
  "#e7298a",
  "#66a61e",
  "#e6ab02",
  "#a6761d",
  "#666666",
] as const;

/** Qualitative schemes for ordinal/brewer. */
export const COLORBREWER_QUALITATIVE = {
  Dark2: CB_DARK2,
} as const satisfies Readonly<Record<string, readonly string[]>>;

/** Sequential + diverging ramps for distiller/fermenter (and ordinal if chosen). */
const COLORBREWER_CONTINUOUS = {
  Blues: "f7fbffdeebf7c6dbef9ecae16baed64292c62171b508519c08306b",
  Greens: "f7fcf5e5f5e0c7e9c0a1d99b74c47641ab5d238b45006d2c00441b",
  Reds: "fff5f0fee0d2fcbba1fc9272fb6a4aef3b2ccb181da50f1567000d",
  Oranges: "fff5ebfee6cefdd0a2fdae6bfd8d3cf16913d94801a636037f2704",
  Purples: "fcfbfdefedf5dadaebbcbddc9e9ac8807dba6a51a354278f3f007d",
  Greys: "fffffff0f0f0d9d9d9bdbdbd969696737373525252252525000000",
  YlOrRd: "ffffccffeda0fed976feb24cfd8d3cfc4e2ae31a1cbd0026800026",
  YlGnBu: "ffffd9edf8b1c7e9b47fcdbb41b6c41d91c0225ea8253494081d58",
  BuPu: "f7fcfde0ecf4bfd3e69ebcda8c96c68c6bb188419d810f7c4d004b",
  RdYlBu: "a50026d73027f46d43fdae61fee090ffffbfe0f3f8abd9e974add14575b4313695",
  RdBu: "67001fb2182bd6604df4a582fddbc7f7f7f7d1e5f092c5de4393c32166ac053061",
  BrBG: "5430058c510abf812ddfc27df6e8c3f5f5f5c7eae580cdc135978f01665e003c30",
  Spectral: "9e0142d53e4ff46d43fdae61fee08bffffbfe6f598abdda466c2a53288bd5e4fa2",
  PuOr: "7f3b08b35806e08214fdb863fee0b6f7f7f7d8daebb2abd28073ac5427882d004b",
} as const;

export function colorBrewerStops(name: string): readonly string[] | undefined {
  if (Object.hasOwn(COLORBREWER_QUALITATIVE, name)) {
    return COLORBREWER_QUALITATIVE[name as keyof typeof COLORBREWER_QUALITATIVE];
  }
  if (Object.hasOwn(COLORBREWER_CONTINUOUS, name)) {
    return hexStops(COLORBREWER_CONTINUOUS[name as keyof typeof COLORBREWER_CONTINUOUS]);
  }
  return undefined;
}
