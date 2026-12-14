// @vitest-environment node
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installCsrfDemo } from '../../csrf-demo-server';

const nativeFetch = globalThis.fetch;
let server: Server | undefined;
async function serve() {
  const app = express(); installCsrfDemo(app);
  server = await new Promise<Server>(resolve => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
afterEach(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise<void>(resolve => server!.close(() => resolve())); server = undefined;
  }
  vi.unstubAllGlobals(); vi.unstubAllEnvs();
});
describe('local storefront transport isolation', () => {
  it('routes database mode to the main backend and its real profile endpoint', async () => {
    vi.stubEnv('CSRF_DEMO_MODE', 'protected'); vi.stubEnv('NODE_ENV', 'development');
    const upstream = vi.fn().mockResolvedValue(new Response('{"id":42,"username":"csrf_demo","address":"db"}', { headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', upstream);
    const base = await serve();
    expect((await nativeFetch(`${base}/__csrf-demo/api/address`)).status).toBe(200);
    expect(upstream.mock.calls[0][0]).toBe('http://127.0.0.1:8080/api/csrf-demo/profile');
  });
  it('does not accept a session-only backend in database mode', async () => {
    vi.stubEnv('CSRF_DEMO_MODE', 'protected'); vi.stubEnv('NODE_ENV', 'development');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"mode":"protected"}', { headers: { 'Content-Type': 'application/json' } })));
    const base = await serve();
    expect((await nativeFetch(`${base}/__csrf-demo/info`)).status).toBe(502);
  });
  it('does not expose a proxy on the ordinary website', async () => {
    vi.stubEnv('CSRF_DEMO_MODE', '');
    const base = await serve();
    expect((await nativeFetch(`${base}/__csrf-demo/api/address`)).status).toBe(404);
  });
  it('refuses demo routes in a production process', () => {
    vi.stubEnv('CSRF_DEMO_MODE', 'protected'); vi.stubEnv('NODE_ENV', 'production');
    expect(() => installCsrfDemo(express())).toThrow('production');
  });
  it('refuses unknown startup modes', () => {
    vi.stubEnv('CSRF_DEMO_MODE', 'invalid'); vi.stubEnv('NODE_ENV', 'development');
    expect(() => installCsrfDemo(express())).toThrow('Invalid');
  });
  it('forwards the browser cookie/token and returns the server cookie without inventing either', async () => {
    vi.stubEnv('CSRF_DEMO_MODE', 'protected'); vi.stubEnv('NODE_ENV', 'development');
    const upstream = vi.fn().mockResolvedValue(new Response('{"address":"new"}', {
      headers: { 'Set-Cookie': 'CSRF_SYSTEM_SESSION=fixture; Path=/; HttpOnly; SameSite=Lax', 'Content-Type': 'application/json' },
    })); vi.stubGlobal('fetch', upstream);
    const base = await serve();
    const response = await nativeFetch(`${base}/__csrf-demo/api/address`, {
      method: 'POST', headers: { Cookie: 'CSRF_SYSTEM_SESSION=fixture', 'X-CSRF-TOKEN': 'session-fixture', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'address=new',
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toContain('HttpOnly');
    expect(upstream.mock.calls[0][0]).toBe('http://127.0.0.1:8080/api/csrf-demo/address');
    expect(upstream.mock.calls[0][1].headers.cookie).toBe('CSRF_SYSTEM_SESSION=fixture');
    expect(upstream.mock.calls[0][1].headers['x-csrf-token']).toBe('session-fixture');
    expect(upstream.mock.calls[0][1].body).toBe('address=new');
  });
  it('rejects arbitrary destinations, routes and methods', async () => {
    vi.stubEnv('CSRF_DEMO_MODE', 'protected'); vi.stubEnv('NODE_ENV', 'development');
    const upstream = vi.fn(); vi.stubGlobal('fetch', upstream);
    const base = await serve();
    expect((await nativeFetch(`${base}/__csrf-demo/http://remote.invalid/`)).status).toBe(404);
    expect((await nativeFetch(`${base}/__csrf-demo/api/address`, { method: 'DELETE' })).status).toBe(404);
    expect(upstream).not.toHaveBeenCalled();
  });
  it('reports a mismatched upstream mode instead of presenting false protection', async () => {
    vi.stubEnv('CSRF_DEMO_MODE', 'protected'); vi.stubEnv('NODE_ENV', 'development');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"mode":"vulnerable"}', { headers: { 'Content-Type': 'application/json' } })));
    const base = await serve();
    expect((await nativeFetch(`${base}/__csrf-demo/info`)).status).toBe(502);
  });
});
