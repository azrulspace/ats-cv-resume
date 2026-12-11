import { z } from 'zod';
import { CATEGORY_IDS, computeScores, type CategoryId, type ScoreSummary } from './rubric';
import familiesJson from '@/lib/salary/data/families.json';
import { clean, mentionsMoney, normalizeForMatch, numbersIn } from './text';
import { claimsFutureDate, withoutFutureClaims } from './facts';
import {
  StoredExperienceSchema, StoredLengthSchema, StoredSkillsSchema, StoredSummarySchema, WRITING_CHECKS,
  type ExperienceAssessment, type LengthAssessment, type SkillsAssessment, type SummaryAssessment,
} from './writing';

export { clean, mentionsMoney, normalizeForMatch, numbersIn };

/**
 * AI response contract for the general resume analysis, and the checks applied to it.
 * All model output is untrusted: it is parsed with this schema (types, enums, ranges, sizes),
 * then normalized: one entry per category, scores only with evidence, rewrites only when
 * grounded in the CV, no invented numbers. Text is rendered as plain text (React escapes it;
 * no HTML or Markdown is interpreted anywhere).
 */
export const ANALYSIS_SCHEMA_VERSION = 5;

/**
 * Career levels (v1.4.1). A superset of the salary estimate's experience levels, which gained
 * `junior` and `manager` for this release (src/lib/salary/estimate.ts SENIORITIES).
 */
export const CAREER_LEVELS = ['entry', 'junior', 'mid', 'senior', 'lead', 'manager'] as const;
export type CareerLevelId = (typeof CAREER_LEVELS)[number];

/** Job families of the salary estimate (v1.3.5); the AI may suggest one, the user confirms it. */
export const JOB_FAMILY_IDS = familiesJson.families.map(f => f.id) as [string, ...string[]];

export const BUILDER_SECTIONS = ['personal_info', 'summary', 'experience', 'education', 'skills', 'projects', 'certifications'] as const;
export type BuilderSection = (typeof BUILDER_SECTIONS)[number];

// No length or count caps here: Gemini refuses a schema with many of them, and normalizeAnalysis()
// truncates and caps every field (clean / cleanList / slice) before anything is saved.
const text = () => z.string();
const list = () => z.array(z.string());

const AiCategorySchema = z.object({
  id: z.enum(CATEGORY_IDS),
  assessable: z.boolean(),
  score: z.number().nullable(), // clamped to 0 to 100 in normalizeAnalysis
  confidence: z.enum(['low', 'medium', 'high']),
  rationale: text(),
  evidence: list(),
  strengths: list(),
  issues: list(),
  recommendations: list(),
  limitations: text(),
});

export const AiAnalysisSchema = z.object({
  overview: text(),
  categories: z.array(AiCategorySchema).min(1),
  strengths: list(),
  weaknesses: list(),
  rewrites: z.array(z.object({
    section: z.enum(BUILDER_SECTIONS),
    original: text(),
    suggestion: text(),
    note: text(),
  })),
  actionPlan: z.array(z.object({
    priority: z.enum(['high', 'medium', 'low']),
    category: z.enum(CATEGORY_IDS),
    action: text(),
    section: z.enum(BUILDER_SECTIONS).nullable(),
    // v3: where the change goes (exact text from the resume) and the replacement for wording fixes.
    quote: text().optional(),
    suggestion: text().optional(),
  })),
  limitations: list(),
  // v1.3.5: career guidance from the same call (no extra AI request). Never salary figures.
  careerPositioning: z.object({
    currentScope: text(),
    evidence: list(),
    nextRoles: z.array(z.object({ title: text(), rationale: text(), gaps: list() })),
    missingContext: list(),
    jobFamily: z.enum(JOB_FAMILY_IDS).nullable(),
  }).nullable(),
  marketPositioning: z.array(z.object({ action: text(), reason: text() })),
  // v4: the current career level from the resume's evidence (not years alone). Optional so a model
  // that leaves it out still produces a report; the salary section then asks the user.
  careerLevel: z.object({
    level: z.enum(CAREER_LEVELS),
    confidence: z.enum(['low', 'medium', 'high']),
    reasoning: text(),
    evidence: list(),
    limitations: list(),
    nextLevel: z.enum(CAREER_LEVELS).nullable(),
    gaps: list(),
  }).nullable().optional(),
});
export type AiAnalysis = z.infer<typeof AiAnalysisSchema>;

export interface CareerPositioning {
  currentScope: string;
  evidence: string[];
  nextRoles: { title: string; rationale: string; gaps: string[] }[];
  missingContext: string[];
  jobFamily: string | null;
}

export interface CareerLevel {
  level: CareerLevelId;
  confidence: 'low' | 'medium' | 'high';
  reasoning: string;
  /** Quotes found in the resume. */
  evidence: string[];
  limitations: string[];
  nextLevel: CareerLevelId | null;
  gaps: string[];
  /** Total experience from the resume's dates, overlapping roles counted once (code). */
  totalMonths: number | null;
}

export const REPORT_CHECKS = [
  'category_missing', 'no_evidence', 'rewrite_removed', 'text_truncated', 'career_no_evidence', 'salary_removed',
  'level_no_evidence', 'date_claim_removed', ...WRITING_CHECKS,
] as const;
export type ReportCheck = (typeof REPORT_CHECKS)[number];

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
  /** v3+: `quote` is text found in the resume (checked in code); `suggestion` its replacement. */
  actionPlan: { priority: 'high' | 'medium' | 'low'; category: CategoryId; action: string; section: BuilderSection | null; quote?: string; suggestion?: string }[];
  limitations: string[];
  /** v2+: guidance grounded in CV evidence; null when the evidence was too thin. Absent in v1 reports. */
  careerPositioning?: CareerPositioning | null;
  /** v2+: "What could strengthen market positioning?" Absent in v1 reports. */
  marketPositioning?: { action: string; reason: string }[];
  /** v4+: absent in older reports; null when it couldn't be assessed. */
  summary?: SummaryAssessment | null;
  experience?: ExperienceAssessment | null;
  /** v5+: skills grouped into categories. */
  skills?: SkillsAssessment | null;
  length?: LengthAssessment;
  careerLevel?: CareerLevel | null;
  /** Notes added by our checks (e.g. a category without evidence), as codes for translation. */
  checks: ReportCheck[];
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
  actionPlan: z.array(z.object({ priority: z.enum(['high', 'medium', 'low']), category: z.enum(CATEGORY_IDS), action: z.string(), section: z.enum(BUILDER_SECTIONS).nullable(), quote: z.string().optional(), suggestion: z.string().optional() })),
  limitations: z.array(z.string()),
  careerPositioning: z.object({
    currentScope: z.string(), evidence: z.array(z.string()),
    nextRoles: z.array(z.object({ title: z.string(), rationale: z.string(), gaps: z.array(z.string()) })),
    missingContext: z.array(z.string()), jobFamily: z.string().nullable(),
  }).nullable().optional(),
  marketPositioning: z.array(z.object({ action: z.string(), reason: z.string() })).optional(),
  summary: StoredSummarySchema.nullable().optional(),
  experience: StoredExperienceSchema.nullable().optional(),
  skills: StoredSkillsSchema.nullable().optional(),
  length: StoredLengthSchema.optional(),
  careerLevel: z.object({
    level: z.enum(CAREER_LEVELS), confidence: z.enum(['low', 'medium', 'high']), reasoning: z.string(),
    evidence: z.array(z.string()), limitations: z.array(z.string()), nextLevel: z.enum(CAREER_LEVELS).nullable(),
    gaps: z.array(z.string()), totalMonths: z.number().nullable(),
  }).nullable().optional(),
  // Unknown codes from a newer version are dropped instead of breaking the page.
  checks: z.array(z.string()).transform(c => c.filter((x): x is ReportCheck => (REPORT_CHECKS as readonly string[]).includes(x))),
}) satisfies z.ZodType<AnalysisReport, unknown>;

const cleanList = (items: string[], maxItems: number, max: number) =>
  items.map(s => clean(s, max)).filter(Boolean).slice(0, maxItems);

/** Evidence quotes must appear in the CV (surrounding quotes and a trailing ellipsis are ignored). */
function grounded(quote: string, source: string): boolean {
  const q = normalizeForMatch(quote.replace(/^["'“‘]+|["'”’]+$/g, '').replace(/(?:\.\.\.|…)$/, ''));
  return q.length >= 4 && source.includes(q);
}

/**
 * Turns validated model output into the saved report, and computes the scores in code.
 * `sourceText` is the CV text the model saw (used only for the grounding checks, never stored).
 */
export function normalizeAnalysis(
  ai: AiAnalysis, sourceText: string,
  opts: { totalMonths?: number | null; /** Dates after today found in code; [] removes the model's "future date" claims. */ futureDates?: string[] } = {},
): { report: AnalysisReport; scores: ScoreSummary } {
  const checks = new Set<AnalysisReport['checks'][number]>();
  // No date is after today (checked in code): drop the model's claims that one is.
  const noFuture = opts.futureDates !== undefined && opts.futureDates.length === 0;
  const dropClaims = (items: string[]) => {
    if (!noFuture) return items;
    const kept = items.filter(i => !claimsFutureDate(i));
    if (kept.length < items.length) checks.add('date_claim_removed');
    return kept;
  };
  const dropSentences = (s: string) => {
    if (!noFuture) return s;
    const kept = withoutFutureClaims(s);
    if (kept !== s.trim()) checks.add('date_claim_removed');
    return kept;
  };
  const source = normalizeForMatch(sourceText);
  const sourceNumbers = new Set(numbersIn(sourceText));

  const categories: ReportCategory[] = CATEGORY_IDS.map(id => {
    const c = ai.categories.find(x => x.id === id);
    if (!c) {
      checks.add('category_missing');
      return { id, assessable: false, score: null, confidence: 'low', rationale: '', evidence: [], strengths: [], issues: [], recommendations: [], limitations: '' };
    }
    const evidence = cleanList(c.evidence, 5, 300);
    const rationale = dropSentences(clean(c.rationale, 800));
    let assessable = c.assessable && c.score !== null;
    // A score needs evidence and a rationale; otherwise the category is shown as not assessable.
    if (assessable && (evidence.length === 0 || !rationale)) {
      assessable = false;
      checks.add('no_evidence');
    }
    return {
      id,
      assessable,
      score: assessable ? Math.max(0, Math.min(100, Math.round(c.score as number))) : null,
      confidence: c.confidence,
      rationale,
      evidence,
      strengths: cleanList(c.strengths, 5, 300),
      issues: dropClaims(cleanList(c.issues, 6, 300)),
      recommendations: dropClaims(cleanList(c.recommendations, 6, 300)),
      limitations: clean(c.limitations, 400),
    };
  });

  // Rewrites must start from text that is really in the CV and must not add numbers the CV doesn't have.
  const rewrites = ai.rewrites.flatMap(r => {
    const original = clean(r.original, 600);
    const suggestion = clean(r.suggestion, 800);
    if (noFuture && (claimsFutureDate(suggestion) || claimsFutureDate(r.note))) { checks.add('date_claim_removed'); return []; }
    const grounded = original.length >= 8 && source.includes(normalizeForMatch(original));
    const inventsNumbers = numbersIn(suggestion).some(n => !sourceNumbers.has(n));
    if (!grounded || inventsNumbers || !suggestion) {
      checks.add('rewrite_removed');
      return [];
    }
    return [{ section: r.section, original, suggestion, note: clean(r.note, 300) }];
  }).slice(0, 6);

  // Career positioning: guidance only, kept only with evidence quoted from the CV, never with pay figures.
  let careerPositioning: CareerPositioning | null = null;
  if (ai.careerPositioning) {
    const cp = ai.careerPositioning;
    const evidence = cleanList(cp.evidence, 5, 300).filter(e => grounded(e, source));
    const currentScope = clean(cp.currentScope, 600);
    if (evidence.length === 0 || !currentScope) {
      checks.add('career_no_evidence');
    } else {
      const noMoney = (s: string) => { if (mentionsMoney(s)) { checks.add('salary_removed'); return false; } return true; };
      careerPositioning = {
        currentScope: noMoney(currentScope) ? currentScope : '',
        evidence,
        nextRoles: cp.nextRoles
          .map(r => ({ title: clean(r.title, 100), rationale: clean(r.rationale, 400), gaps: cleanList(r.gaps, 4, 250).filter(noMoney) }))
          .filter(r => r.title && noMoney(r.title) && noMoney(r.rationale))
          .slice(0, 3),
        missingContext: cleanList(cp.missingContext, 4, 250).filter(noMoney),
        jobFamily: cp.jobFamily && JOB_FAMILY_IDS.includes(cp.jobFamily) ? cp.jobFamily : null,
      };
      if (!careerPositioning.currentScope) { careerPositioning = null; checks.add('career_no_evidence'); }
    }
  }
  const marketPositioning = ai.marketPositioning
    .map(m => ({ action: clean(m.action, 300), reason: clean(m.reason, 300) }))
    .filter(m => {
      if (!m.action) return false;
      if (mentionsMoney(m.action) || mentionsMoney(m.reason)) { checks.add('salary_removed'); return false; }
      return true;
    })
    .slice(0, 5);

  // Career level: kept only with at least one quote from the resume; never with pay figures.
  let careerLevel: CareerLevel | null = null;
  if (ai.careerLevel) {
    const cl = ai.careerLevel;
    const evidence = cleanList(cl.evidence, 4, 300).filter(e => grounded(e, source));
    const reasoning = clean(cl.reasoning, 600);
    if (evidence.length === 0 || !reasoning || mentionsMoney(reasoning)) {
      checks.add('level_no_evidence');
    } else {
      careerLevel = {
        level: cl.level,
        confidence: cl.confidence,
        reasoning,
        evidence,
        limitations: cleanList(cl.limitations, 4, 300).filter(l => !mentionsMoney(l)),
        nextLevel: cl.nextLevel && cl.nextLevel !== cl.level ? cl.nextLevel : null,
        gaps: cleanList(cl.gaps, 4, 250).filter(g => !mentionsMoney(g)),
        totalMonths: opts.totalMonths ?? null,
      };
    }
  }

  const report: AnalysisReport = {
    schemaVersion: ANALYSIS_SCHEMA_VERSION,
    overview: dropSentences(clean(ai.overview, 1200)),
    categories,
    strengths: cleanList(ai.strengths, 8, 300),
    weaknesses: dropClaims(cleanList(ai.weaknesses, 8, 300)),
    rewrites,
    actionPlan: ai.actionPlan
      .map(a => {
        // Keep the location only if the quoted text is really in the resume, and a suggestion only if it adds no numbers.
        const quote = clean(a.quote ?? '', 400);
        const located = quote.length >= 4 && grounded(quote, source);
        const suggestion = located ? clean(a.suggestion ?? '', 600) : '';
        const safeSuggestion = suggestion && !numbersIn(suggestion).some(n => !sourceNumbers.has(n)) ? suggestion : '';
        return {
          priority: a.priority, category: a.category, action: clean(a.action, 300), section: a.section,
          ...(located ? { quote } : {}), ...(safeSuggestion ? { suggestion: safeSuggestion } : {}),
        };
      })
      .filter(a => a.action)
      .filter(a => {
        if (noFuture && (claimsFutureDate(a.action) || claimsFutureDate(a.suggestion ?? ''))) { checks.add('date_claim_removed'); return false; }
        return true;
      })
      .sort((a, b) => ['high', 'medium', 'low'].indexOf(a.priority) - ['high', 'medium', 'low'].indexOf(b.priority))
      .slice(0, 10),
    limitations: cleanList(ai.limitations, 5, 400),
    careerPositioning,
    marketPositioning: marketPositioning.filter(m => {
      if (noFuture && claimsFutureDate(`${m.action} ${m.reason}`)) { checks.add('date_claim_removed'); return false; }
      return true;
    }),
    careerLevel,
    checks: [...checks],
  };

  const scores = computeScores(Object.fromEntries(categories.map(c => [c.id, c.score])));
  return { report, scores };
}
