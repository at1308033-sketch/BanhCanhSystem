import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  MEMBERSHIP_TIERS,
  getUserTier,
  calculateAutoDiscount,
  getVouchersForTier,
  formatVND,
} from '../services/membership';
import { ApiService } from '../services/api';

vi.mock('../services/api', () => ({
  ApiService: {
    getVouchers: vi.fn(),
    claimVoucher: vi.fn(),
    useVoucher: vi.fn(),
  },
}));

describe('membership service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  describe('getUserTier', () => {
    it('returns member tier for low spend or low order count', () => {
      expect(getUserTier(0, 0).name).toBe('member');
      expect(getUserTier(1999999, 10).name).toBe('member');
      expect(getUserTier(2000000, 9).name).toBe('member');
    });

    it('returns loyal tier when spent >= 2,000,000 and orders >= 10', () => {
      expect(getUserTier(2000000, 10).name).toBe('loyal');
      expect(getUserTier(10000000, 49).name).toBe('loyal');
      expect(getUserTier(9999999, 50).name).toBe('loyal');
    });

    it('returns vip tier when spent >= 10,000,000 and orders >= 50', () => {
      expect(getUserTier(10000000, 50).name).toBe('vip');
      expect(getUserTier(25000000, 120).name).toBe('vip');
    });
  });

  describe('calculateAutoDiscount', () => {
    it('returns 0 for member tier', () => {
      expect(calculateAutoDiscount(MEMBERSHIP_TIERS[0], 100000)).toBe(0);
    });

    it('returns 3% rounded for loyal tier', () => {
      expect(calculateAutoDiscount(MEMBERSHIP_TIERS[1], 100000)).toBe(3000);
      expect(calculateAutoDiscount(MEMBERSHIP_TIERS[1], 55555)).toBe(1667);
    });

    it('returns 7% rounded for vip tier', () => {
      expect(calculateAutoDiscount(MEMBERSHIP_TIERS[2], 100000)).toBe(7000);
    });
  });

  describe('getVouchersForTier', () => {
    it('fetches and filters vouchers by tierId when userId is provided', async () => {
      vi.mocked(ApiService.getVouchers).mockResolvedValue([
        {
          id: 10,
          userId: 5,
          tierId: 2,
          code: 'LOYAL10',
          discountPercent: 10,
          maxDiscount: 50000,
          minOrderAmount: 0,
          status: 'available',
          issuedAt: '2026-01-01T00:00:00Z',
          expiresAt: '2026-12-31T00:00:00Z',
        },
        {
          id: 11,
          userId: 5,
          tierId: 3,
          code: 'VIP15',
          discountPercent: 15,
          maxDiscount: 100000,
          minOrderAmount: 0,
          status: 'available',
          issuedAt: '2026-01-01T00:00:00Z',
          expiresAt: '2026-12-31T00:00:00Z',
        },
      ]);

      const vouchers = await getVouchersForTier(MEMBERSHIP_TIERS[1], 5);
      expect(ApiService.getVouchers).toHaveBeenCalledWith(5);
      expect(vouchers).toHaveLength(1);
      expect(vouchers[0]).toMatchObject({ id: '10', code: 'LOYAL10', discountPercent: 10 });
    });

    it('falls back to localStorage when userId is omitted or API rejects', async () => {
      const localVouchers = [
        { id: 'v1', code: 'LOCAL10', discountPercent: 10, maxDiscount: 50000, claimedAt: '', expiredAt: '' },
      ];
      localStorage.setItem('banhcanh_vouchers_loyal', JSON.stringify(localVouchers));

      expect(await getVouchersForTier(MEMBERSHIP_TIERS[1])).toEqual(localVouchers);

      vi.mocked(ApiService.getVouchers).mockRejectedValue(new Error('offline'));
      expect(await getVouchersForTier(MEMBERSHIP_TIERS[1], 5)).toEqual(localVouchers);
    });
  });

  describe('formatVND', () => {
    it('formats currency with vi-VN separators and đ suffix', () => {
      expect(formatVND(0)).toBe('0 đ');
      expect(formatVND(65000)).toBe('65.000 đ');
      expect(formatVND(2000000)).toBe('2.000.000 đ');
    });
  });
});
