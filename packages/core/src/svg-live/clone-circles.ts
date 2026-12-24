/// <reference lib="dom" />
/**
 * Build the marks of a plain scatter layer from clones. A clone with two new
 * attributes costs less than the HTML parser needs for the same circle as
 * text. The attributes must match the renderPoints emitter (see
 * ../render-svg-marks.ts).
 */
import { pointFillAt } from "../mark-style.js";
import { px } from "../render-svg-format.js";
import type { GeometryBatch, PointsBatch } from "../scene.js";
import type { ThemeTokens } from "../theme.js";
import { themeVar } from "../theme.js";

/** True for circles that differ only in center and fill. */
export function isPlainCircles(batch: GeometryBatch): batch is PointsBatch {
  return (
    batch.kind === "points" &&
    batch.shape === "circle" &&
    batch.shapeIndexes === undefined &&
    batch.sizes === undefined &&
    batch.alphas === undefined
  );
}

export function appendCircles(group: Element, batch: PointsBatch, theme: ThemeTokens): void {
  const ink = themeVar("ink", theme);
  const models = new Map<string, Element>();
  let fill: string | undefined;
  let model: Element | undefined;
  for (let j = 0; j < batch.rowIndex.length; j++) {
    const nextFill = pointFillAt(batch, j, ink);
    if (nextFill !== fill) model = models.get(nextFill);
    fill = nextFill;
    if (model === undefined) {
      model = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      model.setAttribute("class", "gg-shape-circle");
      model.setAttribute("cx", "0");
      model.setAttribute("cy", "0");
      model.setAttribute("r", px(batch.size));
      model.setAttribute("fill", fill);
      models.set(fill, model);
    }
    const circle = model.cloneNode() as Element;
    circle.setAttribute("cx", px(batch.positions[j * 2]!));
    circle.setAttribute("cy", px(batch.positions[j * 2 + 1]!));
    // oxlint-disable-next-line unicorn/prefer-dom-node-append -- append() takes 40% longer for one node.
    group.appendChild(circle);
  }
}
