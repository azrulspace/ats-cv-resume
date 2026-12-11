// Salary insights on STAGING (1.3.5): estimates from curated official data, no AI and no quota.
// Desktop, then a 375 px phone width.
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
    .map(el => `${el.tagName}.${String(el.getAttribute('class') ?? '').slice(0, 80)}`).slice(0, 7);
});

// v1.4.1: the standalone Salary page was replaced by the Career Level & Salary Snapshot in each report.
test('the standalone salary page is gone: no nav link, and old links land on Analysis', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.getByRole('link', { name: 'Analysis', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Salary', exact: true })).toHaveCount(0);
  await page.goto('/salary');
  await expect(page).toHaveURL(/\/analysis$/);
  expect(await overflowing(page)).toEqual([]);
});
