// @vitest-environment jsdom
// The saved report page (v1.3.4): every required section from the saved data, in both app languages,
// plain-text rendering of model text, honest "not assessable" and builder links only for resume sources.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';
import { render } from './i18n-test-utils';
import AnalysisReportView from '@/components/analysis/AnalysisReportView';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { normalizeAnalysis } from '@/lib/analysis/schema';
import { CATEGORY_IDS, computeScores } from '@/lib/analysis/rubric';
import type { AnalysisRecord } from '@/lib/analysis/service';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(cleanup);

const SOURCE = 'Ran weekly usability tests with the support team.';

function record(over: Partial<AnalysisRecord> = {}): AnalysisRecord {
  const { report, scores } = normalizeAnalysis({
    overview: 'Overview <img src=x onerror=alert(1)> text.',
    categories: CATEGORY_IDS.map(id => ({
      id, assessable: id !== 'visual', score: id === 'visual' ? null : 82, confidence: 'high' as const,
      rationale: `Why ${id}.`, evidence: [`Evidence ${id}`], strengths: ['S'], issues: ['I'], recommendations: ['R'], limitations: '',
    })),
    strengths: ['Strong titles'], weaknesses: ['Few numbers'],
    rewrites: [{ section: 'experience', original: SOURCE, suggestion: 'Led weekly usability tests with the support team, improving [metric].', note: '' }],
    actionPlan: [{ priority: 'high', category: 'experience', action: 'Add results.', section: 'experience', quote: 'Ran weekly usability tests', suggestion: 'Led weekly usability tests' }],
    limitations: ['Layout not visible.'],
    careerPositioning: {
      currentScope: 'Designer who runs usability research.',
      evidence: ['Ran weekly usability tests'],
      nextRoles: [{ title: 'Senior product designer', rationale: 'Runs research weekly.', gaps: ['Lead a project end to end'] }],
      missingContext: ['Team size'],
      jobFamily: 'graphic_designer',
    },
    marketPositioning: [{ action: 'Add a portfolio link.', reason: 'Design roles expect work samples.' }],
  }, SOURCE);
  return {
    id: 'a1', createdAt: '2026-12-10T08:00:00Z', sourceType: 'resume', sourceLabel: 'My CV', resumeId: 'r1', language: 'en',
    overallScore: scores.overall, coverage: scores.coverage, rubricVersion: 'rubric-v1-2026-12', promptVersion: 'analysis-v1', model: 'gemini-test',
    contentHash: null, resumeUpdatedAt: null, report, ...over,
  };
}

describe('analysis report view', () => {
  it('shows the score, coverage, eight categories, rewrites, action plan and score labels', () => {
    render(<AnalysisReportView record={record()} pdfText={getDictionary('en').analysis} />);
    expect(screen.getByText('Overall score')).toBeTruthy();
    expect(screen.getByText(/90% of the rubric/)).toBeTruthy();
    const scores = screen.getByTestId('category-scores');
    expect(within(scores).getAllByRole('listitem')).toHaveLength(8);
    expect(within(scores).getByText('Not assessable')).toBeTruthy();
    expect(screen.getByText('Suggested rewrites')).toBeTruthy();
    // The fix list says where each change goes and what to write instead.
    expect(screen.getByText('What to fix first')).toBeTruthy();
    expect(screen.getByTestId('fix-first').textContent).toContain('In Work Experience');
    expect(screen.getByTestId('fix-first').textContent).toContain('“Ran weekly usability tests”');
    expect(screen.getByTestId('fix-first').textContent).toContain('Led weekly usability tests');
    expect(screen.getByText('Score labels')).toBeTruthy();
    expect(screen.getByText(/not an official ATS score/)).toBeTruthy();
  });

  it('renders model text as plain text, never as HTML', () => {
    const { container } = render(<AnalysisReportView record={record()} pdfText={getDictionary('en').analysis} />);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(/Overview <img src=x onerror=alert\(1\)> text\./)).toBeTruthy();
  });

  it('links advice to the right builder section for a resume source', () => {
    render(<AnalysisReportView record={record()} pdfText={getDictionary('en').analysis} />);
    const links = screen.getAllByRole('link', { name: 'Open in the builder' }).map(a => a.getAttribute('href'));
    expect(links).toContain('/resume/r1/edit?section=experience');
    // v1.4.1: the primary action opens the builder with the report panel; "Analyze again" preselects this resume.
    expect(screen.getByRole('link', { name: /Open in Resume Builder/ }).getAttribute('href')).toBe('/resume/r1/edit?panel=analysis');
    expect(screen.getByTestId('analyze-again').getAttribute('href')).toBe('/analysis?resume=r1');
  });

  it('has no builder links for an uploaded file, and says when there is no overall score', () => {
    const base = record({ sourceType: 'upload', resumeId: null });
    const thin = computeScores({ ats: 70, summary: 70 });
    render(<AnalysisReportView record={{ ...base, overallScore: thin.overall, coverage: thin.coverage }} pdfText={getDictionary('en').analysis} />);
    expect(screen.queryAllByRole('link', { name: 'Open in the builder' })).toHaveLength(0);
    expect(screen.getByRole('link', { name: /Save to Resume Library/ }).getAttribute('href')).toBe('/dashboard?new=import');
    expect(screen.getByText(/wasn’t saved/)).toBeTruthy();
    expect(screen.getAllByText('No overall score').length).toBeGreaterThan(0);
    expect(screen.getByText(/Less than 60% of the rubric/)).toBeTruthy();
  });

  it('shows the app chrome in Indonesian', () => {
    render(<AnalysisReportView record={record({ language: 'id' })} pdfText={getDictionary('id').analysis} />, { locale: 'id' });
    expect(screen.getByText('Skor keseluruhan')).toBeTruthy();
    expect(screen.getByText('Skor per kategori')).toBeTruthy();
    expect(within(screen.getByTestId('category-scores')).getByText('Tidak dapat dinilai')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Unduh PDF' })).toBeTruthy();
  });

  it('v1.3.5: salary estimates, career positioning and market positioning, in the order of the spec', () => {
    render(<AnalysisReportView record={record()} pdfText={getDictionary('en').analysis} />);
    expect(screen.getByText('Local market estimate')).toBeTruthy();
    expect(screen.getByText('International market estimate')).toBeTruthy();
    const career = screen.getByTestId('career-positioning');
    expect(within(career).getByText(/not a prediction/)).toBeTruthy();
    expect(within(career).getByText('Designer who runs usability research.')).toBeTruthy();
    expect(within(career).getByText('“Ran weekly usability tests”')).toBeTruthy();
    expect(within(career).getByText('Senior product designer')).toBeTruthy();
    expect(within(screen.getByTestId('market-positioning')).getByText('Add a portfolio link.')).toBeTruthy();
    // The AI's job family preselects the salary role (graphic designer); the user can change it.
    expect(screen.getByText('Suggested from your resume. Change it if it doesn’t fit.')).toBeTruthy();
    const order = [screen.getByTestId('salary-local'), screen.getByTestId('salary-international'), career, screen.getByTestId('market-positioning')];
    for (let i = 1; i < order.length; i++) expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('a report saved before career guidance existed says so, instead of showing nothing', () => {
    const r = record();
    const old = { ...r.report, schemaVersion: 1, careerPositioning: undefined, marketPositioning: undefined };
    render(<AnalysisReportView record={{ ...r, report: old }} pdfText={getDictionary('en').analysis} />);
    expect(screen.getByText(/Run a new analysis to see it/)).toBeTruthy();
    expect(screen.queryByTestId('market-positioning')).toBeNull();
  });

  it('v1.4.1: summary formula, length, experience and career level sections, with Builder labels', () => {
    const r = record();
    const report = { ...r.report, schemaVersion: 4, ...V141 };
    render(<AnalysisReportView record={{ ...r, report }} pdfText={getDictionary('en').analysis} freshness="current" />);
    const summary = screen.getByTestId('summary-assessment');
    // Formula step names come from the Writing tips.
    for (const label of ['Professional Identity', 'Years / Scope of Experience', 'Core Expertise', 'Business / User Impact', 'Leadership']) expect(within(summary).getByText(label)).toBeTruthy();
    expect(within(summary).getByTestId('criterion-leadership').textContent).toBe('Missing');
    expect(within(summary).getByText(/The Builder sets no character limit/)).toBeTruthy();
    expect(within(summary).getByTestId('summary-suggestion').textContent).toContain('Product designer with five years');
    expect(screen.getByTestId('length-assessment').textContent).toContain('2 pages');
    expect(screen.getByTestId('length-assessment').textContent).toContain('From the Resume Builder preview');
    const exp = screen.getByTestId('experience-assessment');
    expect(within(exp).getByText('Consider removing (your call)')).toBeTruthy();
    expect(within(exp).getByText(/nothing is removed/)).toBeTruthy();
    expect(within(exp).getByText('Total experience from your dates: 5 years 9 months (overlapping roles counted once).')).toBeTruthy();
    expect(screen.getByTestId('career-level-value').textContent).toBe('Mid level');
    expect(screen.getByText('Career Level & Market Salary Insights')).toBeTruthy();
    // The salary section starts from the inferred level and role; no manual choice needed.
    expect(screen.getByTestId('salary-profile-level').textContent).toBe('Mid level');
    expect(screen.getByTestId('report-current')).toBeTruthy();
  });

  it('an outdated report says so, offers to analyze the latest version, and lists the history', () => {
    const r = record();
    const history = [
      { id: 'a2', createdAt: '2026-12-12T08:00:00Z', sourceType: 'resume' as const, sourceLabel: 'My CV', resumeId: 'r1', language: 'en' as const, overallScore: 88, coverage: 100 },
      { id: 'a1', createdAt: r.createdAt, sourceType: 'resume' as const, sourceLabel: 'My CV', resumeId: 'r1', language: 'en' as const, overallScore: r.overallScore, coverage: r.coverage },
    ];
    render(<AnalysisReportView record={r} pdfText={getDictionary('en').analysis} freshness="outdated" history={history} />);
    expect(screen.getByTestId('report-outdated').textContent).toContain('Analysis outdated');
    expect(screen.getByTestId('analyze-again').textContent).toContain('Analyze the latest version');
    const list = screen.getByTestId('report-history');
    expect(within(list).getByText('This report')).toBeTruthy();
    expect(within(list).getByRole('link').getAttribute('href')).toBe('/analysis/a2');
  });

  it('reports from before 1.4.1 explain the missing sections instead of breaking', () => {
    const r = record();
    const old = { ...r.report, schemaVersion: 3 } as typeof r.report;
    delete old.careerLevel;
    render(<AnalysisReportView record={{ ...r, report: old }} pdfText={getDictionary('en').analysis} />);
    expect(screen.getAllByText(/Reports made before version 1.4.1 don’t include this section/).length).toBe(2);
    expect(screen.getByText(/don’t include a career level/)).toBeTruthy();
    // Without an inferred level the salary pickers are shown.
    expect(screen.getByTestId('salary-role')).toBeTruthy();
  });

  it('shows the new sections in Indonesian', () => {
    const r = record({ language: 'id' });
    render(<AnalysisReportView record={{ ...r, report: { ...r.report, schemaVersion: 4, ...V141 } }} pdfText={getDictionary('id').analysis} />, { locale: 'id' });
    expect(screen.getByText('Identitas Profesional')).toBeTruthy();
    expect(screen.getByText('Tingkat Karier & Wawasan Gaji Pasar')).toBeTruthy();
    expect(screen.getByText('Panjang resume')).toBeTruthy();
  });
});

const V141 = {
  summary: {
    found: true, text: 'Product designer with five years in B2B software.',
    criteria: (['identity', 'scope', 'expertise', 'impact', 'leadership'] as const).map(key => ({
      key, status: key === 'leadership' ? 'missing' as const : 'present' as const, evidence: key === 'leadership' ? [] : ['Product designer'], explanation: `About ${key}.`, recommendation: '',
    })),
    overall: 'Good start.', recommendations: [],
    suggestion: 'Product designer with five years in B2B software, focused on research.',
    current: { characters: 50, words: 8, sentences: 1, status: 'outside' as const },
    suggested: { characters: 70, words: 12, sentences: 1, status: 'outside' as const, firstPerson: false },
    limits: { minWords: 40, maxWords: 90, minSentences: 2, maxSentences: 4, maxCharacters: null },
  },
  experience: {
    direction: 'Product design', documentType: 'standard' as const, totalMonths: 69, bulletLimit: 200, reductionIdeas: [],
    plan: [{ priority: 'high' as const, action: 'Add results.' }],
    entries: [{
      title: 'Designer', organization: 'Old Co', type: 'older' as const, relevance: 'low' as const, action: 'consider_removing' as const, reason: 'Unrelated and old.',
      repetitive: false, hasImpact: false, start: '2012-01', end: '2013-12', months: 24, bulletCount: 1, longBullets: 0,
      bullets: [{ original: 'Made posters.', parts: { P: 'missing' as const, R: 'present' as const, A: 'present' as const, Q: 'missing' as const }, issue: 'No result.', suggestion: 'Made posters for [event], so [result].', improvement: 'Adds context.', characters: 13, tooLong: false }],
    }],
  },
  length: { pageCount: 2, pageSource: 'builder_preview' as const, status: 'recommended' as const, documentType: 'standard' as const },
  careerLevel: { level: 'mid' as const, confidence: 'medium' as const, reasoning: 'Owns projects.', evidence: ['Ran weekly usability tests'], limitations: [], nextLevel: 'senior' as const, gaps: ['Lead a team'], totalMonths: 69 },
};
