# @webgui/client

One library for the [WebGUI](https://webgui.space) Minecraft mod. A framework-agnostic
core, plus Vue composables that are thin wrappers over it.

```bash
npm install @webgui/client
```

Vue is an optional peer dependency — importing the core does not pull it in.

## Plain JavaScript

```js
import { clientStore, isInMod } from '@webgui/client';

if (isInMod()) {
  clientStore.subscribe(() => {
    const c = clientStore.get();
    document.querySelector('#hp').textContent = `${c.health} / ${c.maxHealth}`;
  });
}
```

Every store has the same two members:

| Member | Purpose |
|---|---|
| `subscribe(listener)` | Registers a no-argument listener; returns the unsubscribe function. |
| `get()` | The current value, or `null` before the mod has sent anything. |

## Vue

```vue
<script setup lang="ts">
import { useWebGUISelector } from '@webgui/client/vue';
const health = useWebGUISelector((c) => c.health);
</script>

<template>
  <p v-if="health !== null">{{ health }} HP</p>
</template>
```

## API

### State

| Core | Vue |
|---|---|
| `clientStore` | `useWebGUIClient()` |
| `entityStore` | `useWebGUIEntity()` |
| `blockStore` | `useWebGUIBlock()` |
| `itemStore` | `useWebGUIItem()` |
| `selectorStore(fn)` | `useWebGUISelector(fn)` |

Use a selector when a component needs one field. The mod pushes client updates several
times a second, so a component reading only `health` should not re-render every time the
player walks.

### What opened the page

A server can bind a page to an entity, a block or an item. The store for the one the
player used holds it; the other two are null, and all three are null for a page opened by
command.

| Store | Value |
|---|---|
| `entityStore` | `{ uuid, type, name, pos }` — the entity the player right-clicked |
| `blockStore` | `{ id, pos, dimension }` — e.g. `minecraft:lectern` at whole block coordinates. WebGUI 2.9.0+ |
| `itemStore` | `{ id, name, count }` — e.g. `minecraft:compass` and the name on its tooltip. WebGUI 2.9.0+ |

```vue
<script setup lang="ts">
import { useWebGUIBlock } from '@webgui/client/vue';
const block = useWebGUIBlock();
</script>

<template>
  <p v-if="block">Lectern at {{ block.pos.x }} {{ block.pos.y }} {{ block.pos.z }}</p>
</template>
```

Against an older mod `blockStore` and `itemStore` stay null.

### Actions

`emitServer`, `focus`, `unfocus`, `runCommand`, `sendChat`, `showToast`, `playSound`,
`hideVanilla`, `showPlayerModel` — plain functions in both entry points.

All of them are no-ops outside the mod, so a page can run in a normal browser tab without
guards at every call site.

### Helpers

| Core | Vue |
|---|---|
| `isInMod()`, `isFocused()`, `worldScreen()` | — |
| `getToken(param?)` | `useWebGUIToken(param?)` |
| `onWebGUIEvent(name, fn)` | `useWebGUIEvent(name, fn)` |
| `hideVanilla(elements)` | `useHideVanilla(elements)` |
| `showPlayerModel(rect)` | `usePlayerModel(elementRef)` |

### Hotkeys

A page without focus cannot hear the keyboard by itself. It can ask the game to report a
key instead: each press then fires `webgui:hotkey` and each release
`webgui:hotkeyup`, with `{ id }`, while no game screen is open. WebGUI 2.9.0+.

The core has three functions, in both entry points:

| Function | Purpose |
|---|---|
| `registerHotkey({ id, key, description? })` | Asks for the key; resolves `true` once it is bound, `false` when it is not. Never rejects. |
| `unregisterHotkey(id)` | Gives the key back. |
| `onHotkey(id, onPress, onRelease?)` | Listens for the key registered under `id`; returns the unsubscribe function. |

In Vue `useHotkey(id, key, onPress, options?)` binds one key to a component's lifetime and
returns a `Ref<boolean>`. `options` is `{ description?, onRelease? }`. It registers the key
when the component mounts, registers it again when `id` or `key` change (both may be refs or
getters), and unregisters it when the component goes away. The ref says whether the key is
bound: false until the game confirms it.

The game refuses a key — `registerHotkey` resolves false — when the key name is unknown,
when the key is already bound to one of the game's own controls, when the player has
switched page hotkeys off, and on a page on a screen in the world. It also resolves false outside the
mod and against an older one. Registrations end when
the page closes, navigates or reloads, and when the player leaves the server.

Key names are case-insensitive: a letter (`"J"`), a digit (`"7"`), `"F1"`–`"F25"`, `"Tab"`,
`"Space"`, `"Enter"`, `"Backspace"`, `"Insert"`, `"Delete"`, `"Home"`, `"End"`,
`"PageUp"`, `"PageDown"`, `"ArrowUp"`, `"ArrowDown"`, `"ArrowLeft"`, `"ArrowRight"`, and
the `KeyboardEvent.code` spellings `"KeyJ"`, `"Digit7"` and `"Numpad0"`–`"Numpad9"`.

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { useHotkey } from '@webgui/client/vue';

const talking = ref(false);
useHotkey('talk', 'V', () => (talking.value = true), {
  description: 'Push to talk',
  onRelease: () => (talking.value = false),
});
</script>
```

```js
import { registerHotkey, onHotkey } from '@webgui/client';

if (await registerHotkey({ id: 'map', key: 'M', description: 'Open the map' })) {
  onHotkey('map', () => toggleMap());
}
```

## Requests to the server

With WebGUI's Paper plugin a page can ask for the servers behind a Velocity or BungeeCord proxy
and send the player to one of them: `getServers()` and `connect(server)`. Both return a promise;
a failure rejects with a `WebGUIRequestError` whose `code` is the server's reason (`no_proxy`,
`server_not_allowed`, ...), `no_answer` when the server does not answer in 5 seconds, or
`not_in_mod` outside the game.

`request(channel, payload, timeoutMs?)` is the request they are built on, for a channel of your
own.

`callServerRpc(method, args?)` calls a method a plugin registered with `WebGUI.registerRpc` and
resolves with what its handler returns. A failure rejects with a `WebGUIRequestError` whose `code`
is `unknown_method`, `timeout` (no answer in 30 seconds), `rate_limited`, `unsupported` (a server
without the Paper plugin, or a mod older than 2.11.1), the handler's own code, or `not_in_mod`
outside the game. A page on a screen in the world cannot make calls.

```ts
const { balance } = await callServerRpc<{ balance: number }>('shop.buy', { id: 'sword' });
```

## Events that fire before your code runs

The mod sets `window.webgui.client` / `.entity` / `.block` / `.item` before the page's scripts
run. Every store reads those snapshots at import time, so a component that mounts a tick late
still sees the value — a bare `addEventListener` in a component would miss it.

## License

MIT
