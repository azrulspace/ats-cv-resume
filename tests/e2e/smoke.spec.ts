import { test, expect } from '@playwright/test';

// Public pages and route protection. No sign-in needed.

test('landing page shows the product and links to sign-in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Build a CV(\/Resume)? that moves you forward/);
  // Button-styled links are real links (finding F18 fixed).
  await page.getByRole('main').getByRole('link', { name: /^Create your CV/ }).first().click();
  await expect(page).toHaveURL(/\/login$/);
});

test('security headers are sent on pages and API routes (1.4.0)', async ({ request }) => {
  for (const path of ['/', '/login', '/api/imports']) {
    const res = await request.get(path, { maxRedirects: 0 });
    const h = res.headers();
    expect(h['x-content-type-options'], path).toBe('nosniff');
    expect(h['x-frame-options'], path).toBe('DENY');
    expect(h['content-security-policy'], path).toContain("frame-ancestors 'none'");
    expect(h['referrer-policy'], path).toBe('strict-origin-when-cross-origin');
    expect(h['x-powered-by'], path).toBeUndefined();
  }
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

for (const path of ['/dashboard', '/settings', '/analysis', '/salary', '/resume/00000000-0000-0000-0000-000000000000/edit']) {
  test(`signed-out visit to ${path} redirects to login`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  });
}

// English and Indonesian (1.3.3). The radio shows "ID" on phones and "Bahasa Indonesia" on wider screens.
const indonesian = /^(ID|Bahasa Indonesia)$/;
const english = /^(EN|English)$/;

test('the landing page switches to Indonesian at /id and remembers it', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('radiogroup', { name: 'Language' }).getByRole('radio', { name: indonesian }).click();
  await expect(page).toHaveURL(/\/id$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Buat CV/Resume yang membawa Anda melangkah maju');
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');

  // The choice is remembered: / sends this visitor to /id, and login is in Indonesian.
  await page.goto('/');
  await expect(page).toHaveURL(/\/id$/);
  await page.goto('/login');
  await expect(page.getByRole('button', { name: /Lanjutkan dengan Google/ })).toBeVisible();
  await page.getByRole('link', { name: 'Kembali ke beranda' }).click();
  await expect(page).toHaveURL(/\/id$/);

  // Back to English.
  await page.getByRole('radiogroup', { name: 'Bahasa' }).getByRole('radio', { name: english }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Build a CV(\/Resume)? that moves you forward/);
});

test('/id opens in Indonesian without a saved choice and is never redirected', async ({ page }) => {
  await page.goto('/id');
  await expect(page).toHaveURL(/\/id$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await expect(page.getByRole('link', { name: 'Masuk' }).first()).toBeAttached();
});

for (const path of ['/', '/id', '/login']) {
  test(`${path} fits the screen width (no sideways scrolling)`, async ({ page, context, baseURL }) => {
    // Indonesian labels are the longer ones: check the login page in Indonesian too.
    if (path === '/login') await context.addCookies([{ name: 'ordalincv-locale', value: 'id', url: baseURL! }]);
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
