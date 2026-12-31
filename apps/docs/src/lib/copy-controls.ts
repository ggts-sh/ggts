/**
 * Behavior of every copy control on the site. The root layout attaches it once;
 * `code-block.ts` gives the markup.
 */
import { copyText } from "./clipboard";
import { CHECK_ICON_SVG, COPY_ICON_SVG } from "./copy-icons";

const RESET_MS = 2000;
const COPIED = "Copied";
const MANUAL = "Clipboard unavailable. Text selected for manual copy.";

function show(
  button: HTMLButtonElement,
  status: Element,
  { icon, label, message }: { icon: string; label: string; message: string },
): void {
  const glyph = button.querySelector("svg");
  if (glyph !== null) glyph.outerHTML = icon;
  button.setAttribute("aria-label", label);
  status.textContent = message;
}

/** Svelte attachment: copies the `[data-copy-source]` text of the clicked block. */
export function attachCopyControls(node: HTMLElement): () => void {
  const timers = new Map<HTMLButtonElement, ReturnType<typeof setTimeout>>();

  async function copy(button: HTMLButtonElement): Promise<void> {
    const block = button.closest("[data-copy-block]");
    const source = block?.querySelector("[data-copy-source]");
    const status = block?.querySelector('[role="status"]');
    if (!source || !status) throw new Error("copy control outside a copy block");

    clearTimeout(timers.get(button));
    const idle = { icon: COPY_ICON_SVG, label: button.dataset["copy"] ?? "", message: "" };
    if ((await copyText(source.textContent ?? "", source)) === "manual") {
      show(button, status, { ...idle, message: MANUAL });
      return;
    }
    show(button, status, { icon: CHECK_ICON_SVG, label: COPIED, message: COPIED });
    timers.set(
      button,
      setTimeout(() => {
        show(button, status, idle);
      }, RESET_MS),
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
