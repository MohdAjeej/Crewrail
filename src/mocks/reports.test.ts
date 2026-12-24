import { beforeAll, describe, expect, it } from 'vitest';
import { ensureSeeded } from './db';
import { runReport } from './reports';

beforeAll(() => ensureSeeded());

describe('mock report runner', () => {
  it('groups and counts', () => {
    const r = runReport({ dataset: 'employees', groupBy: 'craft', aggregation: 'COUNT', measure: 'count' });
    expect(r.columns).toEqual(['craft', 'count']);
    expect(r.rows.reduce((s, x) => s + Number(x.count), 0)).toBeGreaterThan(0);
  });

  it('filters ISO dates lexically', () => {
    const all = runReport({ dataset: 'overtime', columns: ['date'] });
    const cut = String(all.rows[Math.floor(all.rows.length / 2)]?.date);
    const r = runReport({ dataset: 'overtime', columns: ['date'], filters: [{ field: 'date', op: 'gte', value: cut }] });
    expect(r.rows.every((x) => String(x.date) >= cut)).toBe(true);
    expect(r.rows.length).toBeLessThanOrEqual(all.rows.length);
  });
});
