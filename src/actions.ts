import type {
  EmitServerPayload,
  VanillaHudElement,
  WebGUIHotkey,
  WebGUIRect,
  WebGUISoundOptions,
  WebGUIToast,
} from './types';

/**
 * Sends a message to the server, where it arrives as a page event.
 *
 * A no-op outside the mod, so the same page can run in a normal browser tab without
 * guards at every call site.
 */
export function emitServer(payload: EmitServerPayload): void {
  if (typeof globalThis.window === 'undefined') return;
  const ns = globalThis.window.webgui;
  if (!ns) return;
  // A mod from before the rename has only postToGame.
  if (typeof ns.emitServer === 'function') ns.emitServer(payload);
  else ns.postToGame?.(payload);
}

/** @deprecated Use {@link emitServer}. */
export function postToGame(payload: EmitServerPayload): void {
  emitServer(payload);
}

/**
 * Gives this page the cursor, the mouse and the keyboard; the game gets no input until
 * {@link unfocus}. The mod answers with `webgui:focus` once the page has it.
 *
 * Refused for a page on a screen in the world. A no-op outside the mod.
 */
export function focus(): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.focus();
}

/**
 * Gives the input back to the game. The page stays open and drawn. The player can do the same
 * with Escape, so listen to `webgui:blur` rather than assume focus lasts until this is called.
 *
 * Ignored while the player is dead.
 */
export function unfocus(): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.unfocus();
}

/**
 * Runs a Minecraft command as the player, exactly as if they had typed it in chat.
 *
 * Only works when the page is served from an origin the server declared trusted
 * (`trustedCommandOrigins` in the mod's server config). From any other origin the mod
 * silently drops the request. Fire-and-forget: feedback appears in the game, not here.
 *
 * @param command the command, with or without a leading slash
 *
 * @example
 * runCommand('give @s minecraft:diamond 1');
 */
export function runCommand(command: string): void {
  emitServer({ channel: 'command', command });
}

/**
 * Shows a toast in the corner of the screen, drawn like an advancement. It belongs to the
 * game, so it stays up after the page closes. Five every ten seconds at most; the rest are
 * dropped. Mod 2.1.0 and newer; a no-op before that and outside the mod.
 *
 * @example
 * showToast({ title: 'Purchase complete', description: 'Diamond sword', icon: 'minecraft:diamond_sword' });
 */
export function showToast(toast: WebGUIToast): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.showToast?.(toast);
}

/**
 * Plays one of the game's sounds, such as `minecraft:ui.button.click`, under the player's
 * own volume settings. Any sound the game knows works, including those a server resource
 * pack adds; an unknown id is ignored. Twenty a second at most; the rest are dropped.
 * Mod 2.6.0 and newer; a no-op before that and outside the mod.
 *
 * @param id the sound event id
 * @param options volume 0–1 and pitch 0.5–2, both 1 by default
 *
 * @example
 * button.onclick = () => playSound('minecraft:ui.button.click', { volume: 0.25 });
 */
export function playSound(id: string, options?: WebGUISoundOptions): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.playSound?.(id, options);
}

/**
 * Hides the vanilla HUD elements this page draws itself, such as the hotbar or the boss bar.
 * Each call replaces the last; `hideVanilla([])` shows everything again.
 *
 * They stay hidden only while this page is on screen. When it closes, navigates or reloads
 * they come back on their own. On Minecraft 1.20.1 the title and the action bar cannot be hidden. Mod 2.6.0 and
 * newer; a no-op before that and outside the mod.
 *
 * @example
 * hideVanilla(['hotbar', 'health', 'effects']);
 */
export function hideVanilla(elements: VanillaHudElement[]): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.hideVanilla?.(elements);
}

/**
 * Has the game draw the player's own model in this part of the page, as in the vanilla
 * inventory: with their skin, armor and held item, looking at the cursor. Each call replaces
 * the last; `null` takes the model away, and so does closing or reloading the page.
 *
 * The model is always above the page, so nothing of the page can cover it. Returns false when
 * it cannot be drawn: outside the mod, on a screen in the world and with a mod older than 2.11.1.
 *
 * @example
 * showPlayerModel(element.getBoundingClientRect());
 */
export function showPlayerModel(rect: WebGUIRect | null): boolean {
  const ns = globalThis.window?.webgui;
  if (!ns?.showPlayerModel || ns.screen) return false;
  ns.showPlayerModel(rect);
  return true;
}

/**
 * Asks the game to report a key to this page, even while the page has no focus. Each
 * press then fires `webgui:hotkey` and each release `webgui:hotkeyup`, with `{ id }`, while
 * no game screen is open; listen with {@link onHotkey}.
 *
 * Resolves true once the key is bound, and false when it is not: the key name is unknown,
 * the key is already bound to one of the game's own controls, the player switched page
 * hotkeys off, the page is on a screen in the world, outside the mod and with a mod older
 * than 2.9.0. Never rejects.
 *
 * Registrations end when the page closes, navigates or reloads, and when the player
 * leaves the server.
 *
 * @example
 * if (await registerHotkey({ id: 'map', key: 'M', description: 'Open the map' })) {
 *   onHotkey('map', () => toggleMap());
 * }
 */
export function registerHotkey(hotkey: WebGUIHotkey): Promise<boolean> {
  const register =
    typeof globalThis.window === 'undefined' ? undefined : globalThis.window.webgui?.registerHotkey;
  if (!register) return Promise.resolve(false);
  const request: WebGUIHotkey = { id: hotkey.id, key: hotkey.key };
  if (hotkey.description !== undefined) request.description = hotkey.description;
  try {
    return Promise.resolve(register(request)).then(
      (ok) => ok === true,
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}

/**
 * Stops reporting a key registered with {@link registerHotkey}. Mod 2.9.0 and newer; a
 * no-op before that, outside the mod and for an id that is not registered.
 */
export function unregisterHotkey(id: string): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.unregisterHotkey?.(id);
}

/**
 * Says something in chat as the player, signed like a typed message.
 *
 * Only from an origin the server trusts (`trustedCommandOrigins`), never a command (a
 * leading `/` is refused; use {@link runCommand}), and five every ten seconds at most.
 * Mod 2.1.0 and newer.
 */
export function sendChat(message: string): void {
  if (typeof globalThis.window === 'undefined') return;
  globalThis.window.webgui?.sendChat?.(message);
}

/**
 * Asks the server for the values of Text Placeholder API placeholders, such as
 * `player:playtime`. The server answers only for the ids it lists in `pagePlaceholders`;
 * any other comes back null. Rejects when the server does not have Text Placeholder API,
 * outside the mod, or with a mod older than 2.1.0.
 */
export function resolvePlaceholders(keys: string[]): Promise<Record<string, string | null>> {
  const resolve =
    typeof globalThis.window === 'undefined' ? undefined : globalThis.window.webgui?.resolvePlaceholders;
  if (!resolve) return Promise.reject(new Error('resolvePlaceholders needs WebGUI 2.1.0 or newer'));
  return resolve(keys);
}
