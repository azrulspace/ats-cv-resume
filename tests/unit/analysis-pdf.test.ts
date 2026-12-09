// The analysis report PDF (v1.3.4): built from the saved report only, in the report's language.
import { describe, it, expect } from 'vitest';
import { getDocumentProxy } from 'unpdf';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pdfSafe, reportPdfBlob, type ReportPdfData } from '@/lib/analysis/reportPdf';
import { normalizeAnalysis } from '@/lib/analysis/schema';
import { CATEGORY_IDS } from '@/lib/analysis/rubric';

const SOURCE = 'Product designer. Ran weekly usability tests with the support team for 12 merchants.';

function data(language: 'en' | 'id'): ReportPdfData {
  const { report, scores } = normalizeAnalysis({
    overview: language === 'id' ? 'Resume yang jelas — dengan “bukti” nyata… → perlu angka ≥ 1.' : 'A clear resume.',
    categories: CATEGORY_IDS.map(id => ({
      id, assessable: id !== 'visual', score: id === 'visual' ? null : 72, confidence: 'medium' as const,
      rationale: 'Rationale.', evidence: ['Ran weekly usability tests'], strengths: ['Specific'], issues: ['No results'],
      recommendations: ['Add results'], limitations: id === 'visual' ? 'Layout not visible.' : '',
    })),
    strengths: ['Clear titles'], weaknesses: ['Few numbers'],
    rewrites: [{ section: 'experience', original: 'Ran weekly usability tests with the support team for 12 merchants.', suggestion: 'Led weekly usability tests for 12 merchants, improving [metric].', note: '' }],
    actionPlan: [{ priority: 'high', category: 'experience', action: 'Add results.', section: 'experience' }],
    limitations: [],
    careerPositioning: {
      currentScope: language === 'id' ? 'Desainer produk yang menjalankan riset pengguna.' : 'Product designer running user research.',
      evidence: ['Ran weekly usability tests'],
      nextRoles: [{ title: 'Senior product designer', rationale: 'Runs research weekly.', gaps: ['Lead a project'] }],
      missingContext: ['Team size'],
      jobFamily: 'graphic_designer',
    },
    marketPositioning: [{ action: 'Add a portfolio link.', reason: 'Design roles expect samples.' }],
  }, SOURCE);
  return { language, createdAt: '2026-12-10T08:00:00Z', sourceLabel: 'Sample CV', overallScore: scores.overall, coverage: scores.coverage, rubricVersion: 'rubric-v1-2026-12', model: 'gemini-test', report };
}

/** All text in the PDF, read back with pdf.js. */
async function pdfText(blob: Blob): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(await blob.arrayBuffer()));
  let out = '';
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent();
    out += (tc.items as { str: string }[]).map(i => i.str).join(' ') + '\n';
  }
  return out;
}

describe('analysis report PDF', () => {
  it.each(['en', 'id'] as const)('builds a PDF in %s with the report’s labels', async (language) => {
    const blob = await reportPdfBlob(data(language), getDictionary(language).analysis);
    const head = Buffer.from(await blob.slice(0, 5).arrayBuffer()).toString('latin1');
    expect(head).toBe('%PDF-');
    expect(blob.size).toBeGreaterThan(3000);
    const text = await pdfText(blob);
    expect(text).toContain(language === 'id' ? 'Skor per kategori' : 'Category scores');
    expect(text).toContain(language === 'id' ? 'Tidak dapat dinilai' : 'Not assessable');
    expect(text).toContain('rubric-v1-2026-12');
    if (language === 'id') expect(text).toContain('perlu angka >= 1');
    // v1.3.5: career guidance and market positioning are in the PDF too.
    expect(text).toContain(language === 'id' ? 'Posisi karier' : 'Career positioning');
    expect(text).toContain('Senior product designer');
    expect(text).toContain('Add a portfolio link.');
  }, 20_000);

  it('replaces characters the standard font can’t draw, keeps Indonesian and typographic ones', () => {
    expect(pdfSafe('Naik → 30% ≥ target ✓')).toBe('Naik -> 30% >= target v');
    expect(pdfSafe('“Kualitas” — café… 💡')).toBe('“Kualitas” — café… ??');
  });
});
