import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ApiService, setAuthToken } from '../services/api';
import { csrfLabFetch, getCsrfLabMode } from '../services/csrf-lab';

describe('csrf-lab frontend adapter', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    localStorage.clear();
    delete (window as unknown as { __APP_CONFIG__?: unknown }).__APP_CONFIG__;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    delete (window as unknown as { __APP_CONFIG__?: unknown }).__APP_CONFIG__;
  });

  it('stays inactive when csrfLabMode is not set', () => {
    expect(getCsrfLabMode()).toBeUndefined();
  });

  it('attaches X-CSRF-TOKEN and same-origin cookie when placing order in secured mode', async () => {
    (window as unknown as { __APP_CONFIG__?: { csrfLabMode?: string } }).__APP_CONFIG__ = {
      csrfLabMode: 'secured',
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'lab-token-123' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 10, userId: 1, totalAmount: 50000, items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    global.fetch = fetchMock as unknown as typeof fetch;

    const order = await ApiService.createOrder({
      customerName: 'Khach Lab',
      phone: '0900000001',
      address: '10 Duong Hop Le',
      items: [{ productId: 1, quantity: 1 }],
    });

    expect(order.id).toBe('10');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe('/__csrf-lab/csrf');
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('same-origin');

    const [orderUrl, orderInit] = fetchMock.mock.calls[1];
    expect(orderUrl).toBe('/__csrf-lab/json-orders');
    expect(orderInit?.credentials).toBe('same-origin');
    expect((orderInit?.headers as Record<string, string>)['X-CSRF-TOKEN']).toBe('lab-token-123');
    expect((orderInit?.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('sends session cookie without X-CSRF-TOKEN in vulnerable mode', async () => {
    (window as unknown as { __APP_CONFIG__?: { csrfLabMode?: string } }).__APP_CONFIG__ = {
      csrfLabMode: 'vulnerable',
    };
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 11, userId: 1, totalAmount: 50000, items: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    await ApiService.createOrder({
      customerName: 'Khach Vulnerable',
      phone: '0900000001',
      address: '99 Duong Lab',
      items: [{ productId: 1, quantity: 1 }],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/__csrf-lab/json-orders');
    expect(init?.credentials).toBe('same-origin');
    expect((init?.headers as Record<string, string>)['X-CSRF-TOKEN']).toBeUndefined();
  });

  it('omits credentials on public catalog reads and fails closed on admin endpoints', async () => {
    (window as unknown as { __APP_CONFIG__?: { csrfLabMode?: string } }).__APP_CONFIG__ = {
      csrfLabMode: 'secured',
    };
    setAuthToken('ignored-jwt');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    await csrfLabFetch('http://localhost:8080/api/products', { method: 'GET' });
    expect(fetchMock.mock.calls[0][0]).toBe('/__csrf-lab/catalog/products');
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('omit');

    const blocked = await csrfLabFetch('http://localhost:8080/api/users/1/role', { method: 'PUT' });
    expect(blocked.status).toBe(403);
  });
});
