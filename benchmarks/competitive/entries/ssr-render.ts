export interface SsrRender {
  bytes: number;
  marks: number;
  /** The opening tag of the chart. `measure-ssr.ts` reads its size. */
  svgTag: string;
  head: string;
}

export function ssrRender(markup: string, mark: "circle" | "path"): SsrRender {
  return {
    bytes: markup.length,
    marks: (markup.match(mark === "circle" ? /<circle[\s>]/g : /<path[\s>]/g) ?? []).length,
    svgTag: /<svg[^>]*>/.exec(markup)?.[0] ?? "",
    head: markup.slice(0, 300),
  };
}
