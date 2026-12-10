import { describe, it, expect } from 'vitest';
import { buildAppUrl, getCartStorageKey, parseAppRoute } from '../utils/router';
import { User } from '../types';

const customerUser: User = {
  id: '42',
  username: 'khachhang',
  email: 'khach@example.com',
  role: 'customer',
  isActive: true,
};

const adminUser: User = {
  id: '1',
  username: 'admin',
  email: 'admin@example.com',
  role: 'admin',
  isActive: true,
};

const driverUser: User = {
  id: '7',
  username: 'driver1',
  email: 'driver1@example.com',
  role: 'driver',
  isActive: true,
};

describe('router utilities', () => {
  it('parses root, menu, about, admin, driver routes', () => {
    expect(parseAppRoute('/', '')).toEqual({ tab: 'home', showConfirmation: false });
    expect(parseAppRoute('/menu', '')).toEqual({ tab: 'menu', showConfirmation: false });
    expect(parseAppRoute('/about', '')).toEqual({ tab: 'about', showConfirmation: false });
    expect(parseAppRoute('/admin', '')).toEqual({ tab: 'admin', showConfirmation: false });
    expect(parseAppRoute('/driver', '')).toEqual({ tab: 'driver', showConfirmation: false });
  });

  it('parses profile query (?id=) and path (/profile/:id)', () => {
    expect(parseAppRoute('/profile', '?id=42')).toEqual({
      tab: 'profile',
      showConfirmation: false,
      profileUserId: '42',
    });
    expect(parseAppRoute('/profile/99', '')).toEqual({
      tab: 'profile',
      showConfirmation: false,
      profileUserId: '99',
    });
  });

  it('parses orders (?orderId=) and checkout (?userId=) routes', () => {
    expect(parseAppRoute('/orders', '?userId=42&orderId=DH-101')).toEqual({
      tab: 'tracking',
      showConfirmation: false,
      orderId: 'DH-101',
    });
    expect(parseAppRoute('/orders/55', '')).toEqual({
      tab: 'tracking',
      showConfirmation: false,
      orderId: '55',
    });
    expect(parseAppRoute('/checkout', '?userId=42')).toEqual({
      tab: 'menu',
      showConfirmation: true,
      checkoutUserId: '42',
    });
  });

  it('builds canonical user-scoped URLs for profile, orders, checkout, admin, driver', () => {
    expect(buildAppUrl({ tab: 'profile', showConfirmation: false, user: customerUser })).toBe('/profile?id=42');
    expect(buildAppUrl({ tab: 'profile', showConfirmation: false, user: null })).toBe('/');
    expect(buildAppUrl({ tab: 'tracking', showConfirmation: false, user: customerUser, selectedOrderId: '105' })).toBe(
      '/orders?userId=42&orderId=105'
    );
    expect(buildAppUrl({ tab: 'menu', showConfirmation: true, user: customerUser })).toBe('/checkout?userId=42');
    expect(buildAppUrl({ tab: 'admin', showConfirmation: false, user: adminUser })).toBe('/admin');
    expect(buildAppUrl({ tab: 'profile', showConfirmation: false, user: adminUser })).toBe('/profile?id=1');
    expect(buildAppUrl({ tab: 'home', showConfirmation: false, user: driverUser })).toBe('/driver?id=7');
  });

  it('isolates cart storage keys per user and guest', () => {
    expect(getCartStorageKey(null)).toBe('banhcanh_cart_guest');
    expect(getCartStorageKey(customerUser)).toBe('banhcanh_cart_user_42');
    expect(getCartStorageKey(adminUser)).toBe('banhcanh_cart_user_1');
    expect(getCartStorageKey(customerUser)).not.toBe(getCartStorageKey(adminUser));
  });
});
