/**
 * The Markdown renderer of the guides: headings, paragraphs, lists, tables,
 * fenced code, inline code, links, and three directives.
 *
 * - `:::switch <label>` … `:::` shows one of its sections at a time. Each
 *   heading at the level of the first one starts a section.
 * - `:::code` … `:::` shows one of its code fences at a time.
 * - `:::chart <name>` draws a chart of the site.
 *
 * An `install` fence holds package names and gives the command for each
 * package manager. `## Title {#old-id}` keeps an old id of a heading.
 */
import {
  codeBlockHtml,
  codeSwitchHtml,
  promptCalloutHtml,
  switchOptionsHtml,
  type CodeOption,
  type SwitchOption,
} from "../apps/docs/src/lib/code-block";
import { escapeHtml } from "./highlight-code";
import { INSTALL_LABEL, installCommands } from "../apps/docs/src/lib/install-commands";

const LANGUAGE_LABELS: Readonly<Record<string, string>> = {
  r: "R ggplot2",
  tsx: "React",
  svelte: "Svelte",
  ts: "TypeScript",
};

function inline(s: string, base: string): string {
  let out = escapeHtml(s);
  out = out.replaceAll(/`([^`]+)`/g, (_m, code: string) => `<code>${code}</code>`);
  out = out.replaceAll(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    (_m, text: string, href: string) =>
      `<a href="${href.startsWith("/") ? `${base}${href}` : href}">${text}</a>`,
  );
  out = out.replaceAll(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return out;
}

function createHeadingId(): (text: string) => string {
  const headingCounts = new Map<string, number>();
  return (text: string): string => {
    const stem =
      text
        .replaceAll(/`([^`]+)`/g, "$1")
        .toLowerCase()
        .normalize("NFKD")
        .replaceAll(/[\u0300-\u036F]/g, "")
        .replaceAll(/[^a-z0-9]+/g, "-")
        .replaceAll(/^-|-$/g, "") || "section";
    const count = (headingCounts.get(stem) ?? 0) + 1;
    headingCounts.set(stem, count);
    return count === 1 ? stem : `${stem}-${String(count)}`;
  };
}

/** The title of a heading, and the old ids in `{#…}` at its end. */
function splitHeading(text: string): { title: string; oldIds: string[] } {
  const [, title = text, ids = ""] = /^(.*?) \{((?:#[a-z0-9-]+ ?)+)\}$/.exec(text) ?? [];
  return { title, oldIds: [...ids.matchAll(/#([a-z0-9-]+)/g)].map((match) => match[1]!) };
}

function headingText(markdown: string): string {
  return markdown
    .replaceAll(/`([^`]+)`/g, "$1")
    .replaceAll(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replaceAll("**", "");
}

export interface MarkdownHeading {
  level: number;
  id: string;
  title: string;
}

function openFence(line: string): { length: number; close: RegExp } | undefined {
  const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
  if (match === null) return undefined;
  const [, marker = "", info = ""] = match;
  if (marker.startsWith("`") && info.includes("`")) return undefined;
  return {
    length: marker.length,
    close: new RegExp(`^ {0,3}${marker[0]!}{${String(marker.length)},}\\s*$`),
  };
}

/** Extract the exact heading ids used by renderMarkdown for page navigation. */
export function extractMarkdownHeadings(md: string): MarkdownHeading[] {
  const headingId = createHeadingId();
  const headings: MarkdownHeading[] = [];
  let fence: { close: RegExp } | undefined;
  for (const line of md.split("\n")) {
    if (fence !== undefined) {
      if (fence.close.test(line)) fence = undefined;
      continue;
    }
    const opened = openFence(line);
    if (opened !== undefined) {
      fence = opened;
      continue;
    }
    const heading = /^(#{1,4}) (.*)$/.exec(line);
    if (heading === null) continue;
    const { title } = splitHeading(heading[2]!);
    headings.push({
      level: heading[1]!.length,
      id: headingId(title),
      title: headingText(title),
    });
  }
  return headings;
}

/** The cells of one table row. `\|` is a pipe in a cell. */
function tableCells(line: string): string[] {
  return line
    .trim()
    .replaceAll(/^\||\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replaceAll("\\|", "|"));
}

function isComparisonTable(headers: readonly string[]): boolean {
  return (
    headers.length === 2 &&
    headers[1] === "ggts" &&
    (headers[0] === "ggplot2" || headers[0] === "R")
  );
}

function tableHtml(lines: readonly string[], base: string): string {
  const [head = "", rule = "", ...body] = lines;
  if (!/^[|\s:-]+$/.test(rule)) throw new Error(`A table needs a rule below its header: ${head}`);
  const headers = tableCells(head);
  const tableClass = isComparisonTable(headers) ? ' class="table-compare"' : "";
  const row = (cells: readonly string[], open: string, close: string): string =>
    `<tr>${cells.map((cell) => `${open}${inline(cell, base)}${close}`).join("")}</tr>`;
  return `<div class="table-wrap"><table${tableClass}><thead>${row(headers, '<th scope="col">', "</th>")}</thead><tbody>${body
    .map((line) => row(tableCells(line), "<td>", "</td>"))
    .join("")}</tbody></table></div>`;
}

/** What the blocks of one page share. */
interface PageContext {
  base: string;
  chart: (name: string) => string;
  headingId: (text: string) => string;
  /** The radio inputs of one group share a name. */
  groupName: () => string;
}

/** The index of the line that closes the block at `start`. */
function closingLine(lines: readonly string[], start: number, marker: string): number {
  let depth = 0;
  for (let index = start + 1; index < lines.length; index++) {
    const line = lines[index]!.trimEnd();
    if (line === marker) {
      if (depth === 0) return index;
      depth -= 1;
    } else if (/^:::(?:switch|code)\b/.test(line) && marker === ":::") {
      depth += 1;
    }
  }
  throw new Error(`Not closed: ${lines[start]!}`);
}

function fenceLanguage(line: string, markerLength = 3): string {
  const [language = ""] = line.slice(markerLength).trim().split(/\s+/);
  return /^[a-z0-9-]*$/i.test(language) ? language : "";
}

function fenceHtml(language: string, source: string, page: PageContext): string {
  if (language === "prompt") return promptCalloutHtml(source);
  if (language !== "install") return codeBlockHtml(source, language);
  return codeSwitchHtml(page.groupName(), INSTALL_LABEL, installCommands(source), "install");
}

/** `:::code` holds code fences and blank lines. */
function codeDirectiveHtml(lines: readonly string[], page: PageContext): string {
  const options: CodeOption[] = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    if (line.trim() === "") continue;
    if (!line.startsWith("```")) throw new Error(`:::code holds code fences only: ${line}`);
    const end = closingLine(lines, index, "```");
    const language = fenceLanguage(line);
    options.push({
      value: language,
      label: LANGUAGE_LABELS[language] ?? language,
      language,
      code: lines.slice(index + 1, end).join("\n"),
    });
    index = end;
  }
  if (options.length === 0) throw new Error(":::code holds no code fence");
  return codeSwitchHtml(page.groupName(), "Language", options, "language");
}

function collectSharedCharts(slices: readonly (readonly string[])[]): Map<string, number[]> {
  const owners = new Map<string, number[]>();
  for (const [index, slice] of slices.entries()) {
    let inFence = false;
    let depth = 0;
    const seen = new Set<string>();
    for (const line of slice) {
      if (line.startsWith("```")) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;
      if (/^:::(?:switch|code)\b/.test(line)) {
        depth += 1;
        continue;
      }
      if (line.trimEnd() === ":::" && depth > 0) {
        depth -= 1;
        continue;
      }
      if (depth > 0) continue;
      const match = /^:::chart\s+(.+)$/.exec(line);
      if (match === null) continue;
      const name = match[1]!;
      if (seen.has(name)) continue;
      seen.add(name);
      const list = owners.get(name) ?? [];
      list.push(index + 1);
      owners.set(name, list);
    }
  }
  for (const [name, list] of owners) {
    if (list.length < 2) owners.delete(name);
  }
  return owners;
}

/** `:::switch` holds sections. Each heading at the level of the first one starts a section. */
function switchDirectiveHtml(label: string, lines: readonly string[], page: PageContext): string {
  const first = lines.find((line) => line.trim() !== "") ?? "";
  const marker = /^#+ /.exec(first)?.[0];
  if (marker === undefined) throw new Error(`:::switch starts with a heading, not with: ${first}`);
  const starts = lines.flatMap((line, index) => (line.startsWith(marker) ? [index] : []));
  const slices = starts.map((start, position) => lines.slice(start, starts[position + 1]));
  const shared = collectSharedCharts(slices);
  const suppressed = shared.size === 0 ? undefined : new Set(shared.keys());
  const options: SwitchOption[] = [];
  const panels = slices.map((slice) => {
    const html = blocksHtml(slice, page, suppressed);
    const id = /^<h\d id="([^"]+)"/.exec(html[0]!)![1]!;
    options.push({ value: id, label: headingText(slice[0]!.slice(marker.length)) });
    return `<section class="switch-panel" aria-labelledby="${id}">${html.join("\n")}</section>`;
  });
  const sharedCharts = [...shared].flatMap(([name, indices]) => {
    const rendered = page.chart(name);
    if (rendered === "") return [];
    const attrs = indices.map((i) => `data-in-${String(i)}`).join(" ");
    return [`<div class="switch-chart" ${attrs}>${rendered}</div>`];
  });
  return `<div class="switch">${switchOptionsHtml(page.groupName(), label, options)}${panels.join("")}${sharedCharts.join("")}</div>`;
}

type TextKind = "paragraph" | "list" | "table";

function textKind(line: string, previous: TextKind | undefined): TextKind {
  if (line.startsWith("- ") || (previous === "list" && line.startsWith("  "))) return "list";
  return line.startsWith("|") ? "table" : "paragraph";
}

function textHtml(kind: TextKind, lines: readonly string[], base: string): string {
  if (kind === "table") return tableHtml(lines, base);
  if (kind === "paragraph") return `<p>${inline(lines.join(" "), base)}</p>`;
  const items = lines
    .map((line) => (line.startsWith("- ") ? `\n${line.slice(2)}` : ` ${line.trim()}`))
    .join("")
    .trim()
    .split("\n");
  return `<ul>${items.map((item) => `<li>${inline(item, base)}</li>`).join("")}</ul>`;
}

/** Consecutive lines of one kind: a paragraph, a list, or a table. */
function textBlocksHtml(lines: readonly string[], base: string): string[] {
  const blocks: { kind: TextKind; lines: string[] }[] = [];
  for (const line of lines) {
    const last = blocks.at(-1);
    const kind = textKind(line, last?.kind);
    if (last?.kind === kind) last.lines.push(line);
    else blocks.push({ kind, lines: [line] });
  }
  return blocks.map((block) => textHtml(block.kind, block.lines, base));
}

function blocksHtml(
  lines: readonly string[],
  page: PageContext,
  suppressedCharts?: ReadonlySet<string>,
): string[] {
  const html: string[] = [];
  let text: string[] = [];
  const flush = () => {
    html.push(...textBlocksHtml(text, page.base));
    text = [];
  };
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    const [, marks, heading] = /^(#{1,4}) (.*)$/.exec(line) ?? [];
    const [, directive, argument = ""] = /^:::(\w*)\s*(.*)$/.exec(line) ?? [];
    const opened = openFence(line);
    if (opened !== undefined) {
      flush();
      let end = index + 1;
      while (end < lines.length && !opened.close.test(lines[end]!)) end += 1;
      if (end === lines.length) throw new Error(`Not closed: ${line}`);
      html.push(
        fenceHtml(
          fenceLanguage(line.trimStart(), opened.length),
          lines.slice(index + 1, end).join("\n"),
          page,
        ),
      );
      index = end;
    } else if (directive === "chart") {
      flush();
      if (suppressedCharts?.has(argument) !== true) html.push(page.chart(argument));
    } else if (directive === "switch" || directive === "code") {
      flush();
      const end = closingLine(lines, index, ":::");
      const body = lines.slice(index + 1, end);
      html.push(
        directive === "code"
          ? codeDirectiveHtml(body, page)
          : switchDirectiveHtml(argument, body, page),
      );
      index = end;
    } else if (directive !== undefined) {
      throw new Error(`Unknown directive: ${line}`);
    } else if (marks !== undefined && heading !== undefined) {
      flush();
      const tag = `h${String(marks.length)}`;
      const { title, oldIds } = splitHeading(heading);
      const old = oldIds.map((id) => `<span id="${id}"></span>`).join("");
      html.push(`<${tag} id="${page.headingId(title)}">${old}${inline(title, page.base)}</${tag}>`);
    } else if (line.trim() === "") {
      flush();
    } else {
      text.push(line);
    }
  }
  flush();
  return html;
}

/** Render the Markdown subset of the guides to HTML. Without `chart`, the HTML has no charts. */
export function renderMarkdown(
  md: string,
  base = "",
  chart: PageContext["chart"] = () => "",
): string {
  let groups = 0;
  return blocksHtml(md.split("\n"), {
    base,
    chart,
    headingId: createHeadingId(),
    groupName: () => `switch-${String(++groups)}`,
  }).join("\n");
}
