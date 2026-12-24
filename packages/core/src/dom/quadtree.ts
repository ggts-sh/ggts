/**
 * Static point quadtree for the hit index and CandidateStore nearest/queryRect.
 *
 * HAND-ROLLED, not a d3-quadtree port (documented decision): consumers only
 * need build-once + radius/rect queries over immutable plot-px positions —
 * d3-quadtree's incremental add/remove/cover machinery is dead weight here,
 * and zero runtime dependencies is a project constraint (`typebox` is
 * the only one). The structure is the classic recursive bucket quadtree: leaf
 * buckets of 16, max depth 12, bbox pruning on every visit. Build is O(n log n):
 * each level moves the points of a node into its quadrants. Queries are O(log n + k). Pure (no DOM) — safe from the core pure entry.
 */

interface QuadNode {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Range of the points in the list of ids. A leaf holds them in ascending order. */
  start: number;
  end: number;
  /** Undefined in a leaf. */
  children: QuadNode[] | undefined;
}

const BUCKET = 16;
const MAX_DEPTH = 12;

export class StaticQuadtree {
  readonly #xs: Float64Array;
  readonly #ys: Float64Array;
  /** Point indices, sorted by leaf. */
  readonly #ids: Uint32Array;
  readonly #root: QuadNode | null;

  /** Build from parallel plot-px coordinate arrays (NaN entries skipped). */
  constructor(xs: Float64Array, ys: Float64Array) {
    this.#xs = xs;
    this.#ys = ys;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    let count = 0;
    this.#ids = new Uint32Array(xs.length);
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i]!;
      const y = ys[i]!;
      if (Number.isNaN(x) || Number.isNaN(y)) continue;
      this.#ids[count++] = i;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
    if (x0 > x1) {
      this.#root = null;
      return;
    }
    // Square-ish, slightly padded bounds keep splits sane for skewed data.
    this.#root = {
      x0,
      y0,
      x1: x1 + 1e-6,
      y1: y1 + 1e-6,
      start: 0,
      end: count,
      children: undefined,
    };
    this.#split(this.#root, 0, new Uint32Array(count), new Uint8Array(count));
  }

  /** Move the points of a full node into its quadrants, and split these in turn. */
  #split(node: QuadNode, depth: number, moved: Uint32Array, quadrants: Uint8Array): void {
    const { x0, y0, x1, y1, start, end } = node;
    // The width is NaN for points at infinity, which no split can separate.
    if (end - start <= BUCKET || depth >= MAX_DEPTH || !(x1 - x0 > 1e-9)) return;
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const ids = this.#ids;
    const counts = [0, 0, 0, 0];
    for (let at = start; at < end; at++) {
      const id = ids[at]!;
      const quadrant = (this.#xs[id]! >= mx ? 1 : 0) + (this.#ys[id]! >= my ? 2 : 0);
      quadrants[at] = quadrant;
      counts[quadrant]!++;
    }
    const next = [start, 0, 0, 0];
    for (let q = 1; q < 4; q++) next[q] = next[q - 1]! + counts[q - 1]!;
    node.children = [];
    for (let q = 0; q < 4; q++) {
      if (counts[q] === 0) continue;
      node.children.push({
        x0: q & 1 ? mx : x0,
        y0: q & 2 ? my : y0,
        x1: q & 1 ? x1 : mx,
        y1: q & 2 ? y1 : my,
        start: next[q]!,
        end: next[q]! + counts[q]!,
        children: undefined,
      });
    }
    for (let at = start; at < end; at++) moved[next[quadrants[at]!]!++] = ids[at]!;
    ids.set(moved.subarray(start, end), start);
    for (const child of node.children) this.#split(child, depth + 1, moved, quadrants);
  }

  /** Nearest point within `radius` of (x, y), or -1. */
  nearestWithin(x: number, y: number, radius: number): number {
    let best = -1;
    let bestD2 = radius * radius;
    this.#visit(x - radius, y - radius, x + radius, y + radius, (i) => {
      const dx = this.#xs[i]! - x;
      const dy = this.#ys[i]! - y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = i;
      }
    });
    return best;
  }

  /** All point indices inside the axis-aligned rect (inclusive). */
  queryRect(x0: number, y0: number, x1: number, y1: number): number[] {
    const out: number[] = [];
    this.#visit(x0, y0, x1, y1, (i) => {
      const x = this.#xs[i]!;
      const y = this.#ys[i]!;
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) out.push(i);
    });
    return out;
  }

  #visit(x0: number, y0: number, x1: number, y1: number, fn: (index: number) => void): void {
    if (this.#root === null) return;
    const stack: QuadNode[] = [this.#root];
    while (stack.length > 0) {
      const node = stack.pop()!;
      if (node.x1 < x0 || node.x0 > x1 || node.y1 < y0 || node.y0 > y1) continue;
      if (node.children === undefined)
        for (let at = node.start; at < node.end; at++) fn(this.#ids[at]!);
      else for (const child of node.children) stack.push(child);
    }
  }
}
