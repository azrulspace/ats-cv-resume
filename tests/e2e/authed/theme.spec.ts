// Dark mode on STAGING: the app chrome turns dark, the resume paper stays white (design doc §9).
// Creates its own resume and deletes it afterwards.
import { test, expect, type Page } from '@playwright/test';
import { hasTestUser, signInTestUser } from './session';

test.skip(!hasTestUser(), 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD (staging test user) to run signed-in tests.');

let session: Awaited<ReturnType<typeof signInTestUser>>;
let resumeId = '';

test.beforeAll(async () => {
  session = await signInTestUser();
  const { data, error } = await session.supabase.rpc('create_resume_with_sections', {
    p_title: 'Theme E2E - Temporary',
    p_sections: [
      { section_type: 'personal_info', title: 'Personal Information', position: 0, is_visible: true, entries: [{ full_name: 'Theme Test', professional_title: '', email: 'theme@example.com', phone: '', city: '', country: '', linkedin_url: '', portfolio_url: '', github_url: '', other_links: [] }] },
      { section_type: 'summary', title: 'Professional Summary', position: 1, is_visible: true, entries: [{ summary: 'Sample summary for the theme test.' }] },
    ],
  });
  if (error) throw error;
  resumeId = data as string;
});
test.afterAll(async () => {
  if (resumeId) await session.supabase.from('resumes').delete().eq('id', resumeId);
});
test.beforeEach(async ({ context }) => {
  await context.addCookies(session.cookies);
});

const paper = (page: Page) => page.getByTestId('resume-page').first().evaluate(el => {
  const s = getComputedStyle(el);
  return { background: s.backgroundColor, color: s.color, scheme: s.colorScheme };
});
const WHITE_PAPER = { background: 'rgb(255, 255, 255)', color: 'rgb(0, 0, 0)', scheme: 'light' };

test('the resume paper stays white in dark mode (theme from the user menu), after a reload, and in thumbnails', async ({ page }) => {
  await page.goto(`/resume/${resumeId}/edit`);
  await expect(page.getByTestId('resume-page').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  expect(await paper(page)).toEqual(WHITE_PAPER);

  // The theme lives in the account menu on the dashboard (not in the editor toolbar).
  await page.goto('/dashboard');
  await page.locator('nav button[aria-haspopup]').last().click();
  await page.getByRole('menuitemradio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  // Dashboard thumbnails are paper too.
  const thumb = page.locator('.resume-paper').first();
  await expect(thumb).toBeVisible();
  expect(await thumb.evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)');

  await page.goto(`/resume/${resumeId}/edit`);
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByTestId('resume-page').first()).toBeVisible();
  expect(await paper(page)).toEqual(WHITE_PAPER);
  // The chrome around the paper did change.
  expect(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(0, 0, 0)');

  await page.reload();
  await expect(page.getByTestId('resume-page').first()).toBeVisible();
  expect(await paper(page)).toEqual(WHITE_PAPER);
});
