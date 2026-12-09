// Live check of the resume analysis with Gemini on fictional CVs (English and Indonesian).
// Runs only with GEMINI_API_KEY set (npm run eval:import). Synthetic data only: never real CVs.
// Uses the same prompt, schema and validation as the app; prints scores and check codes, not CV text.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { generateStructured } from '@/lib/ai/gemini';
import { analysisSystem, analysisUserText } from '@/lib/analysis/prompt';
import { AiAnalysisSchema, normalizeAnalysis } from '@/lib/analysis/schema';
import { withRetry } from './retry';

const DIR = 'tests/fixtures/import/corpus';
const CASES = [
  { file: `${DIR}/04-multiple-experience.txt`, language: 'en' },
  { file: `${DIR}/02-complete-id.txt`, language: 'id' },
  // Dates up to today (including this year and "Present") must not be called future or typos.
  { file: 'tests/fixtures/analysis/recent-dates-en.txt', language: 'en', today: '2026-12-09' },
] as const;

describe.skipIf(!process.env.GEMINI_API_KEY)('resume analysis (live Gemini, synthetic CVs)', () => {
  for (const c of CASES) {
    const { file, language } = c;
    const today = 'today' in c ? c.today : undefined;
    it(`${file} (${language}): valid report, scored in code`, { timeout: 300_000 }, async () => {
      const text = readFileSync(file, 'utf8');
      const result = await withRetry(() => generateStructured({
        feature: 'analysis',
        system: analysisSystem(language, today),
        userText: analysisUserText(text, { kind: 'pdf', pageCount: 1, truncated: false }),
        schema: AiAnalysisSchema,
        timeoutMs: 120_000,
        maxOutputTokens: 16_000,
      }));
      const { report, scores } = normalizeAnalysis(result.data, text);
      const career = result.data.careerPositioning;
      console.log(JSON.stringify({
        file, language, overall: scores.overall, coverage: scores.coverage,
        categories: scores.categories.length, checks: report.checks,
        rewrites: report.rewrites.length,
        career: career ? { evidence: career.evidence.length, nextRoles: career.nextRoles.length, jobFamily: career.jobFamily } : null,
        market: report.marketPositioning?.length ?? 0,
        tokens: result.usage.inputTokens + result.usage.outputTokens, ms: result.usage.latencyMs,
      }));
      console.log(JSON.stringify(report.actionPlan.map(p => ({ p: p.priority, section: p.section, action: p.action, quote: p.quote, suggestion: p.suggestion })), null, 1));
      if (today) {
        const all = [report.overview, ...report.weaknesses, ...report.categories.flatMap(x => x.issues), ...report.actionPlan.map(p => p.action), ...report.rewrites.map(r => r.suggestion)].join(' ');
        expect(all).not.toMatch(/future|\[year\]|typo[^.]*202[56]|202[56][^.]*typo/i);
      }
      expect(scores.categories.length).toBeGreaterThan(0);
      expect(scores.coverage).toBeGreaterThan(0);
    });
  }
});
