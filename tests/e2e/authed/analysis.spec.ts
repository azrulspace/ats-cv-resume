// AI resume analysis on STAGING (v1.3.4). No Gemini call: the report test saves a synthetic report
// directly as the test user (RLS allows a user to insert their own), then opens, downloads and deletes it.
import { test, expect } from '@playwright/test';
import { hasTestUser, signInTestUser } from './session';

test.skip(!hasTestUser(), 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD (staging test user) to run signed-in tests.');

let session: Awaited<ReturnType<typeof signInTestUser>>;
let tableReady = false;

test.beforeAll(async () => {
  session = await signInTestUser();
  // A plain select (not head: a HEAD request on a missing table returns no error body).
  const { error } = await session.supabase.from('resume_analyses').select('id').limit(1);
  tableReady = !error;
});
test.beforeEach(async ({ context }) => {
  await context.addCookies(session.cookies);
});

const CATEGORIES = ['ats', 'summary', 'experience', 'skills', 'education', 'grammar', 'visual', 'positioning'];

function syntheticReport() {
  return {
    schemaVersion: 1,
    overview: 'Synthetic report for the browser test.',
    categories: CATEGORIES.map(id => ({
      id, assessable: id !== 'visual', score: id === 'visual' ? null : 70, confidence: 'medium',
      rationale: `Rationale for ${id}.`, evidence: ['Sample evidence'], strengths: ['Sample strength'], issues: ['Sample issue'],
      recommendations: ['Sample recommendation'], limitations: id === 'visual' ? 'Layout not visible.' : '',
    })),
    strengths: ['Clear titles'], weaknesses: ['Few results'],
    rewrites: [{ section: 'experience', original: 'Ran weekly tests.', suggestion: 'Led weekly usability tests, improving [metric].', note: '' }],
    actionPlan: [{ priority: 'high', category: 'experience', action: 'Add results to bullets.', section: 'experience' }],
    limitations: [], checks: [],
  };
}

test('the analysis page shows the form state and history, linked from the nav', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Analysis', exact: true }).click();
  await expect(page).toHaveURL(/\/analysis$/);
  await expect(page.getByRole('heading', { name: 'Resume analysis', level: 1 })).toBeVisible();
  // Either the form (AI ready) or a plain notice (no key, free tier in production, or no migration yet).
  const unavailable = page.getByTestId('analysis-unavailable');
  const start = page.getByRole('button', { name: 'Analyze resume' });
  await expect(unavailable.or(start)).toBeVisible();
  if (await start.isVisible()) {
    // Consent is required before anything is sent.
    await expect(start).toBeDisabled();
  }
});

test('a saved report opens without AI, shows every category, downloads as PDF and can be deleted', async ({ page }) => {
  test.skip(!tableReady, 'Needs the v1.3.4 migration (resume_analyses) on staging.');
  const { data, error } = await session.supabase.from('resume_analyses').insert({
    request_id: crypto.randomUUID(), source_type: 'upload', source_label: 'E2E synthetic CV', language: 'en',
    rubric_version: 'rubric-v1-2026-12', prompt_version: 'analysis-v1-2026-12-10', model: 'e2e-synthetic',
    overall_score: 70, coverage: 90, category_scores: [], report: syntheticReport(),
  }).select('id').single();
  if (error) throw error;
  const id = data.id as string;
  try {
    await page.goto('/analysis');
    await page.getByRole('link', { name: /E2E synthetic CV/ }).click();
    await expect(page).toHaveURL(new RegExp(`/analysis/${id}$`));
    const report = page.getByTestId('analysis-report');
    await expect(report.getByText('Overall score')).toBeVisible();
    await expect(page.getByTestId('category-scores').getByRole('listitem')).toHaveCount(8);
    await expect(page.getByTestId('category-scores').getByText('Not assessable')).toHaveCount(1);
    await expect(report.getByText('Led weekly usability tests, improving [metric].')).toBeVisible();
    // v1.3.5: salary cards from official data; a v1 report (no career fields) says how to get guidance.
    await expect(page.getByTestId('salary-local')).toBeVisible();
    await expect(page.getByTestId('salary-international')).toBeVisible();
    await expect(page.getByTestId('career-positioning')).toContainText('Run a new analysis to see it');

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download PDF' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/analysis\.pdf$/);

    await page.getByRole('button', { name: 'Delete report' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page).toHaveURL(/\/analysis$/);
    await expect(page.getByRole('link', { name: /E2E synthetic CV/ })).toHaveCount(0);
  } finally {
    await session.supabase.from('resume_analyses').delete().eq('id', id);
  }
});

// Live: the full path (quota reservation → Gemini → validation → save → quota commit) with a fictional CV.
// Runs only with E2E_AI=1 and GEMINI_API_KEY on the server; uses 1 of the test user's monthly analyses.
test('live: an uploaded fictional CV is analyzed end to end and the report opens', async ({ page }) => {
  test.skip(process.env.E2E_AI !== '1', 'Set E2E_AI=1 (server needs GEMINI_API_KEY) to run the live analysis.');
  test.setTimeout(240_000);
  await page.goto('/analysis');
  await page.getByText('Upload a file', { exact: true }).click();
  await page.getByTestId('analysis-file-input').setInputFiles('tests/fixtures/import/resume-en.pdf');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Analyze resume' }).click();
  const outcome = await Promise.race([
    page.waitForURL(/\/analysis\/[0-9a-f-]{36}$/, { timeout: 200_000 }).then(() => 'report' as const),
    page.locator('p[role="alert"]').waitFor({ timeout: 200_000 }).then(() => 'error' as const),
  ]);
  if (outcome === 'error') throw new Error(`Analysis failed: ${await page.locator('p[role="alert"]').innerText()}`);
  await expect(page.getByTestId('analysis-overall').or(page.getByRole('heading', { level: 1 }))).toBeVisible();
  const id = page.url().split('/').pop()!;
  await session.supabase.from('resume_analyses').delete().eq('id', id);
});
