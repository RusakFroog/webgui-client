import { emitServer } from './actions';
import { onWebGUIEvent } from './utils';
import type { WebGUIServerList } from './types';

/**
 * A request to the server's WebGUI plugin that it answered with an error. `code` is a short
 * machine-readable reason, such as `no_proxy` or `server_not_allowed`.
 */
export class WebGUIRequestError extends Error {
  readonly code: string;
  readonly reply: Record<string, unknown>;

  constructor(code: string, reply: Record<string, unknown> = {}) {
    super(code);
    this.name = 'WebGUIRequestError';
    this.code = code;
    this.reply = reply;
  }
}

let counter = 0;

/**
 * Asks the server's WebGUI plugin something on one of its channels and resolves with the answer.
 * Rejects with a {@link WebGUIRequestError} when the server answers with an error, `no_answer`
 * when it does not answer in time (a server without the plugin, or one too old), and
 * `not_in_mod` outside the mod.
 *
 * The functions below are built on it; a page needs it only for a channel of its own.
 */
export function request<T = Record<string, unknown>>(
  channel: string,
  payload: Record<string, unknown> = {},
  timeoutMs = 5000,
): Promise<T> {
  if (typeof globalThis.window === 'undefined' || !globalThis.window.webgui) {
    return Promise.reject(new WebGUIRequestError('not_in_mod'));
  }
  const id = `r${Date.now().toString(36)}${(counter++).toString(36)}`;
  return new Promise<T>((resolve, reject) => {
    const off = onWebGUIEvent<Record<string, unknown> | null>(channel, (reply) => {
      if (!reply || reply.id !== id) return;
      off();
      clearTimeout(timer);
      if (reply.ok === false || typeof reply.error === 'string') {
        reject(new WebGUIRequestError(String(reply.error ?? 'error'), reply));
      } else {
        resolve(reply as T);
      }
    });
    const timer = setTimeout(() => {
      off();
      reject(new WebGUIRequestError('no_answer'));
    }, timeoutMs);
    emitServer({ ...payload, channel, id } as never);
  });
}

// ---- RPC -------------------------------------------------------------------------------

/**
 * Calls a method a server plugin registered with `WebGUI.registerRpc` and resolves with what its
 * handler returns. Rejects with a {@link WebGUIRequestError} whose `code` says why:
 * `unknown_method`, `timeout` (no answer in 30 seconds), `rate_limited`, `unsupported` (a server
 * without the Paper plugin, or a mod older than 2.11.1), the handler's own code, and `not_in_mod`
 * outside the mod.
 *
 * Calls count against the server's `pageEventsPerSecond`. A page on a screen in the world cannot
 * make them.
 *
 * @example
 * const result = await callServerRpc<{ balance: number }>('shop.buy', { id: 'sword' });
 */
export function callServerRpc<T = unknown>(method: string, args?: unknown): Promise<T> {
  if (typeof globalThis.window === 'undefined' || !globalThis.window.webgui) {
    return Promise.reject(new WebGUIRequestError('not_in_mod'));
  }
  const call = globalThis.window.webgui.callServerRpc;
  if (typeof call !== 'function') return Promise.reject(new WebGUIRequestError('unsupported'));
  return Promise.resolve()
    .then(() => call(method, args))
    .then(
      (value) => value as T,
      (error: unknown) => {
        const code = (error as { code?: unknown } | null)?.code;
        throw new WebGUIRequestError(typeof code === 'string' ? code : 'error');
      },
    );
}

// ---- Proxy (Velocity, BungeeCord) ------------------------------------------------------

/**
 * The servers behind the proxy the page may send the player to (`proxyServers`), with their
 * player counts, and the server the player is on. Rejects with `no_proxy` when the server is
 * not behind Velocity or BungeeCord.
 */
export function getServers(): Promise<WebGUIServerList> {
  return request<WebGUIServerList>('webgui:proxy', { op: 'servers' });
}

/**
 * Sends the player to another server behind the proxy. Rejects with `server_not_allowed` for a
 * server `proxyServers` does not list.
 */
export async function connect(server: string): Promise<void> {
  await request('webgui:proxy', { op: 'connect', server });
}
