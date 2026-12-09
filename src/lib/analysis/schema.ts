import { z } from 'zod';
import { CATEGORY_IDS, computeScores, type CategoryId, type ScoreSummary } from './rubric';

/**
 * AI response contract for the general resume analysis, and the checks applied to it.
 * All model output is untrusted: it is parsed with this schema (types, enums, ranges, sizes),
 * then normalized: one entry per category, scores only with evidence, rewrites only when
 * grounded in the CV, no invented numbers. Text is rendered as plain text (React escapes it;
 * no HTML or Markdown is interpreted anywhere).
 */
export const ANALYSIS_SCHEMA_VERSION = 1;

export const BUILDER_SECTIONS = ['personal_info', 'summary', 'experience', 'education', 'skills', 'projects', 'certifications'] as const;
export type BuilderSection = (typeof BUILDER_SECTIONS)[number];

const text = (max: number) => z.string().max(max);
const list = (maxItems: number, maxLen: number) => z.array(text(maxLen)).max(maxItems);

const AiCategorySchema = z.object({
  id: z.enum(CATEGORY_IDS),
  assessable: z.boolean(),
  score: z.number().min(0).max(100).nullable(),
  confidence: z.enum(['low', 'medium', 'high']),
  rationale: text(1500),
  evidence: list(6, 500),
  strengths: list(6, 500),
  issues: list(8, 500),
  recommendations: list(8, 500),
  limitations: text(800),
});

export const AiAnalysisSchema = z.object({
  overview: text(2000),
  categories: z.array(AiCategorySchema).min(1).max(12),
  strengths: list(10, 500),
  weaknesses: list(10, 500),
  rewrites: z.array(z.object({
    section: z.enum(BUILDER_SECTIONS),
    original: text(1200),
    suggestion: text(1500),
    note: text(600),
  })).max(8),
  actionPlan: z.array(z.object({
    priority: z.enum(['high', 'medium', 'low']),
    category: z.enum(CATEGORY_IDS),
    action: text(600),
    section: z.enum(BUILDER_SECTIONS).nullable(),
  })).max(12),
  limitations: list(6, 600),
});
export type AiAnalysis = z.infer<typeof AiAnalysisSchema>;

/** A category as saved and shown. */
export interface ReportCategory {
  id: CategoryId;
  assessable: boolean;
  score: number | null;
  confidence: 'low' | 'medium' | 'high';
  rationale: string;
  evidence: string[];
  strengths: string[];
  issues: string[];
  recommendations: string[];
  limitations: string;
}

/** The saved report (resume_analyses.report). */
export interface AnalysisReport {
  schemaVersion: number;
  overview: string;
  categories: ReportCategory[];
  strengths: string[];
  weaknesses: string[];
  rewrites: { section: BuilderSection; original: string; suggestion: string; note: string }[];
  actionPlan: { priority: 'high' | 'medium' | 'low'; category: CategoryId; action: string; section: BuilderSection | null }[];
  limitations: string[];
  /** Notes added by our checks (e.g. a category without evidence), as codes for translation. */
  checks: ('category_missing' | 'no_evidence' | 'rewrite_removed' | 'text_truncated')[];
}

/** Parsed back from the database: the same shape, checked again (old or hand-edited rows can't break the page). */
export const StoredReportSchema = z.object({
  schemaVersion: z.number(),
  overview: z.string(),
  categories: z.array(z.object({
    id: z.enum(CATEGORY_IDS), assessable: z.boolean(), score: z.number().nullable(),
    confidence: z.enum(['low', 'medium', 'high']), rationale: z.string(),
    evidence: z.array(z.string()), strengths: z.array(z.string()), issues: z.array(z.string()),
    recommendations: z.array(z.string()), limitations: z.string(),
  })),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  rewrites: z.array(z.object({ section: z.enum(BUILDER_SECTIONS), original: z.string(), suggestion: z.string(), note: z.string() })),
  actionPlan: z.array(z.object({ priority: z.enum(['high', 'medium', 'low']), category: z.enum(CATEGORY_IDS), action: z.string(), section: z.enum(BUILDER_SECTIONS).nullable() })),
  limitations: z.array(z.string()),
  checks: z.array(z.enum(['category_missing', 'no_evidence', 'rewrite_removed', 'text_truncated'])),
}) satisfies z.ZodType<AnalysisReport>;

// Control characters (except tab/newline) and zero-width/bidi characters are removed from model text.
const UNSAFE_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g;

export function clean(s: string, max: number): string {
  return s.replace(UNSAFE_CHARS, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
}
const cleanList = (items: string[], maxItems: number, max: number) =>
  items.map(s => clean(s, max)).filter(Boolean).slice(0, maxItems);

/** Lowercase, whitespace-collapsed text for "does this appear in the CV" checks. */
export function normalizeForMatch(s: string): string {
  return s.toLowerCase().replace(/[‐-―]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
}

/** Numbers in a text, ignoring placeholders in square brackets ("[X%]", "[number]"). */
export function numbersIn(s: string): string[] {
  return (s.replace(/\[[^\]]*\]/g, ' ').match(/\d+(?:[.,]\d+)?/g) ?? []).map(n => n.replace(',', '.'));
}

/**
 * Turns validated model output into the saved report, and computes the scores in code.
 * `sourceText` is the CV text the model saw (used only for the grounding checks, never stored).
 */
export function normalizeAnalysis(ai: AiAnalysis, sourceText: string): { report: AnalysisReport; scores: ScoreSummary } {
  const checks = new Set<AnalysisReport['checks'][number]>();
  const source = normalizeForMatch(sourceText);
  const sourceNumbers = new Set(numbersIn(sourceText));

  const categories: ReportCategory[] = CATEGORY_IDS.map(id => {
    const c = ai.categories.find(x => x.id === id);
    if (!c) {
      checks.add('category_missing');
      return { id, assessable: false, score: null, confidence: 'low', rationale: '', evidence: [], strengths: [], issues: [], recommendations: [], limitations: '' };
    }
    const evidence = cleanList(c.evidence, 5, 300);
    const rationale = clean(c.rationale, 800);
    let assessable = c.assessable && c.score !== null;
    // A score needs evidence and a rationale; otherwise the category is shown as not assessable.
    if (assessable && (evidence.length === 0 || !rationale)) {
      assessable = false;
      checks.add('no_evidence');
    }
    return {
      id,
      assessable,
      score: assessable ? Math.round(c.score as number) : null,
      confidence: c.confidence,
      rationale,
      evidence,
      strengths: cleanList(c.strengths, 5, 300),
      issues: cleanList(c.issues, 6, 300),
      recommendations: cleanList(c.recommendations, 6, 300),
      limitations: clean(c.limitations, 400),
    };
  });

  // Rewrites must start from text that is really in the CV and must not add numbers the CV doesn't have.
  const rewrites = ai.rewrites.flatMap(r => {
    const original = clean(r.original, 600);
    const suggestion = clean(r.suggestion, 800);
    const grounded = original.length >= 8 && source.includes(normalizeForMatch(original));
    const inventsNumbers = numbersIn(suggestion).some(n => !sourceNumbers.has(n));
    if (!grounded || inventsNumbers || !suggestion) {
      checks.add('rewrite_removed');
      return [];
    }
    return [{ section: r.section, original, suggestion, note: clean(r.note, 300) }];
  }).slice(0, 6);

  const report: AnalysisReport = {
    schemaVersion: ANALYSIS_SCHEMA_VERSION,
    overview: clean(ai.overview, 1200),
    categories,
    strengths: cleanList(ai.strengths, 8, 300),
    weaknesses: cleanList(ai.weaknesses, 8, 300),
    rewrites,
    actionPlan: ai.actionPlan
      .map(a => ({ priority: a.priority, category: a.category, action: clean(a.action, 300), section: a.section }))
      .filter(a => a.action)
      .sort((a, b) => ['high', 'medium', 'low'].indexOf(a.priority) - ['high', 'medium', 'low'].indexOf(b.priority))
      .slice(0, 10),
    limitations: cleanList(ai.limitations, 5, 400),
    checks: [...checks],
  };

  const scores = computeScores(Object.fromEntries(categories.map(c => [c.id, c.score])));
  return { report, scores };
}
