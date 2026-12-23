/** Shared helpers of the live SVG tests. */
import { sceneToSVGString, type Scene } from "@ggts-sh/core/headless";

export function freshContainer(): HTMLElement {
  const el = document.createElement("div");
  document.body.append(el);
  return el;
}

/** Parse the fresh-render string of a scene for structural comparison. */
export function freshSvg(scene: Scene): Element {
  const holder = document.createElement("div");
  holder.innerHTML = sceneToSVGString(scene);
  return holder.firstElementChild!;
}

/** Count attribute, text, and node mutations under root during fn(). */
export function observedWrites(root: Element, fn: () => void): number {
  const observer = new MutationObserver(() => {});
  observer.observe(root, { attributes: true, childList: true, characterData: true, subtree: true });
  fn();
  const count = observer.takeRecords().length;
  observer.disconnect();
  return count;
}
