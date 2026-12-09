// App language on STAGING (1.3.3): Settings → Language changes the app, never resume content.
// Always switches the test user back to English at the end.
import { test, expect } from '@playwright/test';
import { hasTestUser, signInTestUser } from './session';

test.skip(!hasTestUser(), 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD (staging test user) to run signed-in tests.');

let session: Awaited<ReturnType<typeof signInTestUser>>;

test.beforeAll(async () => {
  session = await signInTestUser();
});
test.beforeEach(async ({ context }) => {
  await context.addCookies(session.cookies);
});

test('switching to Indonesian in Settings translates the app, and back', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  try {
    await page.getByRole('radiogroup', { name: 'Language' }).getByRole('radio', { name: /^(ID|Bahasa Indonesia)$/ }).click();
    await expect(page.getByRole('heading', { name: 'Pengaturan', level: 1 })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'id');
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Resume Anda');
  } finally {
    await page.goto('/settings');
    const group = page.getByRole('radiogroup', { name: /^(Language|Bahasa)$/ });
    const en = group.getByRole('radio', { name: /^(EN|English)$/ });
    if ((await en.getAttribute('aria-checked')) !== 'true') await en.click();
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  }
});
