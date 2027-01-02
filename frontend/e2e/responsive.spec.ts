import { test, expect } from '@playwright/test';
import { signIn } from './helpers';

test('tabbed workspaces fit phone, tablet and desktop widths', async ({ page }) => {
  test.setTimeout(180000);
  await signIn(page, 'ADMIN');
  const issues: string[] = [];
  for (const path of ['/master', '/master/terminals', '/boards/BRD-0001', '/seniority', '/qualifications', '/vacation', '/admin/users', '/admin/privacy']) {
    await page.goto(path);
    await expect(page.getByRole('tablist').first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    for (const width of [320, 360, 375, 390, 414, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 850 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (overflow > 1) {
        issues.push([path,width,overflow].join(' '));
      }
    }
  }
  expect(issues).toEqual([]);
});
