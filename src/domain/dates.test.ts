import { describe, expect, it } from 'vitest';
import { formatClock } from './dates';

describe('formatClock', () => {
  it('uses a 12-hour clock', () => {
    expect(formatClock('17:51')).toBe('5:51 PM');
    expect(formatClock('07:30')).toBe('7:30 AM');
    expect(formatClock('00:05')).toBe('12:05 AM');
    expect(formatClock('12:00')).toBe('12:00 PM');
  });
});
