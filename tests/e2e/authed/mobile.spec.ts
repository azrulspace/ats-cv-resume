// Signed-in builder on a PHONE (Pixel 7) against STAGING: the layout fits the screen, sections are
// switched from a sheet, typing and touch reordering are saved, the preview shows pages.
// Creates its own resume and deletes it afterwards.
import { test, expect, type Locator, type Page } from '@playwright/test';
import { hasTestUser, signInTestUser } from './session';

test.skip(!hasTestUser(), 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD (staging test user) to run signed-in tests.');

let session: Awaited<ReturnType<typeof signInTestUser>>;
let resumeId = '';

const empty = (type: string, title: string, position: number, entries: unknown[] = []) =>
  ({ section_type: type, title, position, is_visible: true, entries });

test.beforeAll(async () => {
  session = await signInTestUser();
  const { data, error } = await session.supabase.rpc('create_resume_with_sections', {
    p_title: 'Mobile E2E - Temporary',
    p_sections: [
      empty('personal_info', 'Personal Information', 0, [{ full_name: 'Mobile Test', professional_title: '', email: 'mobile@example.com', phone: '', city: '', country: '', linkedin_url: '', portfolio_url: '', github_url: '', other_links: [] }]),
      empty('summary', 'Professional Summary', 1),
      empty('experience', 'Work Experience', 2, [{ job_title: 'Designer', company: 'Example', employment_type: '', location: '', start_month: '', start_year: '', end_month: '', end_year: '', is_current: false, bullets: ['first', 'second'] }]),
      empty('skills', 'Skills', 3),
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

/** Elements wider than the screen (sideways scrolling). */
const overflowing = (page: Page) => page.evaluate(() => {
  const width = document.documentElement.clientWidth;
  return [...document.querySelectorAll('body *')]
    .filter(el => el.getBoundingClientRect().right > width + 1 && getComputedStyle(el).position !== 'fixed')
    .map(el => el.tagName).slice(0, 5);
});

/** Hold-and-drag with real touch events (the touch sensor waits 200 ms). */
async function touchDrag(page: Page, from: Locator, to: Locator) {
  // Touch events land where the finger is, so both handles must be on screen first.
  await to.scrollIntoViewIfNeeded();
  await from.scrollIntoViewIfNeeded();
  const cdp = await page.context().newCDPSession(page);
  const send = (type: string, x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  const x = a.x + a.width / 2, y0 = a.y + a.height / 2, y1 = b.y + b.height / 2;
  await send('touchStart', x, y0);
  await page.waitForTimeout(350);
  for (let i = 1; i <= 12; i++) {
    await send('touchMove', x, y0 + ((y1 - y0) * i) / 12);
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(150);
  await send('touchEnd');
  await page.waitForTimeout(800);
}

async function stored() {
  const { data, error } = await session.supabase.from('resume_sections')
    .select('section_type, resume_entries(content)').eq('resume_id', resumeId).order('position');
  if (error) throw error;
  const exp = data.find(s => s.section_type === 'experience')!.resume_entries[0].content as { job_title: string; bullets: string[] };
  return { order: data.map(s => s.section_type), jobTitle: exp.job_title, bullets: exp.bullets };
}

test('phone builder: fits the screen, switches sections, saves typing and touch reordering, previews pages', async ({ page }) => {
  await page.goto(`/resume/${resumeId}/edit`);
  const editor = page.getByTestId('mobile-editor');
  await expect(editor).toBeVisible({ timeout: 30_000 });
  const views = page.getByRole('navigation', { name: 'Builder views' });
  expect(await overflowing(page)).toEqual([]);

  // Sections sheet: choose Work Experience; the sheet closes and the editor shows it.
  await page.getByRole('button', { name: /Change section/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Sections' });
  await sheet.getByRole('button', { name: 'Work Experience', exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect(editor.getByRole('heading', { name: 'Work Experience' })).toBeVisible();
  expect(await overflowing(page)).toEqual([]);

  // Typing: the bottom bar steps aside for the keyboard, and the change is saved.
  const jobTitle = page.getByPlaceholder('Software Engineer');
  await jobTitle.fill('Senior Designer');
  await expect(views).toBeHidden();
  await jobTitle.blur();
  await expect(views).toBeVisible();
  await expect(page.getByTestId('save-status')).toContainText('Saved', { timeout: 10_000 });

  // Touch reordering of bullets.
  await touchDrag(page, page.getByRole('button', { name: 'Reorder bullet 2' }), page.getByRole('button', { name: 'Reorder bullet 1' }));
  await expect(page.getByRole('textbox', { name: 'Bullet 1' })).toHaveValue('second');

  // Next section button.
  await page.getByRole('button', { name: 'Next section' }).click();
  await expect(editor.getByRole('heading', { name: 'Skills' })).toBeVisible();

  // Touch reordering of sections in the sheet (Personal Information stays first).
  await views.getByRole('button', { name: 'Sections' }).click();
  await touchDrag(page, sheet.getByRole('button', { name: 'Reorder section Skills' }), sheet.getByRole('button', { name: 'Reorder section Professional Summary' }));
  await expect(sheet.getByTestId('section-item')).toHaveText([/Personal Information$/, /Skills$/, /Professional Summary$/, /Work Experience\d*$/]);
  await page.keyboard.press('Escape');

  // Preview: full-width pages with a page count, and it shows the edit.
  await views.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByTestId('page-count')).toHaveText(/1 page · A4/);
  await expect(page.getByTestId('resume-page').first()).toContainText('Senior Designer');
  expect(await overflowing(page)).toEqual([]);

  await expect.poll(stored, { timeout: 10_000 }).toEqual({
    order: ['personal_info', 'skills', 'summary', 'experience'],
    jobTitle: 'Senior Designer',
    bullets: ['second', 'first'],
  });
});
