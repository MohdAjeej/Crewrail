import { describe, expect, it } from 'vitest';
import { fmtDate, fmtDateTime } from './format';

describe('dates', () => {
  it('shows a plain date as that day in every time zone', () => {
    for (const tz of ['America/Toronto', 'Asia/Kolkata', 'Pacific/Auckland']) expect(fmtDate('2026-01-01', tz)).toBe('Jan 1, 2026');
  });
  it('converts a timestamp to the operational time zone', () => {
    expect(fmtDateTime('2026-01-01T03:00:00Z', 'America/Toronto')).toBe('Dec 31, 2025 22:00');
  });
  it('shows a dash for a missing or invalid value', () => {
    expect(fmtDate(null)).toBe('—');
    expect(fmtDate('nonsense')).toBe('—');
  });
});
