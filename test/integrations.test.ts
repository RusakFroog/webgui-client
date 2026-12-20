import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { installServer as server, installWebgui, serverReply as reply } from './helpers';

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.useRealTimers();
  delete (window as { webgui?: unknown }).webgui;
});

describe('request', () => {
  it('sends channel, op and id, and resolves with the answer to that id', async () => {
    const ns = server((r) => (r.op === 'servers' ? { ok: true, current: 'lobby', servers: [{ name: 'lobby' }] } : undefined));
    const { getServers } = await import('../src/integrations');
    const list = await getServers();
    expect(list.current).toBe('lobby');
    const sent = ns.emitServer.mock.calls[0][0] as Record<string, unknown>;
    expect(sent.channel).toBe('webgui:proxy');
    expect(sent.op).toBe('servers');
    expect(typeof sent.id).toBe('string');
  });

  it('ignores answers to other requests', async () => {
    const ns = installWebgui();
    const { request } = await import('../src/integrations');
    const pending = request('shop', { op: 'balance' });
    const id = (ns.emitServer.mock.calls[0][0] as Record<string, unknown>).id;
    reply('shop', { id: 'someone-else', ok: true, balance: 1 });
    reply('shop', { op: 'balance', balance: 2 });
    reply('shop', { id, ok: true, balance: 3 });
    await expect(pending).resolves.toMatchObject({ balance: 3 });
  });

  it('rejects with the server error code and keeps the reply', async () => {
    server(() => ({ ok: false, error: 'server_not_allowed', server: 'vip' }));
    const { connect, WebGUIRequestError } = await import('../src/integrations');
    const error = await connect('vip').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(WebGUIRequestError);
    expect((error as InstanceType<typeof WebGUIRequestError>).code).toBe('server_not_allowed');
    expect((error as InstanceType<typeof WebGUIRequestError>).reply.server).toBe('vip');
  });

  it('rejects with no_answer when the server stays silent', async () => {
    vi.useFakeTimers();
    installWebgui();
    const { getServers } = await import('../src/integrations');
    const pending = getServers().catch((e: { code: string }) => e.code);
    vi.advanceTimersByTime(5001);
    await expect(pending).resolves.toBe('no_answer');
  });

  it('rejects with not_in_mod in a normal browser tab', async () => {
    const { getServers } = await import('../src/integrations');
    await expect(getServers()).rejects.toMatchObject({ code: 'not_in_mod' });
  });
});

describe('callServerRpc', () => {
  it('passes method and args to the mod and resolves with the answer', async () => {
    const ns = installWebgui({ callServerRpc: vi.fn(async () => ({ balance: 3 })) });
    const { callServerRpc } = await import('../src/integrations');
    await expect(callServerRpc('shop.buy', { id: 'sword' })).resolves.toEqual({ balance: 3 });
    expect(ns.callServerRpc).toHaveBeenCalledWith('shop.buy', { id: 'sword' });
  });

  it('rejects with the code the mod gives', async () => {
    const failure = Object.assign(new Error('callServerRpc shop.buy: unknown_method'), { code: 'unknown_method' });
    installWebgui({ callServerRpc: vi.fn(async () => Promise.reject(failure)) });
    const { callServerRpc, WebGUIRequestError } = await import('../src/integrations');
    const error = await callServerRpc('shop.buy').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(WebGUIRequestError);
    expect((error as InstanceType<typeof WebGUIRequestError>).code).toBe('unknown_method');
  });

  it('rejects with unsupported on a mod without it', async () => {
    installWebgui();
    const { callServerRpc } = await import('../src/integrations');
    await expect(callServerRpc('shop.buy')).rejects.toMatchObject({ code: 'unsupported' });
  });

  it('rejects with not_in_mod in a normal browser tab', async () => {
    const { callServerRpc } = await import('../src/integrations');
    await expect(callServerRpc('shop.buy')).rejects.toMatchObject({ code: 'not_in_mod' });
  });
});

describe('connect', () => {
  it('sends what the server handler expects', async () => {
    const ns = server(() => ({ ok: true }));
    const { connect } = await import('../src/integrations');
    await connect('lobby');
    const sent = ns.emitServer.mock.calls.map(([p]) => {
      const { id: _id, ...rest } = p as unknown as Record<string, unknown>;
      return rest;
    });
    expect(sent).toEqual([{ channel: 'webgui:proxy', op: 'connect', server: 'lobby' }]);
  });
});
