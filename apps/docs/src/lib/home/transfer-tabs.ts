/** The same chart in R and in each surface of ggts. `Chart.svelte` is also the live chart. */
import r from "./transfer/chart.R?raw";
import json from "./transfer/chart.json?raw";
import typescript from "./transfer/chart.ts?raw";
import svelte from "./transfer/Chart.svelte?raw";
import react from "./transfer/Chart.tsx?raw";

export const TRANSFER_TABS = [
  { label: "R ggplot2", code: r, language: "r" },
  { label: "React", code: react, language: "tsx" },
  { label: "Svelte", code: svelte, language: "svelte" },
  { label: "TypeScript", code: typescript, language: "ts" },
  { label: "Spec JSON", code: json, language: "json" },
];
