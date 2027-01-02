/**
 * Connects the switches of a page to its address and to each other. The
 * switches work without this script: `code-block.ts` gives the markup.
 */
import { replaceState } from "$app/navigation";
import { page } from "$app/state";

/** Svelte attachment for an element that holds switches. */
export function attachSwitches(node: HTMLElement): () => void {
  /** Select the options of the section in the address, then scroll to it. */
  function showAddress(): void {
    const id = location.hash.slice(1);
    const target = id === "" ? null : node.querySelector(`#${CSS.escape(id)}`);
    if (target === null) return;
    let changed = false;
    for (
      let panel = target.closest<HTMLElement>(".switch-panel[aria-labelledby]");
      panel !== null;
      panel = panel.parentElement?.closest<HTMLElement>(".switch-panel[aria-labelledby]") ?? null
    ) {
      const heading = panel.getAttribute("aria-labelledby")!;
      const input = node.querySelector<HTMLInputElement>(`input[type="radio"][value="${heading}"]`);
      if (input === null || input.checked) continue;
      input.checked = true;
      changed = true;
    }
    if (changed) target.scrollIntoView();
  }

  function onChange({ target }: Event): void {
    if (!(target instanceof HTMLInputElement) || target.type !== "radio") return;
    const { sync } = target.dataset;
    if (sync !== undefined) {
      for (const input of node.querySelectorAll<HTMLInputElement>(
        `input[data-sync="${CSS.escape(sync)}"]`,
      ))
        if (input.value === target.value) input.checked = true;
    } else if (node.querySelector(`#${CSS.escape(target.value)}`) !== null) {
      const url = new URL(location.href);
      url.hash = target.value;
      replaceState(url, page.state);
      const switcher = target.closest<HTMLElement>(".switch:not(.switch-code)");
      const header = document.querySelector<HTMLElement>(".site-header");
      if (switcher !== null) {
        const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
        const delta = switcher.getBoundingClientRect().top - headerBottom;
        if (delta < -1) {
          window.scrollTo({ top: Math.max(0, window.scrollY + delta), behavior: "instant" });
        }
      }
    }
  }

  showAddress();
  node.addEventListener("change", onChange);
  addEventListener("hashchange", showAddress);
  return () => {
    node.removeEventListener("change", onChange);
    removeEventListener("hashchange", showAddress);
  };
}
