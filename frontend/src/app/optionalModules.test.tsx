import { afterEach, describe, expect, it, vi } from 'vitest';
import { OPTIONAL_MODULES, parseModules } from '@/lib/env';
import { PERMISSION_GROUPS } from '@/lib/auth/permissions';

const PATHS = ['motor-coach', 'safety', 'regulatory', 'training', 'workforce-groups', 'analytics'];
async function load(modules: string) {
  vi.resetModules();
  vi.stubEnv('VITE_OPTIONAL_MODULES', modules);
  const [{ routes }, { staffNav }] = await Promise.all([import('./routes'), import('./nav')]);
  return {
    paths: (routes.find((r) => r.path === '/')!.children ?? []).map((r) => r.path ?? ''),
    nav: staffNav('ADMIN').flatMap((g) => g.items.map((i) => i.to)),
  };
}
afterEach(() => vi.unstubAllEnvs());

describe('optional modules', () => {
  it('reads known names only', () => {
    expect(parseModules(undefined)).toEqual([]);
    expect(parseModules(' Training, rail-safety ,nope')).toEqual(['rail-safety', 'training']);
  });
  it('are off by default: no route and no menu entry', async () => {
    const off = await load('');
    for (const p of PATHS) {
      expect(off.paths).not.toContain(p);
      expect(off.nav).not.toContain(`/${p}`);
    }
  }, 30_000);
  it('switch on one at a time', async () => {
    const one = await load('training');
    expect(one.paths).toContain('training');
    expect(one.nav).toContain('/training');
    expect(one.paths).not.toContain('safety');
  }, 30_000);
  it('each have a permission group', () => {
    expect(PERMISSION_GROUPS.flatMap((g) => g.module ?? []).sort()).toEqual([...OPTIONAL_MODULES].sort());
  });
});
