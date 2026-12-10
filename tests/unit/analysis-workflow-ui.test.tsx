// @vitest-environment jsdom
// v1.4.1 workflow UI: real progress, the Resume Library and upload choices on the Analysis page,
// and the report panel in the Resume Builder (outdated detection, confirmed apply with Undo).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { render } from './i18n-test-utils';
import AnalysisProgress from '@/components/analysis/AnalysisProgress';
import AnalysisHome, { type LibraryResume } from '@/components/analysis/AnalysisHome';
import AnalysisPanel, { type BuilderAnalysis } from '@/components/resume/builder/AnalysisPanel';
import { useResumeStore } from '@/lib/store/resumeStore';
import { contentHash, resumeToText } from '@/lib/analysis/resumeText';
import { normalizeAnalysis } from '@/lib/analysis/schema';
import { CATEGORY_IDS, computeScores } from '@/lib/analysis/rubric';
import type { AnalysisRecord } from '@/lib/analysis/service';
import type { Resume } from '@/types/resume';

const router = { push: vi.fn(), refresh: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
afterEach(cleanup);

const BULLET = 'Ran weekly usability tests with the support team for 12 merchants.';
const SUGGESTION = 'Ran weekly usability tests with the support team for 12 merchants, so [result].';

function resume(): Resume {
  return {
    id: 'r1', user_id: 'u1', title: 'My CV', page_size: 'A4', font: 'helvetica', language: 'en', created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
    sections: [
      { id: 's-pi', resume_id: 'r1', section_type: 'personal_info', title: 'Personal Information', position: 0, is_visible: true, created_at: '', updated_at: '', entries: [{ id: 'e-pi', section_id: 's-pi', entry_type: 'personal_info', position: 0, created_at: '', updated_at: '', content: { full_name: 'Alex Sample', email: 'alex@example.test' } }] },
      { id: 's-exp', resume_id: 'r1', section_type: 'experience', title: 'Work Experience', position: 1, is_visible: true, created_at: '', updated_at: '', entries: [{ id: 'e-exp', section_id: 's-exp', entry_type: 'experience', position: 0, created_at: '', updated_at: '', content: { job_title: 'Product Designer', company: 'Acme', employment_type: '', location: '', start_month: '', start_year: '2021', end_month: '', end_year: '', is_current: true, bullets: [BULLET] } }] },
    ],
  } as unknown as Resume;
}

async function record(r: Resume): Promise<AnalysisRecord> {
  const { report } = normalizeAnalysis({
    overview: 'Overview.', categories: CATEGORY_IDS.map(id => ({ id, assessable: true, score: 80, confidence: 'high' as const, rationale: 'Why.', evidence: ['E'], strengths: [], issues: [], recommendations: [], limitations: '' })),
    strengths: [], weaknesses: ['Few results'], rewrites: [], actionPlan: [{ priority: 'high', category: 'experience', action: 'Add results.', section: 'experience' }], limitations: [],
    careerPositioning: null, marketPositioning: [],
  }, BULLET);
  report.experience = {
    direction: 'Design', documentType: 'standard', totalMonths: 60, bulletLimit: 200, reductionIdeas: [], plan: [],
    entries: [{ title: 'Product Designer', organization: 'Acme', type: 'core', relevance: 'high', action: 'keep', reason: '', repetitive: false, hasImpact: false, start: '2021-01', end: 'present', months: 60, bulletCount: 1, longBullets: 0,
      bullets: [{ original: BULLET, parts: { P: 'missing', R: 'present', A: 'present', Q: 'missing' }, issue: 'No result.', suggestion: SUGGESTION, improvement: 'Adds a result.', characters: BULLET.length, tooLong: false }] }],
  };
  report.summary = null;
  const s = computeScores(Object.fromEntries(CATEGORY_IDS.map(id => [id, 80])));
  return {
    id: 'a1', createdAt: '2026-12-02T00:00:00Z', sourceType: 'resume', sourceLabel: 'My CV', resumeId: 'r1', language: 'en', overallScore: s.overall, coverage: s.coverage,
    rubricVersion: 'rubric-v1-2026-12', promptVersion: 'analysis-v4', model: 'gemini-test', report,
    contentHash: await contentHash(resumeToText(r.sections, 'en')), resumeUpdatedAt: r.updated_at,
  };
}

describe('analysis progress', () => {
  it('shows real steps: done only when finished, the percentage from finished steps, and announces changes', () => {
    render(<AnalysisProgress failed={false} include={['validating', 'extracting', 'writing', 'scoring']} stages={{ validating: 'done', extracting: 'done', writing: 'active', scoring: 'active' }} />);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('50');
    expect(screen.getByTestId('stage-validating').dataset.state).toBe('done');
    expect(screen.getByTestId('stage-writing').dataset.state).toBe('active');
    expect(screen.queryByTestId('stage-library')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Professional Summary and Work Experience…');
  });
});

describe('report panel in the Resume Builder', () => {
  beforeEach(() => { useResumeStore.setState({ resume: resume(), previewPages: 2 }); });

  const analysis = async (over: Partial<BuilderAnalysis> = {}): Promise<BuilderAnalysis> => ({
    latest: await record(resume()), history: [], ai: { available: true, remaining: 2 }, openOnLoad: true, ...over,
  });

  function Panel({ value }: { value: BuilderAnalysis }) {
    const r = useResumeStore(s => s.resume)!;
    return <AnalysisPanel resume={r} analysis={value} open onOpenChange={() => {}} />;
  }

  it('says the report matches the resume, then outdated after an edit', async () => {
    render(<Panel value={await analysis()} />);
    expect(await screen.findByTestId('panel-current')).toBeTruthy();
    act(() => useResumeStore.getState().updateEntry('s-exp', 'e-exp', { ...(resume().sections[1].entries[0].content as object), bullets: [BULLET, 'Added a new bullet.'] } as never));
    expect(await screen.findByTestId('panel-outdated')).toBeTruthy();
  });

  it('applies a bullet rewrite only after confirmation, and Undo restores the original', async () => {
    render(<Panel value={await analysis()} />);
    const bullets = () => (useResumeStore.getState().resume!.sections[1].entries[0].content as { bullets: string[] }).bullets;
    fireEvent.click(screen.getAllByTestId('apply-suggestion')[0]);
    expect(bullets()).toEqual([BULLET]); // nothing changed yet
    fireEvent.click(await screen.findByTestId('apply-confirm'));
    expect(bullets()).toEqual([SUGGESTION]);
    fireEvent.click(screen.getByRole('button', { name: /Undo/ }));
    expect(bullets()).toEqual([BULLET]);
  });

  it('offers to analyze from the builder (consent first) and links the full report', async () => {
    render(<Panel value={await analysis()} />);
    expect(screen.getByRole('link', { name: /Open full report/ }).getAttribute('href')).toBe('/analysis/a1');
    expect((screen.getByTestId('panel-analyze') as HTMLButtonElement).disabled).toBe(true);
  });

  it('without a report it invites the first analysis; without AI it says so', async () => {
    render(<Panel value={await analysis({ latest: null })} />);
    expect(screen.getByText('This resume hasn’t been analyzed yet.')).toBeTruthy();
    cleanup();
    render(<Panel value={await analysis({ latest: null, ai: { available: false, remaining: 0 } })} />);
    expect(screen.getByText('AI analysis isn’t available right now.')).toBeTruthy();
  });
});

describe('Analysis page: library and upload', () => {
  const library: LibraryResume[] = [
    { id: '11111111-1111-4111-8111-111111111111', title: 'Designer CV', updatedAt: '2026-12-05T00:00:00Z', language: 'en', lastReport: { id: 'a1', createdAt: '2026-12-01T00:00:00Z', score: 82, outdated: true } },
    { id: '22222222-2222-4222-8222-222222222222', title: 'Teacher CV', updatedAt: '2026-11-05T00:00:00Z', language: 'id', lastReport: null },
  ];
  const props = { userId: 'u1', resumes: library, reports: [], availability: 'ready' as const, quota: { remaining: 2, resetsAt: '2027-01-01T00:00:00Z' }, defaultLanguage: 'en' as const, preselectResumeId: null };

  it('lists library resumes with their last analysis and an outdated note, and shows the selection', () => {
    render(<AnalysisHome {...props} />);
    const list = screen.getByTestId('library-list');
    expect(within(list).getByText('Designer CV')).toBeTruthy();
    expect(within(list).getByText(/Last analysis .*: 82/)).toBeTruthy();
    expect(within(list).getByText('Edited since its last analysis')).toBeTruthy();
    expect(within(list).getByText(/Not analyzed yet/)).toBeTruthy();
    expect(screen.getByTestId('library-selected').textContent).toContain('Nothing is copied');
  });

  it('for an upload, the save-or-not choice is required before starting', () => {
    render(<AnalysisHome {...props} />);
    fireEvent.click(screen.getByLabelText(/Upload CV \/ Resume/));
    const input = screen.getByTestId('analysis-file-input') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' })] } });
    fireEvent.click(screen.getByRole('checkbox'));
    const start = screen.getByTestId('analysis-start') as HTMLButtonElement;
    expect(start.disabled).toBe(true);
    expect(screen.getByText(/The original file itself is never kept/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/No, only analyze it/));
    expect(start.disabled).toBe(false);
  });

  it('is translated to Indonesian', () => {
    render(<AnalysisHome {...props} />, { locale: 'id' });
    expect(screen.getByText('Analisis dari Pustaka Resume')).toBeTruthy();
    expect(screen.getByText('Unggah CV / Resume (PDF atau Word)')).toBeTruthy();
  });
});

