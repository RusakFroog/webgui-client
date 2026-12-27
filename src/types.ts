export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ServerInfo {
  address?: string;
  /** Ping in ms */
  ping?: number;
}

export type Gamemode = 'survival' | 'creative' | 'adventure' | 'spectator';

/** Where the player is looking, in degrees. */
export interface Look {
  /** Rotation around the vertical axis, degrees. */
  yaw: number;
  /** Up/down rotation, degrees (negative = up). */
  pitch: number;
}

/** Which side of a block a line of sight met. */
export type BlockFace = 'up' | 'down' | 'north' | 'south' | 'east' | 'west';

/**
 * What the player's crosshair is on.
 *
 * The game's own answer — the one it uses to draw the block outline and the name above a
 * mob — rather than a second ray cast with its own idea of reach. `type` is always
 * present, so a page switches on it instead of testing for a field that comes and goes.
 */
export type LookingAt =
  | { type: 'none' }
  | {
      type: 'block';
      /** Registry id, e.g. "minecraft:gold_block". */
      block: string;
      /** Whole block coordinates. */
      pos: Vec3;
      face: BlockFace;
      /**
       * Eyes to the point of contact. For a block that is its surface, so it reads about
       * half a block shorter than the distance to its centre.
       */
      distance: number;
    }
  | {
      type: 'entity';
      uuid: string;
      /** Registry id, e.g. "minecraft:zombie". */
      entityType: string;
      /** Custom name if set, otherwise the type's display name. */
      name: string;
      pos: Vec3;
      distance: number;
    };

export interface WebGUIClient {
  playerUuid: string;
  username: string;
  /** Namespaced dimension key, e.g. "minecraft:overworld" */
  dimension: string;
  pos: Vec3;
  /** Head rotation (yaw/pitch), degrees. */
  look: Look;
  /**
   * Vertical field of view in degrees, as the player set it.
   *
   * The one camera value a page cannot read for itself, and what turns `pos` and `look`
   * into a projection. It is the setting rather than the momentary value: the game
   * stretches the field of view while sprinting or under a speed effect, so a marker
   * placed from this is exact standing still and drifts a little on the move.
   */
  fov: number;
  /** What the crosshair is on. Never absent; `{ type: 'none' }` when it is on nothing. */
  lookingAt: LookingAt;
  /** Current health points (0–maxHealth). */
  health: number;
  /** Maximum health points. */
  maxHealth: number;
  /** Food/hunger level (0–20). */
  food: number;
  /** Experience level. */
  xpLevel: number;
  /** Current game mode; absent if the client hasn't resolved it yet. */
  gamemode?: Gamemode;
  server?: ServerInfo;
  /**
   * The language the game is set to, e.g. "en_us" or "ru_ru" — not the operating system's,
   * which is what `navigator.language` reports. Mod 2.1.0 and newer.
   */
  language?: string;

  // What the player carries. Mod 2.6.0 and newer; absent before that.

  /** The selected hotbar slot, 0–8. */
  selectedSlot?: number;
  /** The nine hotbar slots, left to right; null for an empty slot. */
  hotbar?: (ItemStack | null)[];
  /** The 27 main inventory slots, top left to bottom right; null for an empty slot. */
  inventory?: (ItemStack | null)[];
  offhand?: ItemStack | null;
  armor?: Armor;
  /** Armor points, 0–20 and more with mods: the bar above health. */
  armorValue?: number;
  effects?: StatusEffect[];
  /** Breath left in ticks, `maxAir` (300) when not under water. */
  air?: number;
  maxAir?: number;
  /** Progress towards the next level, 0–1. */
  xpProgress?: number;

  // What is on the player's screen. Mod 2.6.0 and newer; absent before that.

  world?: WorldInfo;
  /** The boss bars on screen, top to bottom. */
  bossBars?: BossBar[];
  /** The scoreboard sidebar as the game draws it, or null when there is none. */
  sidebar?: Sidebar | null;
  /** The title on screen right now, or null. */
  title?: ScreenTitle | null;
  /** The action bar text on screen right now, or null. */
  actionBar?: string | null;
}

/** One stack of items. */
export interface ItemStack {
  /** Registry id, e.g. "minecraft:diamond_sword". */
  id: string;
  count: number;
  /** The name shown in the tooltip: the custom name if it has one. */
  name: string;
  /** Damage taken so far; only on items that can break. */
  damage?: number;
  maxDamage?: number;
  enchanted: boolean;
}

export interface Armor {
  head: ItemStack | null;
  chest: ItemStack | null;
  legs: ItemStack | null;
  feet: ItemStack | null;
}

/** A potion or beacon effect on the player. */
export interface StatusEffect {
  /** Registry id, e.g. "minecraft:speed". */
  id: string;
  /** 0 for level I, 1 for level II and so on. */
  amplifier: number;
  /** Ticks left, or -1 for an effect without an end. */
  duration: number;
  /** From a beacon or a conduit rather than a potion. */
  ambient: boolean;
}

export interface WorldInfo {
  /** Time of day in ticks, 0–23999: 0 is sunrise, 6000 noon, 18000 midnight. */
  time: number;
  /** Days since the world began. */
  day: number;
  weather: 'clear' | 'rain' | 'thunder';
  /** The biome the player stands in, e.g. "minecraft:plains". */
  biome: string;
  /** Light at the player's feet, 0–15 each. Sky light ignores the time of day. */
  light: { block: number; sky: number };
}

export interface BossBar {
  id: string;
  /** The name as plain text. */
  name: string;
  /** The name in the game's text format, colours included. */
  json: unknown;
  /** 0–1. */
  progress: number;
  color: 'pink' | 'blue' | 'red' | 'green' | 'yellow' | 'purple' | 'white';
  overlay: 'progress' | 'notched_6' | 'notched_10' | 'notched_12' | 'notched_20';
}

export interface Sidebar {
  /** The objective's name as plain text. */
  title: string;
  /** The objective's name in the game's text format. */
  json: unknown;
  /** At most 15, highest score first, as the game shows them. */
  lines: SidebarLine[];
}

export interface SidebarLine {
  /** The entry as plain text, with its team prefix and suffix. */
  text: string;
  /** The entry in the game's text format, colours included. */
  json: unknown;
  /** The score as the objective formats it; empty when it hides scores. */
  score: string;
}

export interface ScreenTitle {
  title: string;
  subtitle: string | null;
}

export interface EmitServerLog {
  channel: 'log';
  level?: 'info' | 'warn' | 'error' | 'debug';
  message: string;
}

export interface EmitServerMessage {
  channel: string;
  [key: string]: unknown;
}

export type EmitServerPayload = EmitServerLog | EmitServerMessage | string;

/** @deprecated Use {@link EmitServerLog}. */
export type PostToGameLog = EmitServerLog;
/** @deprecated Use {@link EmitServerMessage}. */
export type PostToGameMessage = EmitServerMessage;
/** @deprecated Use {@link EmitServerPayload}. */
export type PostToGamePayload = EmitServerPayload;

/**
 * The entity a player right-clicked to open the current GUI. Null when the page was opened
 * another way: by command, from a block or from an item.
 */
export interface WebGUIEntity {
  /** Entity UUID */
  uuid: string;
  /** Namespaced entity type, e.g. "minecraft:villager" */
  type: string;
  /** Custom name if set, otherwise the entity type's display name */
  name: string;
  pos: Vec3;
}

/**
 * The block a player used to open the current GUI, when the server bound a page to it. Null
 * when the page was opened another way. Mod 2.9.0+.
 */
export interface WebGUIBlock {
  /** Registry id, e.g. "minecraft:lectern". */
  id: string;
  /** Whole block coordinates. */
  pos: Vec3;
  /** Namespaced dimension key, e.g. "minecraft:overworld". */
  dimension: string;
}

/**
 * The item a player used to open the current GUI, when the server bound a page to it. Null
 * when the page was opened another way. Mod 2.9.0+.
 */
export interface WebGUIItem {
  /** Registry id, e.g. "minecraft:compass". */
  id: string;
  /** The name shown in the tooltip: the custom name if it has one. */
  name: string;
  count: number;
}

/** A key the page asks the game to report; see {@link registerHotkey}. */
export interface WebGUIHotkey {
  /** The page's own name for it, delivered back with every press and release. */
  id: string;
  /**
   * The key, case-insensitive: a letter `"J"`, a digit `"7"`, `"F1"`–`"F25"`, `"Tab"`,
   * `"Space"`, `"Enter"`, `"Backspace"`, `"Insert"`, `"Delete"`, `"Home"`, `"End"`,
   * `"PageUp"`, `"PageDown"`, `"ArrowUp"`, `"ArrowDown"`, `"ArrowLeft"`, `"ArrowRight"`, or
   * the `KeyboardEvent.code` spellings `"KeyJ"`, `"Digit7"` and `"Numpad0"`–`"Numpad9"`.
   */
  key: string;
  /** What the key does, in words a player understands. */
  description?: string;
}

/** Payload of the "webgui:hotkey" and "webgui:hotkeyup" events. */
export interface WebGUIHotkeyEvent {
  /** The id the page registered the key under. */
  id: string;
}

/** The optional part of `useHotkey`. */
export interface WebGUIHotkeyOptions {
  /** What the key does, in words a player understands. */
  description?: string;
  /** Called each time the key is released. */
  onRelease?: (event: WebGUIHotkeyEvent) => void;
}

/** A server behind the proxy. */
export interface WebGUIProxyServer {
  name: string;
  /** Players on it; missing when the proxy did not say. */
  players?: number;
}

/** The servers a page may send the player to, and the one they are on. */
export interface WebGUIServerList {
  current?: string;
  servers: WebGUIProxyServer[];
}

/** A toast in the corner of the screen, drawn like an advancement. */
export interface WebGUIToast {
  title: string;
  /** The line below the title. */
  description?: string;
  /** An item id such as "minecraft:diamond", drawn as the icon. */
  icon?: string;
  /** How long it stays up, in ms: 1000–30000, 5000 by default. */
  duration?: number;
}

/**
 * A vanilla HUD element a page can hide with {@link hideVanilla}. `health` is the hearts, armor,
 * food and air together; `hotbar` is the nine slots and the offhand slot.
 */
export type VanillaHudElement =
  | 'hotbar'
  | 'health'
  | 'effects'
  | 'crosshair'
  | 'bossbar'
  | 'sidebar'
  | 'title'
  | 'actionbar';

/** How {@link playSound} plays a sound. */
export interface WebGUISoundOptions {
  /** 0–1, 1 by default. The game's own buttons play their click at 0.25. */
  volume?: number;
  /** 0.5–2, 1 by default. */
  pitch?: number;
}

/** One chat message, as the "webgui:chat" event delivers it to a page from a trusted origin. */
export interface WebGUIChatMessage {
  /** The message as plain text. */
  text: string;
  /** The message in the game's JSON text format, with its colours. Null if it could not be encoded. */
  json: unknown;
  /** "chat" for a player's message, "system" for anything else. */
  type: 'chat' | 'system';
  /** Who sent it; present for a player's message. */
  sender?: { uuid: string; name?: string };
}

/** The screen in the world a page is on; see {@link WebGUINamespace.screen}. */
export interface WebGUIScreen {
  /** The id the server placed it under. */
  id: string;
  /** In blocks. */
  width: number;
  /** In blocks. */
  height: number;
}

/** A part of the viewport, in CSS pixels; a `DOMRect` is one. */
export interface WebGUIRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WebGUINamespace {
  client?: WebGUIClient;
  /**
   * Set on a page shown on a screen in the world, absent everywhere else. Events such a page
   * sends reach the server with a "screen" field holding this id. Mod 2.7.0+.
   */
  screen?: WebGUIScreen;
  /** Set when the GUI was opened by interacting with an entity; null otherwise. */
  entity?: WebGUIEntity | null;
  /** Set when the GUI was opened from a block the server bound a page to; null otherwise. Mod 2.9.0+. */
  block?: WebGUIBlock | null;
  /** Set when the GUI was opened from an item the server bound a page to; null otherwise. Mod 2.9.0+. */
  item?: WebGUIItem | null;
  /** Sends a page event to the server. Absent before the mod renamed `postToGame`. */
  emitServer?: (payload: EmitServerPayload) => void;
  /** @deprecated Use `emitServer`; kept by the mod as an alias of it. */
  postToGame: (payload: EmitServerPayload) => void;
  /** Takes the cursor, the mouse and the keyboard from the game. */
  focus: () => void;
  /** Gives them back. */
  unfocus: () => void;
  /** Whether the page has them now; changes together with the "webgui:focus" and "webgui:blur" events. */
  focused?: boolean;
  /** Subscribe to a named event emitted by the server via {@code WebviewApi.emitToPage}. */
  on: (eventName: string, handler: (data: unknown) => void) => void;
  /** Unsubscribe a previously registered handler. */
  off: (eventName: string, handler: (data: unknown) => void) => void;
  onClientInfo?: (client: WebGUIClient) => void;
  /** Base URL of the game's own resources: append "namespace/path". Mod 2.1.0+. */
  gameAssets?: string;
  /** A stylesheet declaring the game's font as font-family "Minecraft". Mod 2.1.0+. */
  gameFont?: string;
  /** Shows a toast that outlives the page. Mod 2.1.0+. */
  showToast?: (toast: WebGUIToast) => void;
  /** Hides the vanilla HUD elements this page draws itself. Mod 2.6.0+. */
  hideVanilla?: (elements: VanillaHudElement[]) => void;
  /** Draws the player's model above the page; null takes it away. Mod 2.11.1+. */
  showPlayerModel?: (rect: WebGUIRect | null) => void;
  /** Plays a game sound under the player's volume settings. Mod 2.6.0+. */
  playSound?: (id: string, options?: WebGUISoundOptions) => void;
  /** Says something in chat as the player; trusted origins only. Mod 2.1.0+. */
  sendChat?: (message: string) => void;
  /** Asks the game to report a key to the page; resolves whether it will. Mod 2.9.0+. */
  registerHotkey?: (hotkey: WebGUIHotkey) => Promise<boolean>;
  /** Stops reporting a key registered with registerHotkey. Mod 2.9.0+. */
  unregisterHotkey?: (id: string) => void;
  /**
   * Calls a method a server plugin registered; resolves with what it returns, rejects with an
   * Error whose `code` says why. Mod 2.11.1+.
   */
  callServerRpc?: (method: string, args?: unknown) => Promise<unknown>;
  /** Values of the server's shared placeholders. Mod 2.1.0+. */
  resolvePlaceholders?: (keys: string[]) => Promise<Record<string, string | null>>;
  /** @internal handler registry used by on/off */
  _hs?: Record<string, Array<{ f: (data: unknown) => void; w: EventListener }>>;
}

declare global {
  interface Window {
    /** Injected by the WebGUI mod. Undefined in a normal browser tab. */
    webgui?: WebGUINamespace;
  }

  interface WindowEventMap {
    'webgui:client': CustomEvent<WebGUIClient>;
    'webgui:entity': CustomEvent<WebGUIEntity | null>;
    'webgui:block': CustomEvent<WebGUIBlock | null>;
    'webgui:item': CustomEvent<WebGUIItem | null>;
    'webgui:focus': CustomEvent<null>;
    'webgui:blur': CustomEvent<null>;
    'webgui:hotkey': CustomEvent<WebGUIHotkeyEvent>;
    'webgui:hotkeyup': CustomEvent<WebGUIHotkeyEvent>;
    'webgui:chat': CustomEvent<WebGUIChatMessage>;
  }
}
