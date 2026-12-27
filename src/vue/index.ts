import { computed, onScopeDispose, ref, shallowRef, unref, watch, type ComputedRef, type Ref } from 'vue';
import {
  blockStore,
  clientStore,
  entityStore,
  itemStore,
  type WebGUIStore,
} from '../store';
import {
  hideVanilla,
  registerHotkey,
  runCommand,
  sendChat,
  showPlayerModel,
  showToast,
  unregisterHotkey,
} from '../actions';
import { getToken, onHotkey, onWebGUIEvent } from '../utils';
import type {
  VanillaHudElement,
  WebGUIBlock,
  WebGUIClient,
  WebGUIEntity,
  WebGUIHotkeyEvent,
  WebGUIHotkeyOptions,
  WebGUIItem,
  WebGUIToast,
} from '../types';

/**
 * A plain value, a ref or a getter. Vue 3.3 ships the same type as `MaybeRefOrGetter`; it is
 * spelled out here so the entry point keeps working on older 3.x releases.
 */
type MaybeRefOrGetter<T> = T | Ref<T> | (() => T);

function resolve<T>(source: MaybeRefOrGetter<T>): T {
  return typeof source === 'function' ? (source as () => T)() : unref(source);
}

/** Binds any core store to Vue's reactivity. Every composable below is this plus a name. */
function useStore<T>(store: WebGUIStore<T>): Readonly<Ref<T | null>> {
  const state = shallowRef<T | null>(store.get());
  const unsubscribe = store.subscribe(() => {
    state.value = store.get();
  });
  onScopeDispose(unsubscribe);
  return state;
}

/** The player and their world, or null until the mod sends the first update. */
export function useWebGUIClient(): Readonly<Ref<WebGUIClient | null>> {
  return useStore(clientStore);
}

/**
 * The entity the player right-clicked to open this GUI, or null when it was opened another
 * way.
 */
export function useWebGUIEntity(): Readonly<Ref<WebGUIEntity | null>> {
  return useStore(entityStore);
}

/**
 * The block this GUI was opened from, when the server bound a page to it, or null when it
 * was opened another way. Mod 2.9.0+.
 */
export function useWebGUIBlock(): Readonly<Ref<WebGUIBlock | null>> {
  return useStore(blockStore);
}

/**
 * The item this GUI was opened from, when the server bound a page to it, or null when it
 * was opened another way. Mod 2.9.0+.
 */
export function useWebGUIItem(): Readonly<Ref<WebGUIItem | null>> {
  return useStore(itemStore);
}

/**
 * One slice of the client state.
 *
 * Vue's own dependency tracking already stops a template from re-rendering when the
 * selected value is unchanged, so this is a plain computed over the client ref —
 * `equalFn` is honoured for values Object.is would call distinct, such as fresh objects.
 */
export function useWebGUISelector<T>(
  selector: (client: WebGUIClient) => T,
  equalFn: (a: T, b: T) => boolean = Object.is,
): ComputedRef<T | null> {
  const client = useWebGUIClient();
  let last: T | null = null;
  return computed(() => {
    const c = client.value;
    if (c === null) return null;
    const next = selector(c);
    if (last !== null && equalFn(last, next)) return last;
    last = next;
    return next;
  });
}

/** {@link runCommand}, as a composable. */
export function useRunCommand(): (command: string) => void {
  return runCommand;
}

/** {@link showToast}, as a composable. */
export function useShowToast(): (toast: WebGUIToast) => void {
  return showToast;
}

/**
 * Hides these vanilla HUD elements for as long as the calling component lives, and shows them
 * again when it is unmounted. See {@link hideVanilla}.
 */
export function useHideVanilla(elements: VanillaHudElement[]): void {
  hideVanilla(elements);
  onScopeDispose(() => hideVanilla([]));
}

/**
 * Has the game draw the player's model over `element` for as long as the calling component
 * lives, following the element as it moves and resizes. See {@link showPlayerModel}.
 *
 * Returns a ref that says whether the game draws it: false until the element is mounted, and
 * wherever `showPlayerModel` returns false, so the page can show something else instead.
 */
export function usePlayerModel(element: Readonly<Ref<HTMLElement | null>>): Readonly<Ref<boolean>> {
  const shown = ref(false);
  let frame = 0;
  let last = '';

  // Every frame: no observer reports an element that moved without changing its size.
  function track(target: HTMLElement): void {
    const rect = target.getBoundingClientRect();
    const key = [rect.x, rect.y, rect.width, rect.height, window.innerWidth, window.innerHeight].join();
    if (key !== last) {
      last = key;
      shown.value = showPlayerModel(rect);
    }
    if (shown.value) {
      frame = requestAnimationFrame(() => track(target));
    }
  }

  function stop(): void {
    cancelAnimationFrame(frame);
    last = '';
    if (shown.value) {
      showPlayerModel(null);
      shown.value = false;
    }
  }

  watch(
    element,
    (target) => {
      stop();
      if (target) track(target);
    },
    { immediate: true, flush: 'post' },
  );
  onScopeDispose(stop);

  return shown;
}

/**
 * Binds a key for as long as the surrounding effect scope lives (the component, in
 * `<script setup>`): calls `onPress` on each press and `options.onRelease` on each release,
 * while no game screen is open. `id` and `key` may be refs or getters; the key is registered
 * again when they change, and unregistered when the scope is disposed.
 *
 * Returns a ref that says whether the key is bound: false until the game confirms it, and
 * false when it refuses (see {@link registerHotkey}), outside the mod and with a mod
 * older than 2.9.0.
 *
 * @example
 * const big = ref(false);
 * const bound = useHotkey('minimap', 'M', () => (big.value = !big.value), { description: 'Enlarge the map' });
 */
export function useHotkey(
  id: MaybeRefOrGetter<string>,
  key: MaybeRefOrGetter<string>,
  onPress: (event: WebGUIHotkeyEvent) => void,
  options: WebGUIHotkeyOptions = {},
): Readonly<Ref<boolean>> {
  const registered = ref(false);
  watch(
    // Two sources rather than one getter returning a pair: Vue compares each separately,
    // so a getter that re-runs with the same values does not register the key again.
    [() => resolve(id), () => resolve(key)],
    ([currentId, currentKey], _previous, onCleanup) => {
      let active = true;
      registered.value = false;
      const off = onHotkey(currentId, onPress, options.onRelease);
      registerHotkey({ id: currentId, key: currentKey, description: options.description }).then((ok) => {
        if (active) registered.value = ok;
      });
      onCleanup(() => {
        active = false;
        off();
        unregisterHotkey(currentId);
      });
    },
    { immediate: true },
  );
  return registered;
}

/** {@link sendChat}, as a composable. */
export function useSendChat(): (message: string) => void {
  return sendChat;
}

/** The signed token from the page URL. Static for the page's lifetime. */
export function useWebGUIToken(paramName = 'webgui_token'): string | null {
  return getToken(paramName);
}

/** Subscribes to a server event for the lifetime of the surrounding effect scope. */
export function useWebGUIEvent<T = unknown>(
  eventName: string,
  handler: (data: T) => void,
): void {
  onScopeDispose(onWebGUIEvent<T>(eventName, handler));
}

export * from '../index';
