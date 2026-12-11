// Import Existing Resume on STAGING: real upload to private storage, server pipeline,
// editor review, original file deleted. Also writing tips. Uses fictional sample files
// (tests/fixtures/import) and deletes the resumes it creates.
// AI reading is tested only when the server has GEMINI_API_KEY (E2E_AI=1); without it
// the rule-based reader is used and scanned PDFs are refused with a clear message.
import { test, expect, type Page } from '@playwright/test';
import { hasTestUser, signInTestUser } from './session';

test.skip(!hasTestUser(), 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD (staging test user) to run signed-in tests.');
test.describe.configure({ mode: 'serial' });

let session: Awaited<ReturnType<typeof signInTestUser>>;
const created: string[] = [];

test.beforeAll(async () => {
  session = await signInTestUser();
});
test.afterAll(async () => {
  for (const id of created) await session.supabase.from('resumes').delete().eq('id', id);
});
test.beforeEach(async ({ context }) => {
  await context.addCookies(session.cookies);
});

async function openImport(page: Page) {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'New resume', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Import existing resume/ }).click();
  await expect(page.getByRole('dialog', { name: 'Import existing resume' })).toBeVisible();
}

async function importFile(page: Page, file: string, { ai = false } = {}) {
  await openImport(page);
  await page.getByTestId('import-file-input').setInputFiles(`tests/fixtures/import/${file}`);
  await expect(page.getByRole('dialog').getByText(file)).toBeVisible();
  if (ai) await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Import resume' }).click();
  // Since v1.3.2 the user reviews the result before the resume is created (when the
  // database has the v1.3.2 migration; older databases go straight to the editor).
  const review = page.getByTestId('import-review-step');
  const outcome = await Promise.race([
    review.waitFor({ timeout: 60_000 }).then(() => 'review' as const),
    page.waitForURL(/\/resume\/.+\/edit/, { timeout: 60_000 }).then(() => 'editor' as const),
    page.getByRole('alert').waitFor({ timeout: 60_000 }).then(() => 'error' as const),
  ]).catch(() => 'timeout' as const);
  if (outcome === 'review') await review.getByRole('button', { name: 'Create resume' }).click();
}

/** The import job as the database sees it (RLS: the test user's own job). */
async function job(jobId: string) {
  const { data, error } = await session.supabase.from('import_jobs').select('*').eq('id', jobId).single();
  if (error) throw error;
  return data;
}
async function fileExists(path: string) {
  const folder = path.slice(0, path.lastIndexOf('/'));
  const name = path.slice(path.lastIndexOf('/') + 1);
  const { data } = await session.supabase.storage.from('resume-imports').list(folder, { search: name });
  return (data ?? []).some(o => o.name === name);
}

test('import a Word (.docx) resume: editor is filled, review shown, original deleted', async ({ page }) => {
  await importFile(page, 'resume-id.docx');
  await expect(page).toHaveURL(/\/resume\/[0-9a-f-]{36}\/edit\?import=[0-9a-f-]{36}$/, { timeout: 60_000 });
  const url = new URL(page.url());
  const resumeId = url.pathname.split('/').at(-2)!;
  const jobId = url.searchParams.get('import')!;
  created.push(resumeId);

  const review = page.getByTestId('import-review');
  await expect(review).toContainText('Your resume was imported');
  await expect(review).toContainText('Your original file has been deleted');

  // Data reached the editor and the live preview.
  await expect(page.locator('body')).toContainText('Rizky Hidayat');
  await page.getByRole('navigation', { name: 'Resume sections' }).getByRole('button', { name: 'Work Experience', exact: true }).click();
  await expect(page.getByPlaceholder('Software Engineer')).toHaveValue('Magang Administrasi');

  // Backend: completed, temporary data cleared, file deleted (and really gone from storage).
  const row = await job(jobId);
  expect(row.status).toBe('completed');
  expect(row.resume_id).toBe(resumeId);
  expect(row.extracted_text).toBeNull();
  expect(row.result).toBeNull();
  expect(row.file_deleted_at).not.toBeNull();
  expect(row.file_path).toBeNull();
  expect(await fileExists(`${session.userId}/${jobId}.docx`)).toBe(false);

  // Stored sections: Personal Information first, entries saved in order.
  const { data: sections } = await session.supabase.from('resume_sections')
    .select('section_type, position').eq('resume_id', resumeId).order('position');
  expect(sections![0].section_type).toBe('personal_info');

  // Dismissing the review removes it.
  await review.getByRole('button', { name: 'Dismiss import review' }).click();
  await expect(page.getByTestId('import-review')).toHaveCount(0);
});

test('import a text PDF resume', async ({ page }) => {
  await importFile(page, 'resume-en.pdf');
  await expect(page).toHaveURL(/\/edit\?import=/, { timeout: 60_000 });
  created.push(new URL(page.url()).pathname.split('/').at(-2)!);
  await expect(page.locator('body')).toContainText('Nadia Pratama');
  await expect(page.locator('body')).toContainText('PT Contoh Digital');
});

/** Uploads a file and waits for the review step; skips if the database predates v1.3.2. */
async function reachReview(page: Page, file: string) {
  await openImport(page);
  await page.getByTestId('import-file-input').setInputFiles(`tests/fixtures/import/${file}`);
  await page.getByRole('button', { name: 'Import resume' }).click();
  const review = page.getByTestId('import-review-step');
  const outcome = await Promise.race([
    review.waitFor({ timeout: 60_000 }).then(() => 'review' as const),
    page.waitForURL(/\/resume\/.+\/edit/, { timeout: 60_000 }).then(() => 'editor' as const),
  ]);
  if (outcome === 'editor') created.push(new URL(page.url()).pathname.split('/').at(-2)!);
  test.skip(outcome !== 'review', 'Staging database has no v1.3.2 migration (review step); apply it to test this.');
  return review;
}

test('review step: corrections and left-out entries are applied, nothing saved before confirming', async ({ page }) => {
  const review = await reachReview(page, 'resume-en.pdf');
  const { data: pending } = await session.supabase.from('import_jobs').select('*')
    .eq('file_name', 'resume-en.pdf').order('created_at', { ascending: false }).limit(1).single();
  expect(pending!.status).toBe('review');
  expect(pending!.resume_id).toBeNull();
  // The original file is already deleted while the user reviews.
  expect(pending!.file_deleted_at).not.toBeNull();
  expect(pending!.extracted_text).toBeNull();

  await review.getByLabel('Professional title').fill('Senior QA Analyst (edited)');
  const experience = review.locator('fieldset', { hasText: 'Work experience' });
  const entries = experience.getByRole('checkbox');
  const count = await entries.count();
  if (count > 1) await entries.nth(count - 1).uncheck();
  await review.getByRole('button', { name: 'Create resume' }).click();
  await expect(page).toHaveURL(/\/edit\?import=/, { timeout: 60_000 });
  const resumeId = new URL(page.url()).pathname.split('/').at(-2)!;
  created.push(resumeId);

  const { data: sections } = await session.supabase.from('resume_sections')
    .select('section_type, resume_entries(content)').eq('resume_id', resumeId);
  const personal = sections!.find(s => s.section_type === 'personal_info')!;
  expect(JSON.stringify(personal.resume_entries)).toContain('Senior QA Analyst (edited)');
  if (count > 1) {
    const exp = sections!.find(s => s.section_type === 'experience');
    expect(exp?.resume_entries.length ?? 0).toBe(count - 1);
  }
  expect((await job(pending!.id)).status).toBe('completed');
});

test('review step: cancelling creates no resume and closes the job', async ({ page }) => {
  const review = await reachReview(page, 'resume-id.docx');
  const { data: pending } = await session.supabase.from('import_jobs').select('id')
    .eq('file_name', 'resume-id.docx').order('created_at', { ascending: false }).limit(1).single();
  await review.getByRole('button', { name: 'Cancel import' }).click();
  await expect(page.getByTestId('import-review-step')).toHaveCount(0);
  const row = await job(pending!.id);
  expect(row.status).toBe('failed');
  expect(row.error_code).toBe('cancelled');
  expect(row.resume_id).toBeNull();
  expect(row.result).toBeNull();
});

test('a scanned PDF without AI reading is refused clearly and its file deleted', async ({ page }) => {
  test.skip(process.env.E2E_AI === '1', 'With AI configured the scanned file is read instead (next test).');
  await importFile(page, 'resume-scanned.pdf');
  await expect(page.getByRole('alert')).toContainText(/scanned image|isn’t available/, { timeout: 60_000 });
  await expect(page.getByTestId('import-step-extracting')).toHaveAttribute('data-state', 'failed');
  // Recovery: retry the same file or choose another.
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Choose another file' })).toBeVisible();
  const { data } = await session.supabase.from('import_jobs').select('*')
    .eq('file_name', 'resume-scanned.pdf').order('created_at', { ascending: false }).limit(1).single();
  expect(data!.status).toBe('failed');
  expect(data!.file_deleted_at).not.toBeNull();
  expect(await fileExists(`${session.userId}/${data!.id}.pdf`)).toBe(false);
});

test('a scanned PDF is read with OCR when AI reading is allowed', async ({ page }) => {
  test.skip(process.env.E2E_AI !== '1', 'Needs GEMINI_API_KEY on the server (E2E_AI=1).');
  test.setTimeout(240_000);
  await importFile(page, 'resume-scanned.pdf', { ai: true });
  await expect(page.getByTestId('import-step-ocr')).toBeVisible({ timeout: 60_000 });
  await expect(page).toHaveURL(/\/edit\?import=/, { timeout: 200_000 });
  created.push(new URL(page.url()).pathname.split('/').at(-2)!);
  await expect(page.getByTestId('import-review')).toContainText('OCR');
  await expect(page.locator('body')).toContainText('Nadia Pratama');
});

test('unsupported files are rejected before upload', async ({ page }) => {
  await openImport(page);
  await page.getByTestId('import-file-input').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByRole('alert')).toContainText('Upload a PDF or Word (.docx) file');
  await expect(page.getByRole('button', { name: 'Import resume' })).toBeDisabled();
});

test('a chosen file can be removed before importing', async ({ page }) => {
  await openImport(page);
  await page.getByTestId('import-file-input').setInputFiles('tests/fixtures/import/resume-en.pdf');
  await page.getByRole('button', { name: 'Remove resume-en.pdf' }).click();
  await expect(page.getByText('Drop your resume here')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import resume' })).toBeDisabled();
});

test('writing tips open in a side sheet beside Summary and Work Experience and never change the resume', async ({ page }) => {
  const resumeId = created[0];
  await page.goto(`/resume/${resumeId}/edit`);
  const nav = page.getByRole('navigation', { name: 'Resume sections' });

  await nav.getByRole('button', { name: 'Professional Summary', exact: true }).click();
  const summary = page.getByRole('textbox', { name: 'Professional Summary' });
  const before = await summary.inputValue();
  await page.getByTestId('writing-guide-summary').click();
  const dialog = page.getByRole('dialog', { name: 'Writing a strong summary' });
  await expect(dialog).toContainText('Professional Identity');
  await expect(dialog).toContainText('Business / User Impact');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('writing-guide-summary')).toBeFocused();
  await expect(summary).toHaveValue(before);

  await nav.getByRole('button', { name: 'Work Experience', exact: true }).click();
  await page.getByTestId('writing-guide-experience').click();
  await expect(page.getByRole('dialog', { name: 'Writing strong experience bullets' })).toContainText('Q – Quantitative / Qualitative Result');
});
