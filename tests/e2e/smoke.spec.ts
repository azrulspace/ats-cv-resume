import { test, expect } from '@playwright/test';

// Public pages and route protection. No sign-in needed.

test('landing page shows the product and links to sign-in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('actually get interviews');
  // Found by text: button-styled links currently expose role="button" (finding F18).
  await page.getByText('Start Building Free').click();
  await expect(page).toHaveURL(/\/login$/);
});

test('login page offers Google sign-in and its logo links home', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('button', { name: /Continue with Google/ })).toBeVisible();
  await page.getByRole('link', { name: 'Back to home page' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('login page shows the error after a failed sign-in', async ({ page }) => {
  await page.goto('/login?error=auth_failed');
  await expect(page.getByText('Authentication failed. Please try again.')).toBeVisible();
});

test('login page shows no error normally', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByText('Authentication failed')).toHaveCount(0);
});

for (const path of ['/dashboard', '/settings', '/resume/00000000-0000-0000-0000-000000000000/edit']) {
  test(`signed-out visit to ${path} redirects to login`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  });
}
