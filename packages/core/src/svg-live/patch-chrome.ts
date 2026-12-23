/// <reference lib="dom" />
/** Cached SVG chrome patching for live scene updates. */
import type { Scene, SceneLegend } from "../scene.js";
import {
  renderAxisTitles,
  renderGrid,
  renderPanelAxes,
  renderStrip,
} from "../render-svg-panel-chrome.js";
import { renderLegend } from "../render-svg-legend.js";
import { patchMarkup } from "./patch-markup.js";

interface ChromePatcherOptions {
  svg: () => SVGSVGElement;
  idScope: string;
  parseFragment: (markup: string) => Element[];
}

/** Share last-emitted markup across chrome patchers for one mounted plot. */
export function createChromePatcher({ svg, idScope, parseFragment }: ChromePatcherOptions) {
  const chromeMarkup = new WeakMap<Element, string>();
  const patchChrome = (el: Element, markup: string, prevMarkup: string): void => {
    if (prevMarkup === markup || patchMarkup([el], prevMarkup, markup)) {
      chromeMarkup.set(el, markup);
      return;
    }
    const fresh = parseFragment(markup)[0];
    if (fresh === undefined) return;
    el.replaceWith(fresh);
    chromeMarkup.set(fresh, markup);
  };

  const patchGrid = (
    current: Scene,
    next: Scene,
    index: number,
    group: Element,
    marks: Element,
  ): void => {
    // Grid groups sit between the background and marks in emission order.
    const panel = next.panels[index]!;
    const gridMarkup = renderGrid(panel, next.theme);
    const oldGrids = Array.from(group.querySelectorAll(":scope > g.gg-grid"));
    const prevGridMarkup =
      chromeMarkup.get(oldGrids[0]!) ?? renderGrid(current.panels[index]!, current.theme);
    let mountedGrid = oldGrids[0]!;
    if (gridMarkup !== prevGridMarkup && !patchMarkup(oldGrids, prevGridMarkup, gridMarkup)) {
      const gridNodes = parseFragment(gridMarkup);
      if (oldGrids.length === gridNodes.length) {
        for (let g = 0; g < oldGrids.length; g++) oldGrids[g]!.replaceWith(gridNodes[g]!);
      } else {
        for (const g of oldGrids) g.remove();
        for (const node of gridNodes) marks.before(node);
      }
      mountedGrid = gridNodes[0]!;
    }
    chromeMarkup.set(mountedGrid, gridMarkup);
  };

  const patchStrips = (current: Scene, next: Scene): void => {
    // Strip groups follow their panel group in document order (signature
    // pins presence), so consume `.gg-strip` nodes per panel in order.
    const strips = Array.from(svg().querySelectorAll(":scope > g.gg-strip"));
    let k = 0;
    for (let i = 0; i < next.panels.length; i++) {
      const panel = next.panels[i]!;
      if (panel.strip === "" || panel.showStrip === false) continue;
      const el = strips[k];
      k++;
      if (el === undefined) return;
      const markup = renderStrip(panel, next, i, idScope);
      patchChrome(
        el,
        markup,
        chromeMarkup.get(el) ?? renderStrip(current.panels[i]!, current, i, idScope),
      );
    }
  };

  const patchAxes = (current: Scene, next: Scene): void => {
    // Axis groups appear in document order: per panel, x then y. Presence is
    // signature-stable, so consume the existing list in that order.
    const existing = Array.from(svg().querySelectorAll(":scope > g.gg-axis"));
    let k = 0;
    for (let i = 0; i < next.panels.length; i++) {
      const panel = next.panels[i]!;
      const prevPanel = current.panels[i]!;
      for (const axis of [
        { key: "x" as const, ticks: panel.axisX },
        { key: "y" as const, ticks: panel.axisY },
      ]) {
        if (axis.ticks === null) continue;
        const old = existing[k];
        k++;
        if (old === undefined) return;
        const markup = renderPanelAxes(
          axis.key === "x" ? { ...panel, axisY: null } : { ...panel, axisX: null },
          next.theme,
        );
        patchChrome(
          old,
          markup,
          chromeMarkup.get(old) ??
            renderPanelAxes(
              axis.key === "x" ? { ...prevPanel, axisY: null } : { ...prevPanel, axisX: null },
              current.theme,
            ),
        );
      }
    }
  };

  const patchAxisTitles = (current: Scene, next: Scene): void => {
    const titles = Array.from(svg().querySelectorAll(":scope > text.gg-axis-title"));
    if (titles.length === 0) return;
    const markup = renderAxisTitles(next);
    const prevMarkup = chromeMarkup.get(titles[0]!) ?? renderAxisTitles(current);
    let mountedTitle = titles[0]!;
    if (markup !== prevMarkup && !patchMarkup(titles, prevMarkup, markup)) {
      const fresh = parseFragment(markup);
      for (let t = 0; t < titles.length; t++) {
        const node = fresh[t];
        if (node !== undefined) titles[t]!.replaceWith(node);
      }
      mountedTitle = fresh[0] ?? mountedTitle;
    }
    chromeMarkup.set(mountedTitle, markup);
  };

  const patchLegends = (current: Scene, next: Scene): void => {
    const existing = Array.from(svg().querySelectorAll(":scope > g.gg-legend"));
    for (let i = 0; i < existing.length; i++) {
      const legend: SceneLegend | undefined = next.legends[i];
      if (legend === undefined) return;
      const markup = renderLegend(legend, next.theme, `${idScope}gg-ramp-${legend.scale}`);
      const prevLegend = current.legends[i]!;
      patchChrome(
        existing[i]!,
        markup,
        chromeMarkup.get(existing[i]!) ??
          renderLegend(prevLegend, current.theme, `${idScope}gg-ramp-${prevLegend.scale}`),
      );
    }
  };

  return { patchGrid, patchStrips, patchAxes, patchAxisTitles, patchLegends };
}
