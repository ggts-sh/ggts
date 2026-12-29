/**
 * Internal geom layer registration with explicit param-key list.
 *
 * Generated <Geom*> shells import this module directly with their own inlined
 * param keys so consumers do not bundle the full 49-geom GEOM_PARAM_KEYS map.
 * Public callers use createGeomLayer() in ./factory.svelte.js.
 */
import type {
  AesInput,
  DataInput,
  GeomName,
  PositionName,
  PositionParams,
  RenderBackend,
  StatName,
} from "@ggts-sh/spec";

import { registerLayer } from "./registry.svelte.js";

export interface GeomProps {
  /** Layer-level aes (bare-string shorthand allowed); merges over plot aes. */
  aes?: AesInput;
  /** Optional layer-local data (#589); inherits plot data when omitted. */
  data?: DataInput | readonly Record<string, unknown>[];
  /** Stat override (geoms with more than one stat, e.g. errorbar summary). */
  stat?: StatName;
  /** Position override (per-geom subset; normalize/validate enforce it). */
  position?: PositionName;
  /** Jitter/nudge parameters (point/text layers). */
  positionParams?: PositionParams;
  /** Rendering backend hint ("svg" | "canvas" | "auto"). */
  render?: RenderBackend;
  /**
   * `false` excludes this layer from inspection (#1065): its marks never
   * become tooltip, hover, or keyboard candidates. For background bands and
   * other decoration, which otherwise capture the pointer everywhere they are
   * painted.
   */
  inspect?: false;
}

/**
 * Register a geom layer from a component's live props proxy (passed as an
 * accessor so the proxy is only read lazily, inside the descriptor's getters).
 */
export function registerGeomLayer(
  geom: GeomName,
  getProps: () => GeomProps,
  paramKeys: readonly string[],
): void {
  registerLayer({
    geom,
    get stat() {
      return getProps().stat;
    },
    get aes() {
      return getProps().aes;
    },
    get data() {
      return getProps().data;
    },
    get position() {
      return getProps().position;
    },
    get positionParams() {
      return getProps().positionParams;
    },
    get render() {
      return getProps().render;
    },
    get inspect() {
      return getProps().inspect;
    },
    get params() {
      const props = getProps() as Record<string, unknown>;
      const params: Record<string, unknown> = {};
      for (const key of paramKeys) {
        const value = props[key];
        if (value !== undefined) params[key] = value;
      }
      return Object.keys(params).length > 0 ? params : undefined;
    },
  });
}
