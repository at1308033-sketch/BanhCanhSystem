import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { csrfDemoFetch, demoPost, getCsrfDemoMode } from '../services/csrf-demo';

const configure = (value: unknown) => { (window as unknown as { __APP_CONFIG__?: unknown }).__APP_CONFIG__ = value; };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
describe('storefront CSRF presentation transport', () => {
  beforeEach(() => configure({ csrfDemoMode: 'protected' }));
  afterEach(() => { configure(undefined); vi.unstubAllGlobals(); });

  it('requires an explicit valid runtime mode', () => {
    expect(getCsrfDemoMode()).toBe('protected');
    configure({ csrfDemoMode: 'anything' }); expect(getCsrfDemoMode()).toBeUndefined();
    configure(undefined); expect(getCsrfDemoMode()).toBeUndefined();
  });
  it('uses actual database identity instead of the session fixture id/name', async () => {
    configure({ csrfDemoMode: 'protected', csrfDemoStorage: 'database' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ id: 42, username: 'csrf_demo', fullName: 'Database User', address: 'database address' })));
    const response = await csrfDemoFetch('/api/users/42');
    expect(await response.json()).toMatchObject({ id: '42', fullName: 'Database User', address: 'database address' });
  });
  it('rejects edits to a different database user before submitting a mutation', async () => {
    configure({ csrfDemoMode: 'protected', csrfDemoStorage: 'database' });
    const fetch = vi.fn().mockResolvedValue(json({ id: 42, username: 'csrf_demo', address: 'original' }));
    vi.stubGlobal('fetch', fetch);
    expect((await csrfDemoFetch('/api/users/99', { method: 'PUT', body: '{"address":"forged"}' })).status).toBe(403);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('reads the real catalog rather than static fixture products in database mode', async () => {
    configure({ csrfDemoMode: 'protected', csrfDemoStorage: 'database' });
    const fetch = vi.fn().mockResolvedValue(json([{ id: 83, name: 'Product from database' }])); vi.stubGlobal('fetch', fetch);
    const response = await csrfDemoFetch('/api/products');
    expect(await response.json()).toEqual([{ id: 83, name: 'Product from database' }]);
    expect(fetch.mock.calls[0][0]).toBe('/__csrf-demo/catalog/products');
  });
  it('sends server token and session cookie on legitimate updates', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json({ token: 'session-token', headerName: 'X-CSRF-TOKEN' }))
      .mockResolvedValueOnce(json({ address: 'new address' }));
    vi.stubGlobal('fetch', fetch);
    await demoPost('/api/address', { address: 'new address' });
    expect(fetch.mock.calls[0][0]).toBe('/__csrf-demo/csrf');
    const [url, options] = fetch.mock.calls[1];
    expect(url).toBe('/__csrf-demo/api/address');
    expect(options.credentials).toBe('same-origin');
    expect(options.headers['X-CSRF-TOKEN']).toBe('session-token');
    expect(options.body.get('address')).toBe('new address');
    expect(options.headers.Authorization).toBeUndefined();
  });
  it('does not update when token retrieval fails', async () => {
    const fetch = vi.fn().mockResolvedValue(json({}, 502)); vi.stubGlobal('fetch', fetch);
    await expect(demoPost('/api/address', { address: 'x' })).rejects.toThrow('token');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('never falls through to production order or payment endpoints', async () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    expect((await csrfDemoFetch('https://real.invalid/api/orders', { method: 'POST', body: '{}' })).status).toBe(403);
    expect((await csrfDemoFetch('https://real.invalid/api/payments/momo/create', { method: 'POST' })).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('login uses real session authentication and reads address back from server', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json({ token: 'first-token', headerName: 'X-CSRF-TOKEN' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(json({ id: 42, address: 'server address' }));
    vi.stubGlobal('fetch', fetch);
    const response = await csrfDemoFetch('http://localhost:8080/api/auth/login', { method: 'POST', body: JSON.stringify({ username: 'csrf_demo', password: 'demo-only' }) });
    const user = await response.json();
    expect(user.address).toBe('server address'); expect(user.id).toBe('42'); expect(user.token).toBeUndefined();
    expect(fetch.mock.calls[1][0]).toBe('/__csrf-demo/login');
    expect(fetch.mock.calls[2][0]).toBe('/__csrf-demo/api/address');
  });
  it('does not fetch profile or fake successful save after a rejected update', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json({ id: 42, address: 'original' }))
      .mockResolvedValueOnce(json({ token: 'current-token', headerName: 'X-CSRF-TOKEN' }))
      .mockResolvedValueOnce(json({}, 403)); vi.stubGlobal('fetch', fetch);
    const response = await csrfDemoFetch('/api/users/42', { method: 'PUT', body: '{"address":"new"}' });
    expect(response.status).toBe(403); expect(fetch).toHaveBeenCalledTimes(3);
  });
});
