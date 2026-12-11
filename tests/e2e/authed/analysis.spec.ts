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
    // Old (v1) reports still open: the salary snapshot (official data) shows; career guidance says how to get it.
    await expect(page.getByTestId('salary-snapshot')).toBeVisible();
    await expect(page.getByRole('link', { name: /Open Editor/ })).toHaveCount(0); // upload report without a resume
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
  await page.getByTestId('analysis-file-input').setInputFiles('tests/fixtures/import/resume-en.pdf');
  await page.getByTestId('upload-start').click();
  await expect(page.getByTestId('upload-done')).toBeVisible({ timeout: 90_000 });
  // The page selects the new library item and puts its id in the address.
  await page.waitForURL(/[?&]resume=[0-9a-f-]{36}/);
  const createdId = new URL(page.url()).searchParams.get('resume');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Analyze resume' }).click();
  const outcome = await Promise.race([
    page.waitForURL(/\/analysis\/[0-9a-f-]{36}$/, { timeout: 200_000 }).then(() => 'report' as const),
    // Only the app's own alerts (inside <main>): Next.js's route announcer is a role="alert" outside it
    // that reads out the page title after a navigation.
    page.locator('main').getByRole('alert').filter({ hasText: /\S/ }).waitFor({ timeout: 200_000 }).then(() => 'error' as const),
  ]);
  if (outcome === 'error') throw new Error(`Analysis failed: ${await page.locator('main').getByRole('alert').filter({ hasText: /\S/ }).innerText()}`);
  // v1.4.1 sections from the second (writing) call and the career level.
  await expect(page.getByTestId('summary-assessment')).toBeVisible();
  await expect(page.getByTestId('experience-assessment')).toBeVisible();
  await expect(page.getByTestId('skills-assessment')).toBeVisible();
  await expect(page.getByTestId('analysis-overall').or(page.getByRole('heading', { level: 1 }))).toBeVisible();
  const id = page.url().split('/').pop()!;
  await expect(page.getByRole('link', { name: /Open Editor/ })).toHaveAttribute('href', `/resume/${createdId}/edit?panel=analysis`);
  // Use case B to the end: the uploaded resume opens in the builder with this report beside it.
  await page.getByRole('link', { name: /Open Editor/ }).click();
  await expect(page).toHaveURL(new RegExp(`/resume/${createdId}/edit`));
  const panel = page.getByTestId('analysis-panel');
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('link', { name: /Open full report/ })).toHaveAttribute('href', `/analysis/${id}`);
  await session.supabase.from('resume_analyses').delete().eq('id', id);
  if (createdId) await session.supabase.from('resumes').delete().eq('id', createdId);
});

/* ---------------- v1.4.1 ---------------- */

function v4Report() {
  return {
    ...syntheticReport(),
    schemaVersion: 4,
    summary: {
      found: true, text: 'Product designer with five years in B2B software.',
      criteria: ['identity', 'scope', 'expertise', 'impact', 'leadership'].map(key => ({
        key, status: key === 'leadership' ? 'missing' : 'present', evidence: key === 'leadership' ? [] : ['Product designer'], explanation: `About ${key}.`, recommendation: '',
      })),
      overall: 'Good start.', recommendations: [], suggestion: 'Product designer with five years in B2B software, focused on research.',
      current: { characters: 50, words: 8, sentences: 1, status: 'outside' }, suggested: { characters: 70, words: 12, sentences: 1, status: 'outside', firstPerson: false },
      limits: { minWords: 40, maxWords: 90, minSentences: 2, maxSentences: 4, maxCharacters: null },
    },
    experience: {
      direction: 'Product design', documentType: 'standard', totalMonths: 69, bulletLimit: 200, reductionIdeas: [], plan: [],
      entries: [{ title: 'Product Designer', organization: 'Acme', type: 'core', relevance: 'high', action: 'keep', reason: 'Current role.', repetitive: false, hasImpact: false,
        start: '2021-03', end: 'present', months: 69, bulletCount: 1, longBullets: 0,
        bullets: [{ original: 'Ran weekly tests.', parts: { P: 'missing', R: 'present', A: 'present', Q: 'missing' }, issue: 'No result.', suggestion: 'Ran weekly usability tests, so [result].', improvement: 'Adds a result.', characters: 17, tooLong: false }] }],
    },
    length: { pageCount: 2, pageSource: 'builder_preview', status: 'recommended', documentType: 'standard' },
    careerLevel: { level: 'mid', confidence: 'medium', reasoning: 'Owns projects end to end.', evidence: ['Ran weekly tests.'], limitations: [], nextLevel: 'senior', gaps: ['Lead a team'], totalMonths: 69 },
    careerPositioning: { currentScope: 'Product designer.', evidence: ['Ran weekly tests.'], nextRoles: [], missingContext: [], jobFamily: 'ui_ux_designer' },
    marketPositioning: [],
  };
}

test('v1.4.1: a report shows the summary formula, length, experience, career level and the salary snapshot, with one Open Editor that opens the report panel', async ({ page }) => {
  test.skip(!tableReady, 'Needs the v1.3.4 migration (resume_analyses) on staging.');
  // A synthetic resume of the test user, and a v4 report linked to it.
  const { data: resumeId, error: createError } = await session.supabase.rpc('create_resume_with_sections', {
    p_title: 'E2E v1.4.1 CV',
    p_sections: [
      { section_type: 'personal_info', title: 'Personal Information', position: 0, is_visible: true, entries: [{ full_name: 'Alex Sample', professional_title: 'Product Designer', email: 'alex@example.test', phone: '', city: '', country: '', linkedin_url: '', portfolio_url: '', github_url: '', other_links: [] }] },
      { section_type: 'experience', title: 'Work Experience', position: 1, is_visible: true, entries: [{ job_title: 'Product Designer', company: 'Acme', employment_type: '', location: '', start_month: 'March', start_year: '2021', end_month: '', end_year: '', is_current: true, bullets: ['Ran weekly tests.'] }] },
    ],
  });
  if (createError) throw createError;
  const { data, error } = await session.supabase.from('resume_analyses').insert({
    request_id: crypto.randomUUID(), resume_id: resumeId, source_type: 'resume', source_label: 'E2E v1.4.1 CV', language: 'en',
    rubric_version: 'rubric-v1-2026-12', prompt_version: 'analysis-v4-2026-12-10', model: 'e2e-synthetic',
    overall_score: 70, coverage: 90, category_scores: [], report: v4Report(),
  }).select('id').single();
  if (error) throw error;
  try {
    await page.goto(`/analysis/${data.id}`);
    const summary = page.getByTestId('summary-assessment');
    await expect(summary.getByText('Professional Identity')).toBeVisible();
    await expect(summary.getByTestId('criterion-leadership')).toHaveText('Missing');
    await expect(page.getByTestId('length-assessment')).toContainText('2 pages');
    await expect(page.getByTestId('experience-assessment')).toContainText('Product Designer · Acme');
    await expect(page.getByTestId('career-level-value')).toHaveText('Mid level');
    await expect(page.getByRole('heading', { name: 'Career Level & Salary Snapshot' })).toBeVisible();
    await expect(page.getByTestId('snapshot-level')).toHaveText('Mid level');
    await expect(page.getByTestId('snapshot-estimate')).toBeVisible();
    await expect(page.getByTestId('analyze-again')).toHaveAttribute('href', `/analysis?resume=${resumeId}`);
    // Exactly one editor link on the report.
    await expect(page.getByRole('link', { name: /Open Editor/ })).toHaveCount(1);
    await expect(page.locator('a[href^="/resume/"]')).toHaveCount(1);

    // Open Editor: the report panel opens beside the editor and closes without leaving it.
    await page.getByRole('link', { name: /Open Editor/ }).click();
    await expect(page).toHaveURL(new RegExp(`/resume/${resumeId}/edit`));
    const panel = page.getByTestId('analysis-panel');
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('link', { name: /Open full report/ })).toHaveAttribute('href', `/analysis/${data.id}`);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`/resume/${resumeId}/edit`));
    await page.getByTestId('analysis-panel-toggle').click();
    await expect(page.getByTestId('analysis-panel')).toBeVisible();
    await page.getByTestId('panel-tab-salary').click();
    await expect(page.getByTestId('analysis-panel').getByTestId('salary-snapshot')).toBeVisible();
  } finally {
    await session.supabase.from('resume_analyses').delete().eq('id', data.id);
    await session.supabase.from('resumes').delete().eq('id', resumeId);
  }
});

test('v1.4.1: an upload on the Analysis page becomes one new Resume Library item, selected for analysis', async ({ page }) => {
  await page.goto('/analysis');
  const uploadCard = page.getByTestId('upload-to-library');
  await expect(uploadCard.or(page.getByTestId('analysis-unavailable'))).toBeVisible();
  test.skip(!(await uploadCard.isVisible()), 'AI analysis is not available on this server.');
  // Other tests create resumes in parallel, so compare ids, not totals.
  const ids = async () => new Set(((await session.supabase.from('resumes').select('id')).data ?? []).map(r => r.id as string));
  const before = await ids();
  await page.getByTestId('analysis-file-input').setInputFiles('tests/fixtures/import/resume-id.docx');
  await page.getByTestId('upload-start').click();
  await expect(page.getByTestId('upload-done')).toBeVisible({ timeout: 90_000 });
  await expect(page).toHaveURL(/\/analysis\?resume=[0-9a-f-]{36}$/);
  const createdId = new URL(page.url()).searchParams.get('resume')!;
  try {
    expect(before.has(createdId)).toBe(false);
    expect((await ids()).has(createdId)).toBe(true);
    // Exactly one resume came from this upload: its import job points to it.
    const { data: jobs } = await session.supabase.from('import_jobs').select('id').eq('resume_id', createdId);
    expect(jobs).toHaveLength(1);
    // The new resume is listed and selected; analysis needs consent.
    await expect(page.getByTestId('library-list').locator(`input[value="${createdId}"]`)).toBeChecked();
    await expect(page.getByTestId('analysis-start')).toBeDisabled();
    // It is a normal resume: it opens in the editor.
    await page.goto(`/resume/${createdId}/edit`);
    await expect(page.getByTestId('analysis-panel-toggle')).toBeVisible();
  } finally {
    await session.supabase.from('resumes').delete().eq('id', createdId);
  }
});
