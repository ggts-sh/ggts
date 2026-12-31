/**
 * Behavior of every copy control on the site. The root layout attaches it once;
 * `code-block.ts` gives the markup.
 */
import { copyText } from "./clipboard";
import { CHECK_ICON_SVG, COPY_ICON_SVG } from "./copy-icons";

const COPIED = { message: "Copied", ms: 2000 };
/** This message is in the flow of the page, so it does not cover the text to copy. */
const MANUAL = { message: "Clipboard unavailable. Text selected for manual copy.", ms: 8000 };

function show(button: HTMLButtonElement, icon: string, label: string): void {
  const glyph = button.querySelector("svg");
  if (glyph !== null) glyph.outerHTML = icon;
  button.setAttribute("aria-label", label);
}

/** Svelte attachment: copies the `[data-copy-source]` text of the clicked block. */
export function attachCopyControls(node: HTMLElement): () => void {
  const timers = new Map<HTMLButtonElement, ReturnType<typeof setTimeout>>();

  async function copy(button: HTMLButtonElement): Promise<void> {
    const label = button.dataset["copy"];
    const block = button.closest("[data-copy-block]");
    const source = block?.querySelector("[data-copy-source]");
    const status = block?.querySelector('[role="status"]');
    if (label === undefined || !source || !status)
      throw new Error("copy control outside a copy block");

    clearTimeout(timers.get(button));
    const copied = (await copyText(source.textContent, source)) === "copied";
    const { message, ms } = copied ? COPIED : MANUAL;
    show(button, copied ? CHECK_ICON_SVG : COPY_ICON_SVG, copied ? message : label);
    status.classList.toggle("copy-status-manual", !copied);
    status.textContent = message;
    timers.set(
      button,
      setTimeout(() => {
        show(button, COPY_ICON_SVG, label);
        status.textContent = "";
      }, ms),
    );
  }

  function onClick(event: MouseEvent): void {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>("button[data-copy]");
    if (button !== null) void copy(button);
  }

  node.addEventListener("click", onClick);
  return () => {
    node.removeEventListener("click", onClick);
    for (const timer of timers.values()) clearTimeout(timer);
  };
}
