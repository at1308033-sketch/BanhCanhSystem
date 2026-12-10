import { User } from '../types';

export type AppTab = 'home' | 'menu' | 'about' | 'tracking' | 'profile' | 'admin' | 'driver';

export interface ParsedAppRoute {
  tab: AppTab;
  showConfirmation: boolean;
  profileUserId?: string;
  orderId?: string;
  checkoutUserId?: string;
}

/**
 * Parse browser pathname + search into application navigation state.
 * Supports:
 * - / or /home
 * - /menu
 * - /about
 * - /profile?id=<userId> (also /profile/<userId>)
 * - /orders or /orders?orderId=<id> (also /orders/<id>, /tracking)
 * - /checkout or /checkout?userId=<userId>
 * - /admin
 * - /driver
 */
export function parseAppRoute(pathname: string, search: string = ''): ParsedAppRoute {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search || '');

  if (cleanPath === '/menu') {
    return { tab: 'menu', showConfirmation: false };
  }
  if (cleanPath === '/about') {
    return { tab: 'about', showConfirmation: false };
  }
  if (cleanPath === '/checkout') {
    const checkoutUserId = params.get('userId') || params.get('uid') || undefined;
    return { tab: 'menu', showConfirmation: true, checkoutUserId };
  }
  if (cleanPath === '/profile' || cleanPath.startsWith('/profile/')) {
    const pathId = cleanPath.startsWith('/profile/') ? decodeURIComponent(cleanPath.slice('/profile/'.length)) : undefined;
    const profileUserId = params.get('id') || pathId || undefined;
    return { tab: 'profile', showConfirmation: false, profileUserId };
  }
  if (cleanPath === '/orders' || cleanPath.startsWith('/orders/') || cleanPath === '/tracking') {
    const pathOrderId = cleanPath.startsWith('/orders/') ? decodeURIComponent(cleanPath.slice('/orders/'.length)) : undefined;
    const orderId = params.get('orderId') || params.get('id') || pathOrderId || undefined;
    return { tab: 'tracking', showConfirmation: false, orderId };
  }
  if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
    return { tab: 'admin', showConfirmation: false };
  }
  if (cleanPath === '/driver' || cleanPath.startsWith('/driver/')) {
    return { tab: 'driver', showConfirmation: false };
  }

  return { tab: 'home', showConfirmation: false };
}

/**
 * Build canonical URL for the current application view & authenticated user.
 */
export function buildAppUrl(options: {
  tab: string;
  showConfirmation: boolean;
  user: User | null;
  selectedOrderId?: string | null;
}): string {
  const { tab, showConfirmation, user, selectedOrderId } = options;

  if (user?.role === 'driver') {
    return `/driver?id=${encodeURIComponent(String(user.id))}`;
  }

  if (user && (user.role === 'admin' || user.role === 'super_admin')) {
    if (tab === 'profile') {
      return `/profile?id=${encodeURIComponent(String(user.id))}`;
    }
    return '/admin';
  }

  if (showConfirmation) {
    return user?.id
      ? `/checkout?userId=${encodeURIComponent(String(user.id))}`
      : '/checkout';
  }

  switch (tab) {
    case 'menu':
      return '/menu';
    case 'about':
      return '/about';
    case 'profile':
      return user?.id
        ? `/profile?id=${encodeURIComponent(String(user.id))}`
        : '/';
    case 'tracking': {
      const params = new URLSearchParams();
      if (user?.id) params.set('userId', String(user.id));
      if (selectedOrderId) params.set('orderId', String(selectedOrderId));
      const qs = params.toString();
      return qs ? `/orders?${qs}` : '/orders';
    }
    case 'home':
    default:
      return '/';
  }
}

/**
 * Scoped cart storage key per user so switching accounts never leaks cart items across users.
 */
export function getCartStorageKey(user: Pick<User, 'id'> | null): string {
  return user?.id ? `banhcanh_cart_user_${user.id}` : 'banhcanh_cart_guest';
}
