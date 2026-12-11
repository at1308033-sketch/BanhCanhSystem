import { Order } from '../types';

export const USER_CODE_OFFSET = 100_000;
export const ORDER_CODE_PREFIX = 'BCH';

/**
 * Standard user code: strictly numeric, >= 6 sequential digits starting at 100001.
 * Examples: 1 -> "100001", 25 -> "100025", 100001 -> "100001".
 */
export function formatUserCode(id?: string | number | null, explicitCode?: string | null): string {
  if (explicitCode && explicitCode.trim()) {
    return explicitCode.trim();
  }
  if (id === undefined || id === null || id === '') {
    return '';
  }
  const raw = String(id).trim();
  if (/^\d+$/.test(raw)) {
    const num = Number(raw);
    if (num >= USER_CODE_OFFSET) {
      return String(num);
    }
    return String(USER_CODE_OFFSET + num);
  }
  return raw;
}

/**
 * Standard order code: BCH + at least 6 sequential zero-padded digits.
 * Examples: 1 -> "BCH000001", 42 -> "BCH000042".
 * Preserves non-numeric mock/legacy IDs (e.g. "DH-001") when no explicit orderCode is present.
 */
export function formatOrderCode(id?: string | number | null, explicitCode?: string | null): string {
  if (explicitCode && explicitCode.trim()) {
    return explicitCode.trim().toUpperCase();
  }
  if (id === undefined || id === null || id === '') {
    return '';
  }
  const raw = String(id).trim();
  if (/^\d+$/.test(raw)) {
    return `${ORDER_CODE_PREFIX}${String(Number(raw)).padStart(6, '0')}`;
  }
  if (/^bch\d{6,}$/i.test(raw)) {
    return raw.toUpperCase();
  }
  return raw;
}

export function generateOfflineOrderCode(sequence: number): string {
  const safeSeq = Math.max(1, Math.floor(sequence));
  return `${ORDER_CODE_PREFIX}${String(900_000 + safeSeq).padStart(6, '0')}`;
}

export function matchesOrderIdentifier(
  order: Pick<Order, 'id' | 'orderCode'>,
  rawQuery: string
): boolean {
  const cleaned = rawQuery.trim().replace(/^#/, '').toLowerCase();
  if (!cleaned) return false;
  const formatted = formatOrderCode(order.id, order.orderCode).toLowerCase();
  const rawId = String(order.id || '').trim().toLowerCase();
  const explicitCode = String(order.orderCode || '').trim().toLowerCase();
  return cleaned === rawId || cleaned === formatted || (explicitCode !== '' && cleaned === explicitCode);
}
