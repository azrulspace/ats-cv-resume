// Live comparison of AI reading (Gemini) and rule-based reading on the synthetic corpus.
// Runs only with GEMINI_API_KEY set (npm run eval:import). Synthetic data only: never real CVs.
// Uses one Gemini request per fixture (9 requests).
import { describe, it, expect } from 'vitest';
import { withRetry } from './retry';
import { readFileSync } from 'node:fs';
import { heuristicExtract } from '@/lib/import/heuristic';
import { groundExtraction, normalizeExtraction } from '@/lib/import/normalize';
import { GeminiExtractor } from '@/lib/import/providers';
import type { ExtractedResume } from '@/lib/import/schema';

const DIR = 'tests/fixtures/import/corpus';
type Truth = { name: string; email: string; phone: string; jobs: [string, string][]; schools: string[] };
const expected = JSON.parse(readFileSync(`${DIR}/expected.json`, 'utf8')) as Record<string, Truth>;
const norm = (v: string) => v.toLowerCase().replace(/\s+/g, ' ').trim();

/** Field-level score: correct values found, values missed, and wrong values placed. */
function score(d: ExtractedResume, truth: Truth) {
  let correct = 0, missed = 0, wrong = 0;
  const check = (got: string, want: string) => {
    if (!want) { if (got) wrong++; return; }
    if (norm(got) === norm(want)) correct++; else if (!got) missed++; else wrong++;
  };
  check(d.personal.full_name, truth.name);
  check(d.personal.email, truth.email);
  check(d.personal.phone.replace(/\s/g, ''), truth.phone.replace(/\s/g, ''));
  truth.jobs.forEach(([title, company], i) => {
    check(d.experience[i]?.job_title ?? '', title);
    check(d.experience[i]?.company ?? '', company);
  });
  wrong += Math.max(0, d.experience.length - truth.jobs.length);
  truth.schools.forEach((s, i) => check(d.education[i]?.institution ?? '', s));
  return { correct, missed, wrong };
}

describe.skipIf(!process.env.GEMINI_API_KEY)('AI vs rule-based reading (live Gemini, synthetic corpus)', () => {
  it('AI reading is at least as complete, and ungrounded values are counted', { timeout: 600_000 }, async () => {
    const extractor = new GeminiExtractor();
    const rows: string[] = [];
    const sum = { rules: { correct: 0, missed: 0, wrong: 0 }, ai: { correct: 0, missed: 0, wrong: 0 }, ungrounded: 0, tokens: 0, cost: 0, ms: 0 };
    for (const [file, truth] of Object.entries(expected)) {
      const text = readFileSync(`${DIR}/${file}`, 'utf8');
      const rules = score(groundExtraction(normalizeExtraction(heuristicExtract(text)), text).data, truth);
      const ai = await withRetry(() => extractor.extract(text));
      const grounded = groundExtraction(normalizeExtraction(ai.data), text);
      const aiScore = score(grounded.data, truth);
      for (const k of ['correct', 'missed', 'wrong'] as const) { sum.rules[k] += rules[k]; sum.ai[k] += aiScore[k]; }
      sum.ungrounded += grounded.removed;
      sum.tokens += ai.usage.inputTokens + ai.usage.outputTokens;
      sum.cost += ai.usage.costUsd;
      sum.ms += ai.usage.latencyMs;
      rows.push(`${file.padEnd(28)} rules ${JSON.stringify(rules)}  ai ${JSON.stringify(aiScore)}  ungrounded ${grounded.removed}  ${ai.usage.latencyMs} ms`);
    }
    console.log(['', ...rows, `TOTAL rules ${JSON.stringify(sum.rules)} ai ${JSON.stringify(sum.ai)}`,
      `AI: ${sum.ungrounded} ungrounded values dropped, ${sum.tokens} tokens, est. $${sum.cost.toFixed(5)}, avg ${Math.round(sum.ms / rows.length)} ms`].join('\n'));
    expect(sum.ai.correct).toBeGreaterThanOrEqual(sum.rules.correct);
  });
});
