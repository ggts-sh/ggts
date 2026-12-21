/// <reference lib="dom" />

import type { SpecInput } from "@ggts-sh/spec";
import { renderToSVGString, type RenderSVGOptions } from "../render-svg.js";
import { cssColorResolver } from "./canvas-dom.js";

export interface ExportSvgOptions {
  width?: number;
  height?: number;
  background?: string;
}

export interface ExportPngOptions extends ExportSvgOptions {
  scale?: number;
}

export interface PlotExportInput {
  root: Element;
  spec: SpecInput;
  width: number;
  height: number;
  prevScales?: RenderSVGOptions["prevScales"];
  rowFilters?: RenderSVGOptions["rowFilters"];
}

const GG_VAR_RE = /var\(--gg-[\w-]+\s*,\s*[^)]+\)/g;

function serializeSvg(source: string, root: Element, background?: string): string {
  const document = new DOMParser().parseFromString(source, "image/svg+xml");
  if (document.querySelector("parsererror") !== null) {
    throw new Error("The plot SVG renderer produced invalid XML.");
  }
  const resolve = cssColorResolver(root);
  for (const element of document.querySelectorAll("*")) {
    for (const attribute of element.attributes) {
      if (attribute.value.includes("var(--gg-")) {
        attribute.value = attribute.value.replaceAll(GG_VAR_RE, (value) => resolve(value));
      } else if (attribute.value === "currentColor") {
        attribute.value = resolve(attribute.value);
      }
    }
  }
  for (const element of document.querySelectorAll(
    "[data-export-exclude], .gg-interaction-overlay",
  )) {
    element.remove();
  }
  if (background !== undefined) {
    const svg = document.documentElement;
    const paper =
      svg.querySelector(":scope > .gg-paper") ??
      document.createElementNS("http://www.w3.org/2000/svg", "rect");
    paper.setAttribute("class", "gg-paper");
    paper.setAttribute("width", "100%");
    paper.setAttribute("height", "100%");
    paper.setAttribute("fill", background);
    if (paper.parentNode === null) {
      const title = svg.querySelector(":scope > title");
      svg.insertBefore(paper, title?.nextSibling ?? svg.firstChild);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>${new XMLSerializer().serializeToString(document.documentElement)}`;
}

/** Re-render the current spec as clean, standalone SVG with host theme colors. */
export function exportPlotSvg(input: PlotExportInput, options: ExportSvgOptions = {}): string {
  const source = renderToSVGString(input.spec, {
    width: options.width ?? input.width,
    height: options.height ?? input.height,
    ...(input.prevScales !== undefined && { prevScales: input.prevScales }),
    ...(input.rowFilters !== undefined && { rowFilters: input.rowFilters }),
  });
  return serializeSvg(source, input.root, options.background);
}

function pngBackground(source: string, explicit?: string): string {
  if (explicit !== undefined) return explicit;
  const document = new DOMParser().parseFromString(source, "image/svg+xml");
  const paper = document.querySelector(".gg-paper")?.getAttribute("fill");
  return paper === null || paper === undefined || paper === "none" || paper === "transparent"
    ? "#ffffff"
    : paper;
}

/** Rasterize a freshly reflowed SVG onto an offscreen canvas. */
export async function exportPlotPng(
  input: PlotExportInput,
  options: ExportPngOptions = {},
): Promise<Blob> {
  const scale = options.scale ?? 2;
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new RangeError("PNG export scale must be a positive finite number.");
  }
  const width = options.width ?? input.width;
  const height = options.height ?? input.height;
  const source = exportPlotSvg(input, options);
  const background = pngBackground(source, options.background);
  const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
  try {
    await document.fonts.ready;
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("PNG export requires a 2D canvas context.");
    if (background !== "none" && background !== "transparent") {
      context.fillStyle = background;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    // shortcut: this package's DOM lib predates Promise.withResolvers; adopt it when the target advances.
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/png");
    });
    if (blob === null) throw new Error("The browser could not encode the plot as PNG.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
