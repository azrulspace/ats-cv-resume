// Signed-in on STAGING: an untouched blank resume is not kept; the theme can be changed inside the editor.
import { test, expect } from '@playwright/test';
import { hasTestUser, signInTestUser } from './session';

test.skip(!hasTestUser(), 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD (staging test user) to run signed-in tests.');

test('leaving an empty resume asks first and discards it; the theme switch works in the editor', async ({ page, context }) => {
  const session = await signInTestUser();
  await context.addCookies(session.cookies);
  await page.goto('/dashboard');
  // The dashed card and the header button open the same chooser.
  await page.getByRole('button', { name: /^New resume/ }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Start from scratch/ }).click();
  await expect(page).toHaveURL(/\/resume\/[0-9a-f-]{36}\/edit$/, { timeout: 30_000 });
  const id = page.url().split('/').at(-2)!;

  try {
    // Theme without leaving the editor.
    await page.getByRole('button', { name: 'Theme' }).click();
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Theme' }).click();
    await page.getByRole('menuitemradio', { name: 'Light' }).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    await page.keyboard.press('Escape');

    // Back with nothing typed: confirm dialog, "Keep editing" stays.
    await page.getByRole('link', { name: 'Back to dashboard' }).click();
    const dialog = page.getByRole('dialog', { name: 'Leave this empty resume?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
    await expect(page).toHaveURL(/\/edit$/);

    // Discard: back on the dashboard and the resume is gone from the database.
    await page.getByRole('link', { name: 'Back to dashboard' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Discard and leave' }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
    await expect.poll(async () => (await session.supabase.from('resumes').select('id').eq('id', id)).data?.length).toBe(0);
  } finally {
    await session.supabase.from('resumes').delete().eq('id', id);
  }
});

test('a blank resume left without the Back button (browser back, closed tab) is not listed', async ({ page, context }) => {
  const session = await signInTestUser();
  await context.addCookies(session.cookies);
  await page.goto('/dashboard');
  await page.getByRole('heading', { name: 'Your resumes' }).waitFor();

  await page.getByRole('button', { name: 'New resume', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Start from scratch/ }).click();
  await expect(page).toHaveURL(/\/resume\/[0-9a-f-]{36}\/edit$/, { timeout: 30_000 });
  const id = page.url().split('/').at(-2)!;
  try {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Your resumes' })).toBeVisible();
    // Check this resume only: other tests run in parallel for the same user and change the total.
    await expect(page.getByTestId('resume-card').first().or(page.getByText(/No resumes yet|Create your first/i)).first()).toBeVisible();
    await expect(page.locator(`a[href="/resume/${id}/edit"]`)).toHaveCount(0);
  } finally {
    await session.supabase.from('resumes').delete().eq('id', id);
  }
});
