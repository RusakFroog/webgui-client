import type { WebGUIBlock, WebGUIClient, WebGUIEntity, WebGUIItem } from './types';

type Listener = () => void;

/**
 * The one state primitive the Vue composables are built on: a no-argument listener plus a
 * getter.
 */
export interface WebGUIStore<T> {
  /** Registers a listener, returns the unsubscribe function. */
  subscribe(listener: Listener): () => void;
  /** The current value. Never throws; returns null before the mod has sent anything. */
  get(): T | null;
}

/**
 * A store fed by one `webgui:*` CustomEvent, seeded from the snapshot the mod leaves on
 * `window.webgui`.
 *
 * The seed matters: the mod fires each event exactly once, and pages that only start
 * listening from a mounted component are routinely too late. Reading the snapshot at
 * import time closes that window.
 */
function createEventStore<T>(
  eventName: string,
  readSeed: (ns: NonNullable<Window['webgui']>) => T | null | undefined,
): WebGUIStore<T> {
  let value: T | null = null;
  const listeners = new Set<Listener>();

  if (typeof globalThis.window !== 'undefined') {
    const ns = globalThis.window.webgui;
    value = (ns ? readSeed(ns) : null) ?? null;

    globalThis.window.addEventListener(eventName, (e) => {
      value = (e as CustomEvent<T>).detail ?? null;
      listeners.forEach((l) => l());
    });
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    get: () => value,
  };
}

/** The player and their world, refreshed by the mod several times a second. */
export const clientStore: WebGUIStore<WebGUIClient> =
  createEventStore<WebGUIClient>('webgui:client', (ns) => ns.client);

/** The entity whose interaction opened this GUI, or null when it was opened another way. */
export const entityStore: WebGUIStore<WebGUIEntity> =
  createEventStore<WebGUIEntity>('webgui:entity', (ns) => ns.entity);

/**
 * The block this GUI was opened from, when the server bound a page to it; null when it was
 * opened another way. Mod 2.9.0+.
 */
export const blockStore: WebGUIStore<WebGUIBlock> =
  createEventStore<WebGUIBlock>('webgui:block', (ns) => ns.block);

/**
 * The item this GUI was opened from, when the server bound a page to it; null when it was
 * opened another way. Mod 2.9.0+.
 */
export const itemStore: WebGUIStore<WebGUIItem> =
  createEventStore<WebGUIItem>('webgui:item', (ns) => ns.item);

/**
 * Derives a store from the client one, re-notifying only when the selected value changes.
 *
 * Without this, a component that only cares about health re-renders on every position
 * update — and the mod pushes those constantly.
 */
export function selectorStore<T>(
  selector: (client: WebGUIClient) => T,
  equalFn: (a: T, b: T) => boolean = Object.is,
): WebGUIStore<T> {
  let last: T | null = null;
  let seeded = false;

  return {
    subscribe: clientStore.subscribe,
    get() {
      const c = clientStore.get();
      if (c === null) return null;
      const next = selector(c);
      // The previous reference, so a selector that builds a fresh object each call does not
      // look like a change.
      if (seeded && last !== null && equalFn(last, next)) return last;
      last = next;
      seeded = true;
      return next;
    },
  };
}
