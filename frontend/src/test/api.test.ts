import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  ApiService,
  getApiBaseUrl,
  resolveImageUrl,
  setAuthToken,
  getAuthToken,
  clearAuthToken,
} from '../services/api';

declare global {
  interface Window {
    __APP_CONFIG__?: { apiUrl?: string };
  }
}

describe('api service', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    localStorage.clear();
    delete window.__APP_CONFIG__;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    delete window.__APP_CONFIG__;
  });

  describe('getApiBaseUrl', () => {
    it('omits ambient cookies for anonymous and Bearer API requests', async () => {
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => [] });
      global.fetch = fetchMock as unknown as typeof fetch;
      await ApiService.getProducts();
      expect(fetchMock.mock.calls[0][1].credentials).toBe('omit');
      setAuthToken('explicit-token');
      await ApiService.getProducts();
      expect(fetchMock.mock.calls[1][1].credentials).toBe('omit');
      expect(new Headers(fetchMock.mock.calls[1][1].headers).get('Authorization')).toBe('Bearer explicit-token');
    });
    it('falls back to localhost:8080/api when no runtime config is set', () => {
      expect(getApiBaseUrl()).toBe('http://localhost:8080/api');
    });

    it('uses window.__APP_CONFIG__.apiUrl and ensures /api suffix without trailing slashes', () => {
      window.__APP_CONFIG__ = { apiUrl: 'https://be.up.railway.app/' };
      expect(getApiBaseUrl()).toBe('https://be.up.railway.app/api');

      window.__APP_CONFIG__ = { apiUrl: 'https://be.up.railway.app/api///' };
      expect(getApiBaseUrl()).toBe('https://be.up.railway.app/api');

      window.__APP_CONFIG__ = { apiUrl: 'https://be.up.railway.app/api' };
      expect(getApiBaseUrl()).toBe('https://be.up.railway.app/api');
    });

    it('falls back to default when runtime apiUrl is empty', () => {
      window.__APP_CONFIG__ = { apiUrl: '   ' };
      expect(getApiBaseUrl()).toBe('http://localhost:8080/api');
    });
  });

  describe('resolveImageUrl', () => {
    it('returns empty string for empty input', () => {
      expect(resolveImageUrl('')).toBe('');
    });

    it('keeps absolute http/https URLs unchanged', () => {
      expect(resolveImageUrl('https://cdn.example.com/img.png')).toBe('https://cdn.example.com/img.png');
      expect(resolveImageUrl('http://cdn.example.com/img.png')).toBe('http://cdn.example.com/img.png');
    });

    it('prepends backend origin for /api/ paths without producing /api/api/', () => {
      window.__APP_CONFIG__ = { apiUrl: 'https://be.up.railway.app/api' };
      expect(resolveImageUrl('/api/upload/file.jpg')).toBe('https://be.up.railway.app/api/upload/file.jpg');
      expect(resolveImageUrl('/api/upload/file.jpg')).not.toContain('/api/api/');
    });

    it('returns non-/api relative paths unchanged', () => {
      expect(resolveImageUrl('/images/logo.png')).toBe('/images/logo.png');
    });
  });

  describe('ApiService endpoints & apiFetch auth', () => {
    it('validatePromotion sends POST to /promotions/{code}/validate?orderAmount=...', async () => {
      window.__APP_CONFIG__ = { apiUrl: 'https://be.up.railway.app' };
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ valid: true, promo: { id: 1, code: 'SALE10' } }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const res = await ApiService.validatePromotion('SALE 10', 120000);
      expect(res.valid).toBe(true);
      expect(fetchMock).toHaveBeenCalledWith(
        'https://be.up.railway.app/api/promotions/SALE%2010/validate?orderAmount=120000',
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('getAllPaymentTransactions fetches GET /api/payments', async () => {
      window.__APP_CONFIG__ = { apiUrl: 'https://be.up.railway.app/api' };
      const mockTx = [{ id: 1, orderId: 10, paymentMethod: 'momo', amount: 50000, status: 'success', createdAt: '' }];
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockTx,
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const result = await ApiService.getAllPaymentTransactions();
      expect(result).toEqual(mockTx);
      expect(fetchMock).toHaveBeenCalledWith('https://be.up.railway.app/api/payments', expect.any(Object));
    });

    it('attaches Authorization Bearer token and clears it on 401 for non-login requests', async () => {
      setAuthToken('jwt-token-123');
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: 'Unauthorized' }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      await expect(ApiService.getOrders()).rejects.toThrow();

      const [, init] = fetchMock.mock.calls[0];
      const headers = new Headers(init.headers);
      expect(headers.get('Authorization')).toBe('Bearer jwt-token-123');
      expect(getAuthToken()).toBeNull();
    });

    it('does not clear auth token on 401 from /auth/login', async () => {
      setAuthToken('existing-token');
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => 'Invalid credentials',
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      await expect(ApiService.login({ username: 'u', password: 'wrong' })).rejects.toThrow('Invalid credentials');
      expect(getAuthToken()).toBe('existing-token');
      clearAuthToken();
    });

    it('throws on failed RBAC mutation responses', async () => {
      const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 403 });
      global.fetch = fetchMock as unknown as typeof fetch;

      await expect(ApiService.assignPermissionToRole(1, 2)).rejects.toThrow();
      await expect(ApiService.removePermissionFromRole(1, 2)).rejects.toThrow();
      await expect(ApiService.assignRoleToUser(1, 2)).rejects.toThrow();
      await expect(ApiService.removeRoleFromUser(1, 2)).rejects.toThrow();
    });

    it('calculateDeliveryFee calls GET /delivery-areas/calculate-fee with query params', async () => {
      window.__APP_CONFIG__ = { apiUrl: 'https://be.up.railway.app/api' };
      const payload = { shippingFee: 0, freeShipThreshold: 150000, isFreeShip: true, areaName: 'Quận 1' };
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => payload,
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const res = await ApiService.calculateDeliveryFee(1, 150000);
      expect(res).toEqual(payload);
      expect(fetchMock).toHaveBeenCalledWith(
        'https://be.up.railway.app/api/delivery-areas/calculate-fee?areaId=1&subtotal=150000',
        expect.any(Object)
      );
    });

    it('createOrder surfaces exact backend 400 error message and status', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ error: 'Món Bánh Canh Cá Lóc hiện đã hết hàng' }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      await expect(ApiService.createOrder({ items: [] })).rejects.toMatchObject({
        message: 'Món Bánh Canh Cá Lóc hiện đã hết hàng',
        status: 400,
      });
    });

    it('getTables fetches GET /tables and maps table fields', async () => {
      window.__APP_CONFIG__ = { apiUrl: 'https://be.up.railway.app/api' };
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [
          { id: 1, tableNumber: 'A01', capacity: 4, position: 'Khu A', status: 'occupied', currentOrderId: 99, isActive: true },
        ],
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const tables = await ApiService.getTables();
      expect(tables).toEqual([
        { id: 1, tableNumber: 'A01', capacity: 4, position: 'Khu A', status: 'occupied', currentOrderId: 99, isActive: true },
      ]);
      expect(fetchMock).toHaveBeenCalledWith('https://be.up.railway.app/api/tables', expect.any(Object));
    });

    it('createOrAppendTableOrder sends POST /tables/{id}/order and maps tableId/tableNumber on Order', async () => {
      window.__APP_CONFIG__ = { apiUrl: 'https://be.up.railway.app/api' };
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          id: 55,
          customerName: 'Khách bàn A01',
          orderType: 'dine-in',
          tableId: 1,
          tableNumber: 'A01',
          totalAmount: 65000,
          items: [{ productName: 'Bánh Canh Cá Lóc', quantity: 1, price: 65000, subtotal: 65000 }],
        }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const order = await ApiService.createOrAppendTableOrder(1, {
        customerName: 'Khách bàn A01',
        items: [{ productName: 'Bánh Canh Cá Lóc', quantity: 1, price: 65000, subtotal: 65000 }],
      });
      expect(order.id).toBe('55');
      expect(order.tableId).toBe(1);
      expect(order.tableNumber).toBe('A01');
      expect(fetchMock).toHaveBeenCalledWith(
        'https://be.up.railway.app/api/tables/1/order',
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('transferTable sends POST /tables/{fromId}/transfer/{toId} and surfaces backend error', async () => {
      window.__APP_CONFIG__ = { apiUrl: 'https://be.up.railway.app/api' };
      const fetchMock = vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          message: 'Đã chuyển bàn',
          fromTable: { id: 1, tableNumber: 'A01', capacity: 4, status: 'available', currentOrderId: null, isActive: true },
          toTable: { id: 2, tableNumber: 'B02', capacity: 4, status: 'occupied', currentOrderId: 55, isActive: true },
          order: { id: 55, orderType: 'dine-in', tableId: 2, tableNumber: 'B02', totalAmount: 65000, items: [] },
        }),
      }).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ error: 'Bàn đích không khả dụng' }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const res = await ApiService.transferTable(1, 2);
      expect(res.fromTable.status).toBe('available');
      expect(res.toTable.tableNumber).toBe('B02');
      expect(res.order.tableNumber).toBe('B02');
      expect(fetchMock).toHaveBeenCalledWith(
        'https://be.up.railway.app/api/tables/1/transfer/2',
        expect.objectContaining({ method: 'POST' })
      );

      await expect(ApiService.transferTable(1, 3)).rejects.toThrow('Bàn đích không khả dụng');
    });

    it('checkoutTable sends POST /tables/{id}/checkout?paymentMethod=...', async () => {
      window.__APP_CONFIG__ = { apiUrl: 'https://be.up.railway.app/api' };
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          message: 'Đã thanh toán và trả bàn',
          order: { id: 55, status: 'completed', paymentStatus: 'paid', paymentMethod: 'momo', totalAmount: 65000, items: [] },
          table: { id: 1, tableNumber: 'A01', capacity: 4, status: 'available', currentOrderId: null, isActive: true },
        }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const res = await ApiService.checkoutTable(1, 'momo');
      expect(res.order.status).toBe('completed');
      expect(res.table.status).toBe('available');
      expect(fetchMock).toHaveBeenCalledWith(
        'https://be.up.railway.app/api/tables/1/checkout?paymentMethod=momo',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });
});
