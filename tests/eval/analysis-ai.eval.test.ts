// Live check of the resume analysis with Gemini on fictional CVs (English and Indonesian).
// Runs only with GEMINI_API_KEY set (npm run eval:import). Synthetic data only: never real CVs.
// Uses the same prompt, schema and validation as the app; prints scores and check codes, not CV text.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { generateStructured } from '@/lib/ai/gemini';
import { analysisSystem, analysisUserText, writingSystem } from '@/lib/analysis/prompt';
import { AiAnalysisSchema, normalizeAnalysis, numbersIn } from '@/lib/analysis/schema';
import { AiWritingSchema, normalizeWriting } from '@/lib/analysis/writing';
import { experienceFacts, futureDates, totalExperienceMonths } from '@/lib/analysis/facts';
import { heuristicExtract } from '@/lib/import/heuristic';
import { BULLET_LIMITS, SUMMARY_CRITERIA, SUMMARY_LIMITS } from '@/lib/writing/standards';
import { EXPERIENCE_GUIDE, SUMMARY_GUIDE } from '@/lib/guidance';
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
      const day = today ?? new Date().toISOString().slice(0, 10);
      const future = futureDates(text, new Date(`${day}T00:00:00Z`));
      const result = await withRetry(() => generateStructured({
        feature: 'analysis',
        system: analysisSystem(language, today),
        userText: analysisUserText(text, { kind: 'pdf', pageCount: 1, truncated: false, futureDates: future, today: day }),
        schema: AiAnalysisSchema,
        timeoutMs: 120_000,
        maxOutputTokens: 16_000,
      }));
      const { report, scores } = normalizeAnalysis(result.data, text, { futureDates: future });
      const career = result.data.careerPositioning;
      console.log(JSON.stringify({
        file, language, overall: scores.overall, coverage: scores.coverage,
        categories: scores.categories.length, checks: report.checks,
        rewrites: report.rewrites.length,
        career: career ? { evidence: career.evidence.length, nextRoles: career.nextRoles.length, jobFamily: career.jobFamily } : null,
        market: report.marketPositioning?.length ?? 0,
        level: report.careerLevel ? { level: report.careerLevel.level, confidence: report.careerLevel.confidence, evidence: report.careerLevel.evidence.length } : null,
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

// v1.4.1: the writing assessment (second call) with the Builder's standards. Checks that Gemini accepts
// the schema, that all five summary parts come back, and that nothing invented survives our checks.
describe.skipIf(!process.env.GEMINI_API_KEY)('writing assessment (live Gemini, synthetic CVs)', () => {
  // The repetitive fixture has 8 overlapping bullets in one role: the recommendation should consolidate them.
  for (const { file, language } of [CASES[0], CASES[1], { file: 'tests/fixtures/analysis/repetitive-bullets-en.txt', language: 'en' } as const]) {
    it(`${file} (${language}): summary formula and PRAQ bullets, grounded`, { timeout: 300_000 }, async () => {
      const text = readFileSync(file, 'utf8');
      const facts = experienceFacts(heuristicExtract(text).experience);
      const result = await withRetry(() => generateStructured({
        feature: 'analysis',
        system: writingSystem(language, { summary: SUMMARY_GUIDE, experience: EXPERIENCE_GUIDE }, {
          ...SUMMARY_LIMITS, bulletMaxChars: BULLET_LIMITS.maxCharacters, minBullets: BULLET_LIMITS.minPerRole, maxBullets: BULLET_LIMITS.maxPerRole,
        }),
        userText: analysisUserText(text, { kind: 'pdf', pageCount: 1, truncated: false }),
        schema: AiWritingSchema,
        timeoutMs: 120_000,
        maxOutputTokens: 16_000,
      }));
      const w = normalizeWriting(result.data, { sourceText: text, knownSummary: null, facts, totalMonths: totalExperienceMonths(facts), pageCount: 1, pageSource: 'pdf' });
      const bullets = w.experience.entries.flatMap(e => e.bullets);
      console.log(JSON.stringify({
        file, language,
        summary: { found: w.summary.found, located: !!w.summary.text, criteria: w.summary.criteria.map(c => `${c.key}:${c.status}`), suggested: w.summary.suggested },
        entries: w.experience.entries.map(e => `${e.type}/${e.relevance}/${e.action}`), bullets: bullets.length,
        recommended: w.experience.entries.map(e => `${e.bulletCount}->${e.recommended?.length ?? 0}`),
        praqQMissing: w.experience.entries.flatMap(e => e.recommended ?? []).filter(r => !r.praq.Q).length,
        skills: w.skills.categories.map(c => `${c.name}:${c.listed.length}/${c.evidenced.length}/${c.suggested.length}`),
        length: w.length, checks: w.checks,
        tokens: result.usage.inputTokens + result.usage.outputTokens, ms: result.usage.latencyMs,
      }));
      expect(w.summary.criteria.map(c => c.key)).toEqual([...SUMMARY_CRITERIA]);
      expect(w.experience.entries.length).toBeGreaterThan(0);
      // Nothing that survives the checks adds a number the CV doesn't have.
      const sourceNumbers = new Set(numbersIn(text));
      expect(w.experience.entries.some(e => (e.recommended ?? []).length > 0)).toBe(true);
      expect(w.skills.categories.length).toBeGreaterThan(0);
      const recommended = w.experience.entries.flatMap(e => (e.recommended ?? []).map(r => r.text));
      for (const s of [w.summary.suggestion ?? '', ...recommended]) {
        for (const n of numbersIn(s)) expect(sourceNumbers.has(n), `${n} in "${s}"`).toBe(true);
      }
    });
  }
});
