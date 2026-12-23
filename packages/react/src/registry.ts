import { useHostLayoutEffect } from "./host-effect.js";
import { createContext, useContext, useRef, useState, useSyncExternalStore } from "react";

import type { Layer, MarkLayerDescriptor } from "@ggts-sh/compose";

export type HostCapabilityKind = "inspect";

type InspectCapabilityChild = Record<string, unknown>;

export type HostCapabilityValue = {
  readonly inspect: InspectCapabilityChild;
};

type CapabilityEntry<K extends HostCapabilityKind = HostCapabilityKind> = {
  readonly kind: K;
  get value(): HostCapabilityValue[K];
};

// Copy live descriptor getters at commit so a parent rerender with equivalent
// grammar does not retrain the plot or invoke onrender again. Data stays opaque.
function snapshotValue(value: unknown, field?: string): unknown {
  if (field === "data" || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => snapshotValue(item));
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, snapshotValue(item, key)]),
  );
}
function sameValue(a: unknown, b: unknown, field?: string): boolean {
  if (Object.is(a, b)) return true;
  if (
    field === "data" ||
    a === null ||
    b === null ||
    typeof a !== "object" ||
    typeof b !== "object"
  )
    return false;
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (!Array.isArray(a) && Object.getPrototypeOf(a) !== Object.prototype) return false;
  const left = Object.entries(a);
  const right = Object.entries(b);
  return (
    left.length === right.length &&
    left.every(
      ([key, value], index) =>
        right[index]?.[0] === key && sameValue(value, right[index]?.[1], key),
    )
  );
}

/** One copy of a prop for as long as its content is equal, so an inline prop does not retrain the plot. */
export function useEquivalent<T>(value: T): T | undefined {
  const kept = useRef<T>(undefined);
  if (!sameValue(kept.current, value)) kept.current = snapshotValue(value) as T;
  return kept.current;
}

let nextId = 0;

/** One GGPlot render. It is read once PlotSurface renders and stays open until React commits it. */
export type RenderPass = { open: boolean; read: boolean };

export class LayerRegistry {
  readonly #byId = new Map<number, Layer>();
  readonly #capabilities = new Map<number, CapabilityEntry>();
  readonly #committed = new Map<number, unknown>();
  readonly #pending = new Set<number>();
  /** Render-phase registrations that no layout effect has claimed, with their render pass. */
  readonly #unclaimed = new Map<number, RenderPass | null>();
  #pass: RenderPass = { open: false, read: false };
  #reading: RenderPass | null = null;
  #version = 0;
  #capabilityVersion = 0;
  #registrationCount = 0;
  readonly #listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  getSnapshot = (): number => this.#version + this.#capabilityVersion * 1_000_000;

  /** Changes only with the layers, so a new inline tooltip does not draw the plot again. */
  getLayerSnapshot = (): number => this.#version;

  #emit(): void {
    for (const listener of this.#listeners) listener();
  }

  register(descriptor: MarkLayerDescriptor): number {
    return this.registerPlotLayer({ kind: "mark", descriptor });
  }

  /** Snapshot bump only — never notify from the render path (React 19). */
  registerPlotLayer(layer: Layer): number {
    const id = nextId++;
    this.#byId.set(id, layer);
    this.#pending.add(id);
    this.#registrationCount += 1;
    this.#version += 1;
    return id;
  }

  registerCapability<K extends HostCapabilityKind>(
    kind: K,
    getValue: () => HostCapabilityValue[K],
  ): number {
    const id = nextId++;
    this.#capabilities.set(id, {
      kind,
      get value() {
        return getValue();
      },
    });
    this.#pending.add(id);
    this.#registrationCount += 1;
    this.#capabilityVersion += 1;
    return id;
  }

  #snapshot(id: number): unknown {
    return snapshotValue(this.#byId.get(id) ?? this.#capabilities.get(id)?.value);
  }

  /** GGPlot render: grammar children that render after this belong to the new pass. */
  beginPass(): RenderPass {
    this.#pass = { open: true, read: false };
    return this.#pass;
  }

  /** The pass a child render belongs to, or null when no PlotSurface render can read it. */
  get renderPass(): RenderPass | null {
    return this.#pass.open && !this.#pass.read ? this.#pass : null;
  }

  /** PlotSurface render: children from this open pass read their render values. */
  beginRead(pass: RenderPass): void {
    if (pass.open) pass.read = true;
    this.#reading = pass.open ? pass : null;
  }

  endRead(): void {
    this.#reading = null;
  }

  isReading(pass: RenderPass): boolean {
    return pass === this.#reading;
  }

  /** A render-phase registration: only PlotSurface in the same pass sees it until claimed. */
  provisional(id: number): number {
    this.#unclaimed.set(id, this.renderPass);
    this.#committed.set(id, this.#snapshot(id));
    return id;
  }

  /** Keep a render-phase registration; false when commit already dropped it. */
  claim(id: number): boolean {
    const isLayer = this.#byId.has(id);
    if (!isLayer && !this.#capabilities.has(id)) return false;
    if (!this.#unclaimed.has(id)) return true;
    const pass = this.#unclaimed.get(id);
    this.#unclaimed.delete(id);
    // A PlotSurface render already read this entry; for every other reader it is new.
    if (pass?.read === true) return true;
    if (isLayer) this.#version += 1;
    else this.#capabilityVersion += 1;
    this.#emit();
    return true;
  }

  /** PlotSurface commit: close its pass and drop registrations from discarded renders. */
  commit(pass: RenderPass): void {
    pass.open = false;
    for (const id of this.#unclaimed.keys()) this.unregister(id);
  }

  #visible(id: number): boolean {
    if (!this.#unclaimed.has(id)) return true;
    const pass = this.#unclaimed.get(id);
    return pass !== null && pass === this.#reading;
  }

  /** Mark a live descriptor whose committed props may have changed. */
  markPending(id: number): void {
    this.#pending.add(id);
  }

  /** Check pending descriptors against their last committed snapshot. */
  notify(): void {
    let changed: [number, unknown][] | undefined;
    for (const id of this.#pending) {
      const next = this.#snapshot(id);
      if (sameValue(this.#committed.get(id), next)) continue;
      (changed ??= []).push([id, next]);
    }
    this.#pending.clear();
    if (changed === undefined) return;
    for (const [id, value] of changed) {
      this.#committed.set(id, value);
      if (this.#byId.has(id)) this.#version += 1;
      else this.#capabilityVersion += 1;
    }
    this.#emit();
  }

  unregister(id: number): void {
    this.#pending.delete(id);
    this.#unclaimed.delete(id);
    this.#committed.delete(id);
    const removedLayer = this.#byId.delete(id);
    const removedCapability = this.#capabilities.delete(id);
    if (removedLayer) this.#version += 1;
    if (removedCapability) this.#capabilityVersion += 1;
    if (removedLayer || removedCapability) this.#emit();
  }

  get layers(): readonly Layer[] {
    const out: Layer[] = [];
    for (const [id, layer] of this.#byId) if (this.#visible(id)) out.push(layer);
    return out;
  }

  get markLayers(): readonly MarkLayerDescriptor[] {
    const out: MarkLayerDescriptor[] = [];
    for (const layer of this.layers) {
      if (layer.kind === "mark") out.push(layer.descriptor);
    }
    return out;
  }

  capabilities<K extends HostCapabilityKind>(kind: K): readonly HostCapabilityValue[K][] {
    const out: HostCapabilityValue[K][] = [];
    for (const [id, entry] of this.#capabilities) {
      if (entry.kind === kind && this.#visible(id)) out.push(entry.value);
    }
    return out;
  }

  get registrationCount(): number {
    return this.#registrationCount;
  }
}

export const PlotRegistryContext = createContext<LayerRegistry | null>(null);

function usePlotRegistry(): LayerRegistry | null {
  return useContext(PlotRegistryContext);
}

// PlotSurface's layout effect runs after every child's, so each committed child has claimed its
// render-phase entry by then.
export function useRegistryCommit(registry: LayerRegistry, pass: RenderPass): void {
  useHostLayoutEffect(() => {
    registry.commit(pass);
  });
}

export function useRegistryRevisions(registry: LayerRegistry) {
  let serverSnapshot = false;
  const revision = useSyncExternalStore(registry.subscribe, registry.getSnapshot, () => {
    serverSnapshot = true;
    return registry.getSnapshot();
  });
  const layerRevision = useSyncExternalStore(
    registry.subscribe,
    registry.getLayerSnapshot,
    registry.getLayerSnapshot,
  );
  return {
    revision,
    layerRevision,
    deferErrors: !serverSnapshot && typeof window !== "undefined",
  };
}

/**
 * A grammar child's value as the plot reads it. PlotSurface reads the value from its own GGPlot
 * render, so plot and child props stay consistent. Other reads get the value React committed,
 * never one from a render that is suspended or discarded.
 */
export function usePlotValue<T>(value: T): () => T {
  const registry = usePlotRegistry();
  const committed = useRef(value);
  const rendered = useRef({ value, pass: registry?.renderPass ?? null });
  rendered.current = { value, pass: registry?.renderPass ?? null };
  useHostLayoutEffect(() => {
    committed.current = value;
  });
  const [read] = useState(() => () => {
    const { value: renderValue, pass } = rendered.current;
    return pass !== null && registry?.isReading(pass) === true ? renderValue : committed.current;
  });
  return read;
}

// Children register during render so SSR, hydration and PlotSurface in the same render include
// them. A render React discards cannot unregister, so until a layout effect claims the entry, only
// PlotSurface in that render sees it, and the next PlotSurface commit drops it.
function useRegistration(register: (registry: LayerRegistry) => number): void {
  const registry = usePlotRegistry();
  const idRef = useRef<number | null>(null);
  if (registry !== null && idRef.current === null) {
    idRef.current = registry.provisional(register(registry));
  }
  useHostLayoutEffect(() => {
    if (registry === null) return () => {};
    const id =
      idRef.current !== null && registry.claim(idRef.current) ? idRef.current : register(registry);
    idRef.current = id;
    return () => {
      registry.unregister(id);
      idRef.current = null;
    };
  }, [registry]);
  useHostLayoutEffect(() => {
    if (registry === null || idRef.current === null) return;
    registry.markPending(idRef.current);
    registry.notify();
  });
}

/** Register a layer whose getters read through usePlotValue. */
export function useRegisterLayer(layer: Layer): void {
  useRegistration((registry) => registry.registerPlotLayer(layer));
}

export function useRegisterCapability<K extends HostCapabilityKind>(
  kind: K,
  getValue: () => HostCapabilityValue[K],
): void {
  const read = usePlotValue(getValue);
  useRegistration((registry) => registry.registerCapability(kind, () => read()()));
}
