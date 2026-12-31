import { onDestroy } from "svelte";

/** State of a button that copies a text which is not on the page. */
export class CopyText {
  status = $state<"idle" | "copied" | "failed">("idle");
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    onDestroy(() => {
      clearTimeout(this.#timer);
    });
  }

  /** Safari permits a write after a request only if the item holds the promise. */
  async copy(text: Promise<string>): Promise<void> {
    clearTimeout(this.#timer);
    try {
      const blob = text.then((value) => new Blob([value], { type: "text/plain" }));
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      this.status = "copied";
    } catch {
      this.status = "failed";
    }
    this.#timer = setTimeout(() => {
      this.status = "idle";
    }, 8000);
  }
}
