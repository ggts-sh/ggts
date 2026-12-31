/** The charts that the guides show below their code. Only the server load imports this module. */
import { registerAll, renderToSVGString } from "@ggts-sh/core";
import { mpg, palmerPenguins } from "@ggts-sh/core/data";
import { aes, gg, type PortableSpec } from "@ggts-sh/spec";

registerAll();

/** `guide-charts.test.ts` compares each chart with the TypeScript code of its page. */
export const GUIDE_CHARTS: Readonly<Record<string, PortableSpec>> = {
  penguins: gg(palmerPenguins, aes({ x: "flipperLengthMm", y: "bodyMassG", color: "species" }))
    .geomPoint()
    .labs({ x: "Flipper length (mm)", y: "Body mass (g)", color: "Species" })
    .spec(),
  "fuel-economy": gg(mpg, aes({ x: "displ", y: "hwy" }))
    .geomPoint({ aes: aes({ color: "drv" }), alpha: 0.6 })
    .geomSmooth({ aes: aes({ color: { value: "#333333" } }), method: "loess" })
    .facet({ wrap: "year" })
    .scaleColorBrewer({ palette: "Dark2", domain: ["4", "f", "r"] })
    .theme("minimal")
    .labs({
      title: "Highway fuel economy by engine size",
      x: "Engine size (litres)",
      y: "Miles per gallon",
      color: "Drive",
    })
    .spec(),
};

const WIDE = { width: 640, height: 400 };
const NARROW = { width: 330, height: 380 };

/** The renderer of `:::chart <name>` for one page. Each SVG on a page needs its own id prefix. */
export function guideChartHtml(): (name: string) => string {
  let count = 0;
  return (name) => {
    const spec = GUIDE_CHARTS[name];
    if (spec === undefined) throw new Error(`No chart for :::chart ${name}`);
    count += 1;
    const svg = (size: string, frame: typeof WIDE): string =>
      `<div class="${size}">${renderToSVGString(spec, { ...frame, idPrefix: `guide-${String(count)}-${size}` })}</div>`;
    return `<div class="guide-chart">${svg("wide", WIDE)}${svg("narrow", NARROW)}</div>`;
  };
}
