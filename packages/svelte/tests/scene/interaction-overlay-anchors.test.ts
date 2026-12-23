import { describe, expect, it } from "vitest";

import InteractionOverlay from "../../src/lib/scene/InteractionOverlay.svelte";
import type { PresentationAnchor } from "../../src/lib/selection/selection.js";
import { render } from "../helpers/render.js";

const anchors = (n: number, chrome: PresentationAnchor["chrome"]): PresentationAnchor[] =>
  Array.from({ length: n }, (_, x) => ({ x, y: 0, chrome }));

describe("InteractionOverlay anchors", () => {
  for (const [prop, ring] of [
    ["selectedAnchors", "gg-selected-ring"],
    ["emphasizedAnchors", "gg-emphasized-ring"],
  ] as const)
    it(`makes DOM nodes only for the ${prop} that it draws`, () => {
      const nodes = (list: PresentationAnchor[]) => {
        const { container } = render(InteractionOverlay, { width: 200, height: 100, [prop]: list });
        const walker = document.createTreeWalker(container, NodeFilter.SHOW_ALL);
        let count = 0;
        while (walker.nextNode() !== null) count += 1;
        return { count, rings: [...container.querySelectorAll(`.${ring}`)] };
      };
      const mixed = nodes([...anchors(500, "none"), { x: 7, y: 9, chrome: "ring" }]);
      expect(mixed.rings.map((element) => element.getAttribute("cx"))).toEqual(["7"]);
      expect(mixed.count).toBe(nodes([{ x: 7, y: 9, chrome: "ring" }]).count);
    });
});
