/** Unit tests for shared minimal-move DOM focus reordering. */
import { describe, expect, it } from "bun:test";
import { fromAny } from "@total-typescript/shoehorn";

import { reorderFocusItems, type FocusReorderItem } from "../../src/dom/index.js";

interface FakeNode {
  id: string;
  parent: FakeGroup | null;
  readonly nextSibling: FakeNode | null;
}

class FakeGroup {
  children: FakeNode[] = [];
  moves: [string, string | null][] = [];

  get firstChild(): FakeNode | null {
    return this.children[0] ?? null;
  }

  insertBefore(node: FakeNode, ref: FakeNode | null): FakeNode {
    this.moves.push([node.id, ref?.id ?? null]);
    const currentIndex = this.children.indexOf(node);
    if (currentIndex !== -1) this.children.splice(currentIndex, 1);
    if (ref === null) {
      this.children.push(node);
    } else {
      const refIndex = this.children.indexOf(ref);
      this.children.splice(refIndex, 0, node);
    }
    return node;
  }
}

function makeGroup(count: number) {
  const group = new FakeGroup();
  const nodes: FakeNode[] = Array.from({ length: count }, (_, i) => ({
    id: `n${i}`,
    parent: group,
    get nextSibling() {
      const idx = group.children.indexOf(this);
      return idx === -1 ? null : (group.children[idx + 1] ?? null);
    },
  }));
  group.children = [...nodes];
  return { group, nodes };
}

interface TestItem extends FocusReorderItem {
  id: string;
  raised: boolean;
}

describe("reorderFocusItems", () => {
  it("moves only items whose raised flag changed while keeping relative data order", () => {
    const { group, nodes } = makeGroup(6);
    const items: TestItem[] = nodes.map((node, i) => ({
      id: node.id,
      element: fromAny<Element>(node),
      raised: i === 0 || i === 4,
    }));
    // Move initial raised items (0, 4) to the end.
    reorderFocusItems(fromAny<Element>(group), items, new Set([items[0]!, items[4]!]));
    expect(group.children.map((n) => n.id)).toEqual(["n1", "n2", "n3", "n5", "n0", "n4"]);
    expect(group.moves).toHaveLength(2);

    // Shift focus from n0 to n2: only n0 (lowered) and n2 (raised) move.
    group.moves = [];
    items[0]!.raised = false;
    items[2]!.raised = true;
    reorderFocusItems(fromAny<Element>(group), items, new Set([items[0]!, items[2]!]));
    expect(group.children.map((n) => n.id)).toEqual(["n0", "n1", "n3", "n5", "n2", "n4"]);
    expect(group.moves).toHaveLength(2);
  });

  it("restores data order when all raised items are lowered", () => {
    const { group, nodes } = makeGroup(4);
    const items: TestItem[] = nodes.map((node, i) => ({
      id: node.id,
      element: fromAny<Element>(node),
      raised: i === 1,
    }));
    reorderFocusItems(fromAny<Element>(group), items, new Set([items[1]!]));
    expect(group.children.map((n) => n.id)).toEqual(["n0", "n2", "n3", "n1"]);

    group.moves = [];
    items[1]!.raised = false;
    reorderFocusItems(fromAny<Element>(group), items, new Set([items[1]!]));
    expect(group.children.map((n) => n.id)).toEqual(["n0", "n1", "n2", "n3"]);
    expect(group.moves).toHaveLength(1);
  });
});
