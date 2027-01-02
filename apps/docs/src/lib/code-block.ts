/**
 * Markup of the docs code surfaces. The guide renderer (`scripts/guide-markdown.ts`)
 * and the Svelte components use the same strings, so the copy control of each block
 * has one place, one label, and one status message. `attachCopyControls` gives them
 * their behavior.
 */
import { escapeHtml, highlightCodeToHtml } from "../../../../scripts/highlight-code";
import { COPY_ICON_SVG } from "./copy-icons";

/** The message of a copy control. It is the last child of its `[data-copy-block]`. */
export const COPY_STATUS = '<p class="copy-status" role="status"></p>';

/** `data-copy` holds the label that the control returns to after a copy. */
export const COPY_CODE_CONTROL = `<button type="button" class="copy-button" data-copy="Copy code" aria-label="Copy code">${COPY_ICON_SVG}</button>`;

export function highlightedCode(source: string, language: string): string {
  const languageClass = language === "" ? "hljs" : `hljs language-${escapeHtml(language)}`;
  return `<code class="${languageClass}">${highlightCodeToHtml(source, language)}</code>`;
}

function codePreHtml(source: string, language: string): string {
  return `<pre tabindex="0" data-copy-source>${highlightedCode(source, language)}</pre>`;
}

/** The `pre` scrolls wide code, so the keyboard must reach it. */
export function codeBlockHtml(source: string, language = "", title?: string): string {
  const heading =
    title === undefined ? "" : `<div class="code-block-title">${escapeHtml(title)}</div>`;
  return `<div class="code-block" data-copy-block>${heading}${COPY_CODE_CONTROL}${codePreHtml(source, language)}${COPY_STATUS}</div>`;
}

/** Text for an agent, not for a shell: reading type on a card, with a label. */
export function promptCalloutHtml(prompt: string): string {
  return `<div class="prompt-callout" role="group" aria-label="Agent prompt" data-copy-block><div class="prompt-callout-bar"><span class="prompt-callout-label" aria-hidden="true">Agent prompt</span><button type="button" class="prompt-callout-copy" data-copy="Copy prompt" aria-label="Copy prompt">${COPY_ICON_SVG}<span aria-hidden="true">Copy prompt</span></button></div><p data-copy-source>${escapeHtml(prompt)}</p>${COPY_STATUS}</div>`;
}

export interface SwitchOption {
  /** The id of the section that the option shows, or the name of a tool or language. */
  value: string;
  label: string;
}

export interface CodeOption extends SwitchOption {
  language: string;
  code: string;
}

/**
 * Radio inputs, so the arrow keys and the first choice work without a script.
 * `switch.css` shows the panel at the position of the checked input.
 */
export function switchOptionsHtml(
  name: string,
  label: string,
  options: readonly SwitchOption[],
  sync?: string,
): string {
  if (options.length > 5) throw new Error("switch.css has rules for five options");
  const shared = sync === undefined ? "" : ` data-sync="${escapeHtml(sync)}"`;
  const inputs = options.map(
    (option, index) =>
      `<label><input type="radio" name="${name}" value="${escapeHtml(option.value)}"${shared}${index === 0 ? " checked" : ""}><span>${escapeHtml(option.label)}</span></label>`,
  );
  return `<div class="switch-options" role="radiogroup" aria-label="${escapeHtml(label)}">${inputs.join("")}</div>`;
}

/** One code block at a time. Groups with the same `sync` name change together. */
export function codeSwitchHtml(
  name: string,
  label: string,
  options: readonly CodeOption[],
  sync?: string,
): string {
  const panels = options.map(
    ({ code, language }) =>
      `<div class="switch-panel"><div class="code-block">${codePreHtml(code, language)}</div></div>`,
  );
  return `<div class="switch switch-code" data-copy-block><div class="switch-code-bar">${switchOptionsHtml(name, label, options, sync)}${COPY_CODE_CONTROL}</div><div class="switch-code-panels">${panels.join("")}</div>${COPY_STATUS}</div>`;
}
