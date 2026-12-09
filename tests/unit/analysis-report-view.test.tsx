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
    report, ...over,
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
    expect(screen.getByRole('link', { name: /Edit this resume/ }).getAttribute('href')).toBe('/resume/r1/edit');
  });

  it('has no builder links for an uploaded file, and says when there is no overall score', () => {
    const base = record({ sourceType: 'upload', resumeId: null });
    const thin = computeScores({ ats: 70, summary: 70 });
    render(<AnalysisReportView record={{ ...base, overallScore: thin.overall, coverage: thin.coverage }} pdfText={getDictionary('en').analysis} />);
    expect(screen.queryAllByRole('link', { name: 'Open in the builder' })).toHaveLength(0);
    expect(screen.getByRole('link', { name: /Import into the builder/ }).getAttribute('href')).toBe('/dashboard?new=import');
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
});
