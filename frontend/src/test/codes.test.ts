import { describe, it, expect } from 'vitest';
import {
  formatOrderCode,
  formatUserCode,
  generateOfflineOrderCode,
  matchesOrderIdentifier,
} from '../utils/codes';

describe('standardized user and order code utilities', () => {
  it('formats sequential numeric user IDs to at least 6 digits (100001+)', () => {
    expect(formatUserCode(1)).toBe('100001');
    expect(formatUserCode('25')).toBe('100025');
    expect(formatUserCode('100042')).toBe('100042');
    expect(formatUserCode('1', '100099')).toBe('100099');
  });

  it('formats sequential order IDs to BCHxxxxxx format', () => {
    expect(formatOrderCode(1)).toBe('BCH000001');
    expect(formatOrderCode('42')).toBe('BCH000042');
    expect(formatOrderCode('1234567')).toBe('BCH1234567');
    expect(formatOrderCode('5', 'bch000005')).toBe('BCH000005');
    expect(formatOrderCode('DH-001')).toBe('DH-001');
  });

  it('generates standardized offline order codes with BCH + 6 digits', () => {
    expect(generateOfflineOrderCode(1)).toBe('BCH900001');
    expect(generateOfflineOrderCode(12)).toBe('BCH900012');
  });

  it('matches orders by raw numeric id, BCHxxxxxx code, or #BCHxxxxxx', () => {
    const order = { id: '7', orderCode: 'BCH000007' };
    expect(matchesOrderIdentifier(order, '7')).toBe(true);
    expect(matchesOrderIdentifier(order, 'BCH000007')).toBe(true);
    expect(matchesOrderIdentifier(order, '#bch000007')).toBe(true);
    expect(matchesOrderIdentifier(order, 'BCH000008')).toBe(false);
  });
});
