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

async function choose(page: Page, testId: string, option: string) {
  await page.getByTestId(testId).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

test('salary page: local and international estimates with sources, insufficient data where not covered', async ({ page }) => {
  const aiCalls: string[] = [];
  page.on('request', r => { if (r.url().includes('/api/analyses') || r.url().includes('generativelanguage')) aiCalls.push(r.url()); });

  await page.goto('/salary');
  await expect(page.getByRole('heading', { name: 'Salary insights', level: 1 })).toBeVisible();
  await choose(page, 'salary-role', 'Software developer');

  const local = page.getByTestId('salary-local');
  await expect(local.getByTestId('salary-estimate')).toContainText('per month');
  await local.getByText('About this estimate').click();
  await expect(local.getByRole('link', { name: /BPS/ })).toBeVisible();

  const intl = page.getByTestId('salary-international');
  await expect(intl.getByTestId('salary-estimate')).toContainText('per year');
  await expect(intl).toContainText('ECB reference rate');
  await intl.getByText('About this estimate').click();
  await expect(intl.getByRole('link', { name: /Bureau of Labor Statistics/ })).toBeVisible();

  await choose(page, 'salary-target', 'United Kingdom');
  await expect(intl.getByRole('link', { name: /Office for National Statistics/ })).toBeVisible();

  // v1.4.1: Singapore (MOM) and Malaysia (DOSM) have official data; Australia still has none.
  await choose(page, 'salary-target', 'Singapore');
  await expect(intl.getByTestId('salary-estimate')).toContainText('per month');
  // "About this estimate" is still open from the US step.
  await expect(intl.getByRole('link', { name: /Ministry of Manpower/ })).toBeVisible();
  await choose(page, 'salary-target', 'Malaysia');
  await expect(intl.getByTestId('salary-estimate')).toContainText('per month');
  await choose(page, 'salary-target', 'Australia');
  await expect(intl.getByTestId('salary-insufficient')).toContainText('no verified official benchmark');
  await expect(intl.getByTestId('salary-insufficient')).toContainText('Countries with data');
  await expect(intl.getByTestId('salary-estimate')).toHaveCount(0);

  await choose(page, 'salary-province', 'DKI Jakarta');
  await expect(local.getByTestId('salary-estimate')).toContainText('DKI Jakarta');

  expect(await overflowing(page)).toEqual([]);
  // Phone width: the cards stack and nothing scrolls sideways.
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(local.getByTestId('salary-estimate')).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
  expect(aiCalls).toEqual([]);
});
