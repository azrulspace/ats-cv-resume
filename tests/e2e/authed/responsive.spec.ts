// Signed-in pages fit phone, tablet and desktop widths in both app languages (1.4.0 regression matrix).
import { test, expect, type Page } from '@playwright/test';
import { hasTestUser, signInTestUser } from './session';

test.skip(!hasTestUser(), 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD (staging test user) to run signed-in tests.');

let session: Awaited<ReturnType<typeof signInTestUser>>;
test.beforeAll(async () => {
  session = await signInTestUser();
});
test.beforeEach(async ({ context }) => {
  await context.addCookies(session.cookies);
});

const overflowing = (page: Page) => page.evaluate(() => {
  const width = document.documentElement.clientWidth;
  return [...document.querySelectorAll('body *')]
    .filter(el => el.getBoundingClientRect().right > width + 1 && getComputedStyle(el).position !== 'fixed')
    .map(el => `${el.tagName}.${String(el.getAttribute('class') ?? '').slice(0, 60)}`).slice(0, 5);
});

const WIDTHS = [{ name: 'phone', width: 375, height: 800 }, { name: 'tablet', width: 768, height: 1024 }, { name: 'desktop', width: 1280, height: 800 }];
const PAGES = ['/dashboard', '/analysis', '/salary', '/settings'];

for (const locale of ['en', 'id'] as const) {
  test(`dashboard, analysis, salary and settings fit phone, tablet and desktop (${locale})`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'ordalincv-locale', value: locale, url: baseURL! }]);
    for (const size of WIDTHS) {
      await page.setViewportSize({ width: size.width, height: size.height });
      for (const path of PAGES) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.getByRole('list', { name: locale === 'id' ? 'Utama' : 'Main' })).toBeVisible();
        expect(await overflowing(page), `${path} at ${size.width}px (${locale})`).toEqual([]);
      }
    }
  });
}
