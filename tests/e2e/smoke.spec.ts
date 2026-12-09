import { test, expect } from '@playwright/test';

// Public pages and route protection. No sign-in needed.

test('landing page shows the product and links to sign-in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Build a CV(\/Resume)? that moves you forward/);
  // Button-styled links are real links (finding F18 fixed).
  await page.getByRole('main').getByRole('link', { name: /^Create your CV/ }).first().click();
  await expect(page).toHaveURL(/\/login$/);
});

test('landing page anchors exist and the theme switch keeps the choice after reload', async ({ page }) => {
  await page.goto('/');
  for (const id of ['product', 'how-it-works', 'features', 'faq', 'writing-tips']) {
    await expect(page.locator(`#${id}`)).toHaveCount(1);
  }
  const toggle = page.getByRole('radiogroup', { name: 'Theme' }).first();
  if (await toggle.isVisible()) {
    await toggle.getByRole('radio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.getByRole('radiogroup', { name: 'Theme' }).first().getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
  }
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
