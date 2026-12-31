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

/** The `pre` scrolls wide code, so the keyboard must reach it. */
export function codeBlockHtml(source: string, language = "", title?: string): string {
  const heading =
    title === undefined ? "" : `<div class="code-block-title">${escapeHtml(title)}</div>`;
  return `<div class="code-block" data-copy-block>${heading}${COPY_CODE_CONTROL}<pre tabindex="0" data-copy-source>${highlightedCode(source, language)}</pre>${COPY_STATUS}</div>`;
}

/** Text for an agent, not for a shell: reading type on a card, with a label. */
export function promptCalloutHtml(prompt: string): string {
  return `<div class="prompt-callout" role="group" aria-label="Agent prompt" data-copy-block><div class="prompt-callout-bar"><span class="prompt-callout-label" aria-hidden="true">Agent prompt</span><button type="button" class="prompt-callout-copy" data-copy="Copy prompt" aria-label="Copy prompt">${COPY_ICON_SVG}<span aria-hidden="true">Copy prompt</span></button></div><p data-copy-source>${escapeHtml(prompt)}</p>${COPY_STATUS}</div>`;
}
