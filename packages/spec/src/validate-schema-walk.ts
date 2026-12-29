/**
 * Instance-path helpers for tier-1 validation error mapping.
 *
 * JSON-pointer reads against the validated value and union-member descriptor
 * types. Schema-node inspection lives in validate-compact-errors.ts.
 * Used only by validate-map-*.ts — not public package surface.
 */

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function lastSegment(path: string): string {
  const i = path.lastIndexOf("/");
  return i === -1 ? path : path.slice(i + 1);
}

export function pathSegments(path: string): string[] {
  return path.split("/").filter((s) => s.length > 0);
}

/** JSON-pointer get (instancePath form: `/a/b/0`). */
export function pointerGet(root: unknown, path: string): unknown {
  if (path === "" || path === "/") return root;
  let cur: unknown = root;
  for (const seg of pathSegments(path)) {
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur)) {
      const i = Number(seg);
      cur = Number.isInteger(i) ? cur[i] : undefined;
      continue;
    }
    if (!isRecord(cur)) return undefined;
    cur = cur[seg];
  }
  return cur;
}

export interface UnionMemberInfo {
  refs: string[];
  consts: string[];
  allConst: boolean;
}
