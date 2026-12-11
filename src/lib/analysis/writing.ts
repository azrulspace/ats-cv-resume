import { z } from 'zod';
import {
  BULLET_LIMITS, SUMMARY_CRITERIA, SUMMARY_LIMITS, bulletTooLong, summaryStats,
  type PraqPart, type SummaryCriterion, type TextStats,
} from '@/lib/writing/standards';
import { DOCUMENT_TYPES, claimsFutureDate, lengthStatus, type DocumentType, type ExperienceFact, type LengthStatus, type PageSource } from './facts';
import { clean, mentionsMoney, normalizeForMatch, numbersIn } from './text';

/**
 * Writing assessment (v1.4.1): Professional Summary against the Builder's five-part formula,
 * Work Experience against its PRAQ formula (with consolidated, ready-to-copy bullets per role) and
 * Skills grouped into categories, from a second AI call that runs in parallel with the main analysis. Like the main report, model output is untrusted: quotes must be in the resume,
 * suggestions may not add numbers, and every count (words, sentences, characters, bullet lengths,
 * durations, page count) is computed in code.
 */

export const CRITERION_STATUSES = ['present', 'partial', 'missing', 'not_applicable'] as const;
export type CriterionStatus = (typeof CRITERION_STATUSES)[number] | 'unknown';
export const PART_STATUSES = ['present', 'weak', 'missing'] as const;
export type PartStatus = (typeof PART_STATUSES)[number];
export const EXPERIENCE_TYPES = ['core', 'supporting', 'older', 'internship', 'freelance', 'project', 'volunteer'] as const;
export type ExperienceType = (typeof EXPERIENCE_TYPES)[number];
export const RELEVANCE = ['high', 'medium', 'low'] as const;
export const ENTRY_ACTIONS = ['keep', 'shorten', 'consolidate', 'move', 'consider_removing'] as const;
export type EntryAction = (typeof ENTRY_ACTIONS)[number];

// No size limits in the schema (Gemini refuses large schemas with many of them): normalizeWriting caps everything.
const text = () => z.string();
const list = () => z.array(z.string());

export const AiWritingSchema = z.object({
  summary: z.object({
    found: z.boolean(),
    text: text(),
    criteria: z.array(z.object({
      key: z.enum(SUMMARY_CRITERIA),
      status: z.enum(CRITERION_STATUSES),
      evidence: list(),
      explanation: text(),
      recommendation: text(),
    })),
    overall: text(),
    recommendations: list(),
    suggestion: text(),
  }),
  experience: z.object({
    direction: text(),
    documentType: z.enum(DOCUMENT_TYPES),
    entries: z.array(z.object({
      title: text(),
      organization: text(),
      type: z.enum(EXPERIENCE_TYPES),
      relevance: z.enum(RELEVANCE),
      action: z.enum(ENTRY_ACTIONS),
      reason: text(),
      repetitive: z.boolean(),
      hasImpact: z.boolean(),
      bullets: z.array(z.object({
        original: text(),
        P: z.enum(PART_STATUSES),
        R: z.enum(PART_STATUSES),
        A: z.enum(PART_STATUSES),
        Q: z.enum(PART_STATUSES),
        issue: text(),
      })),
      // v5: the role's bullets rewritten as fewer, stronger PRAQ bullets grounded in the originals.
      recommendedCount: z.number(),
      consolidation: text(),
      recommended: z.array(z.object({
        text: text(),
        P: text(), R: text(), A: text(), Q: text(),
        basedOn: list(),
      })),
    })),
    plan: z.array(z.object({ priority: z.enum(['high', 'medium', 'low']), action: text() })),
    reductionIdeas: list(),
  }),
  // v5: skills grouped into categories: listed by the candidate, evidenced elsewhere in the resume, or suggested to develop.
  skills: z.object({
    categories: z.array(z.object({ name: text(), listed: list(), evidenced: list(), suggested: list() })),
    note: text(),
  }),
});
export type AiWriting = z.infer<typeof AiWritingSchema>;

/* ---------------- Saved shapes ---------------- */

export interface CriterionResult {
  key: SummaryCriterion;
  status: CriterionStatus;
  evidence: string[];
  explanation: string;
  recommendation: string;
}

export interface SummaryAssessment {
  found: boolean;
  /** The summary as analyzed (from the builder, or quoted from the file and found in it); null when it couldn't be located. */
  text: string | null;
  criteria: CriterionResult[];
  overall: string;
  recommendations: string[];
  /** Built only from facts in the resume; null when none was given or it was removed by our checks. */
  suggestion: string | null;
  current: TextStats | null;
  suggested: (TextStats & { firstPerson: boolean }) | null;
  /** The Builder's limits at the time of the analysis (kept with the report): characters from v5, words in 1.4.1 reports. */
  limits: Record<string, number | null>;
}

export interface BulletResult {
  original: string;
  parts: Record<PraqPart, PartStatus>;
  issue: string;
  suggestion: string | null;
  improvement: string | null;
  characters: number;
  tooLong: boolean;
}

export interface EntryResult {
  title: string;
  organization: string;
  type: ExperienceType;
  relevance: (typeof RELEVANCE)[number];
  action: EntryAction;
  reason: string;
  repetitive: boolean;
  hasImpact: boolean;
  /** From the resume's dates (code); null when they're missing. */
  start: string | null;
  end: string | 'present' | null;
  months: number | null;
  bulletCount: number | null;
  longBullets: number | null;
  bullets: BulletResult[];
  /** v5: how many bullets the role needs, why, and the recommended bullets (absent in older reports). */
  recommendedCount?: number | null;
  consolidation?: string;
  recommended?: RecommendedBullet[];
}

export interface RecommendedBullet {
  text: string;
  /** What each PRAQ part is in this bullet; '' when the resume doesn't establish it (the user must add it). */
  praq: Record<PraqPart, string>;
  /** Original bullets it is built from (found in the resume). */
  basedOn: string[];
}

export interface SkillCategory {
  name: string;
  /** Listed by the candidate (found in the resume). */
  listed: string[];
  /** Shown elsewhere in the resume (experience, projects), not in the skills list. */
  evidenced: string[];
  /** Suggested to develop: not claimed as the candidate's skills. */
  suggested: string[];
}

export interface SkillsAssessment {
  categories: SkillCategory[];
  note: string;
}

export interface ExperienceAssessment {
  direction: string;
  documentType: DocumentType;
  entries: EntryResult[];
  plan: { priority: 'high' | 'medium' | 'low'; action: string }[];
  reductionIdeas: string[];
  /** Total experience in months, overlapping roles counted once (code). */
  totalMonths: number | null;
  bulletLimit: number;
}

export interface LengthAssessment {
  pageCount: number | null;
  pageSource: PageSource | null;
  status: LengthStatus;
  documentType: DocumentType;
}

export const WRITING_CHECKS = ['summary_not_located', 'summary_evidence_removed', 'summary_suggestion_removed', 'entry_removed', 'bullet_removed', 'bullet_suggestion_removed', 'skill_removed', 'writing_unavailable'] as const;
export type WritingCheck = (typeof WRITING_CHECKS)[number] | 'date_claim_removed';

/* ---------------- Stored-report validation (old or odd rows can't break the page) ---------------- */

const statsSchema = z.object({
  characters: z.number(), words: z.number(), sentences: z.number(),
  status: z.enum(['empty', 'too_short', 'short', 'ideal', 'long', 'too_long', 'within', 'outside']),
});

export const StoredSummarySchema = z.object({
  found: z.boolean(),
  text: z.string().nullable(),
  criteria: z.array(z.object({
    key: z.enum(SUMMARY_CRITERIA), status: z.enum([...CRITERION_STATUSES, 'unknown']),
    evidence: z.array(z.string()), explanation: z.string(), recommendation: z.string(),
  })),
  overall: z.string(),
  recommendations: z.array(z.string()),
  suggestion: z.string().nullable(),
  current: statsSchema.nullable(),
  suggested: statsSchema.extend({ firstPerson: z.boolean() }).nullable(),
  limits: z.record(z.string(), z.number().nullable()),
}) satisfies z.ZodType<SummaryAssessment>;

const partStatus = z.enum(PART_STATUSES);
export const StoredExperienceSchema = z.object({
  direction: z.string(),
  documentType: z.enum(DOCUMENT_TYPES),
  entries: z.array(z.object({
    title: z.string(), organization: z.string(), type: z.enum(EXPERIENCE_TYPES), relevance: z.enum(RELEVANCE),
    action: z.enum(ENTRY_ACTIONS), reason: z.string(), repetitive: z.boolean(), hasImpact: z.boolean(),
    start: z.string().nullable(), end: z.string().nullable(), months: z.number().nullable(),
    bulletCount: z.number().nullable(), longBullets: z.number().nullable(),
    bullets: z.array(z.object({
      original: z.string(), parts: z.object({ P: partStatus, R: partStatus, A: partStatus, Q: partStatus }),
      issue: z.string(), suggestion: z.string().nullable(), improvement: z.string().nullable(),
      characters: z.number(), tooLong: z.boolean(),
    })),
    recommendedCount: z.number().nullable().optional(),
    consolidation: z.string().optional(),
    recommended: z.array(z.object({
      text: z.string(), praq: z.object({ P: z.string(), R: z.string(), A: z.string(), Q: z.string() }), basedOn: z.array(z.string()),
    })).optional(),
  })),
  plan: z.array(z.object({ priority: z.enum(['high', 'medium', 'low']), action: z.string() })),
  reductionIdeas: z.array(z.string()),
  totalMonths: z.number().nullable(),
  bulletLimit: z.number(),
}) satisfies z.ZodType<ExperienceAssessment>;

export const StoredSkillsSchema = z.object({
  categories: z.array(z.object({ name: z.string(), listed: z.array(z.string()), evidenced: z.array(z.string()), suggested: z.array(z.string()) })),
  note: z.string(),
}) satisfies z.ZodType<SkillsAssessment>;

export const StoredLengthSchema = z.object({
  pageCount: z.number().nullable(),
  pageSource: z.enum(['pdf', 'docx_metadata', 'builder_preview']).nullable(),
  status: z.enum(['recommended', 'review', 'optimize', 'context', 'unknown']),
  documentType: z.enum(DOCUMENT_TYPES),
}) satisfies z.ZodType<LengthAssessment>;

/* ---------------- Normalization ---------------- */

const cleanList = (items: string[], maxItems: number, max: number) => items.map(s => clean(s, max)).filter(Boolean).slice(0, maxItems);
const stripBullet = (s: string) => s.replace(/^\s*[•●▪◦‣∙·\-–—*]\s*/, '');
/** A quote counts only when it really appears in the resume (quotes and a trailing ellipsis ignored). */
const inSource = (quote: string, source: string, min = 4) => {
  const q = normalizeForMatch(stripBullet(quote).replace(/^["'“‘]+|["'”’]+$/g, '').replace(/(?:\.\.\.|…)$/, ''));
  return q.length >= min && source.includes(q);
};
const FIRST_PERSON = /\b(i|my|me|mine|saya|aku|ku)\b/i;
const PRIORITY = ['high', 'medium', 'low'];

export interface WritingContext {
  /** The CV text the model saw (only used for checks, never stored). */
  sourceText: string;
  /** The summary as stored in the builder; null for uploads (then the model's quote is used when found). */
  knownSummary: string | null;
  /** Experience facts from the resume's structure (builder entries, or the rule-based reader for files). */
  facts: ExperienceFact[];
  totalMonths: number | null;
  pageCount: number | null;
  pageSource: PageSource | null;
  /** Dates after today found in code; [] removes the model's "future date" claims. */
  futureDates?: string[];
}

export function normalizeWriting(ai: AiWriting, ctx: WritingContext): {
  summary: SummaryAssessment; experience: ExperienceAssessment; skills: SkillsAssessment; length: LengthAssessment; checks: WritingCheck[];
} {
  const checks = new Set<WritingCheck>();
  const source = normalizeForMatch(ctx.sourceText);
  const sourceNumbers = new Set(numbersIn(ctx.sourceText));
  const addsNumbers = (s: string) => numbersIn(s).some(n => !sourceNumbers.has(n));
  const noFuture = ctx.futureDates !== undefined && ctx.futureDates.length === 0;
  let dateClaims = false;
  const keep = (s: string) => { if (noFuture && claimsFutureDate(s)) { dateClaims = true; return false; } return true; };

  /* Summary */
  const s = ai.summary;
  let summaryText: string | null = ctx.knownSummary?.trim() || null;
  if (!summaryText && s.found) {
    const quoted = clean(s.text, 3000);
    if (quoted && inSource(quoted, source, 20)) summaryText = quoted;
    else checks.add('summary_not_located');
  }
  const found = !!summaryText || (s.found && checks.has('summary_not_located'));
  const criteria: CriterionResult[] = SUMMARY_CRITERIA.map(key => {
    const c = s.criteria.find(x => x.key === key);
    if (!c) return { key, status: 'unknown', evidence: [], explanation: '', recommendation: '' };
    const evidence = cleanList(c.evidence, 3, 300).filter(e => inSource(e, source));
    let status: CriterionStatus = c.status;
    // "Present" or "partial" needs a quote from the resume; otherwise nothing shows it.
    if ((status === 'present' || status === 'partial') && evidence.length === 0) {
      status = 'missing';
      checks.add('summary_evidence_removed');
    }
    return { key, status, evidence, explanation: clean(c.explanation, 500), recommendation: clean(c.recommendation, 400) };
  });
  let suggestion: string | null = clean(s.suggestion, 1200) || null;
  if (suggestion && (addsNumbers(suggestion) || mentionsMoney(suggestion))) {
    suggestion = null;
    checks.add('summary_suggestion_removed');
  }
  const summary: SummaryAssessment = {
    found,
    text: summaryText,
    criteria,
    overall: clean(s.overall, 800),
    recommendations: cleanList(s.recommendations, 5, 300).filter(keep),
    suggestion,
    current: summaryText ? summaryStats(summaryText) : null,
    suggested: suggestion ? { ...summaryStats(suggestion), firstPerson: FIRST_PERSON.test(suggestion) } : null,
    limits: { ...SUMMARY_LIMITS },
  };

  /* Experience */
  const used = new Set<number>();
  const key = (v: string) => normalizeForMatch(v).replace(/[^\p{L}\p{N} ]/gu, '');
  const matchFact = (title: string, org: string) => {
    const t = key(title);
    const o = key(org);
    const i = ctx.facts.findIndex((f, n) => !used.has(n) && ((t && key(f.title) === t && (!o || !f.organization || key(f.organization) === o)) || (o && key(f.organization) === o && (!t || !f.title || key(f.title).includes(t) || t.includes(key(f.title))))));
    if (i >= 0) used.add(i);
    return i >= 0 ? ctx.facts[i] : null;
  };

  const entries: EntryResult[] = ai.experience.entries.flatMap(e => {
    const title = clean(e.title, 150);
    const organization = clean(e.organization, 150);
    if (!(title && inSource(title, source, 2)) && !(organization && inSource(organization, source, 2))) {
      checks.add('entry_removed');
      return [];
    }
    const fact = matchFact(title, organization);
    const bullets: BulletResult[] = e.bullets.flatMap(b => {
      const original = clean(stripBullet(b.original), 600);
      if (!inSource(original, source, 8)) {
        checks.add('bullet_removed');
        return [];
      }
      return [{
        original,
        parts: { P: b.P, R: b.R, A: b.A, Q: b.Q },
        issue: keep(b.issue) ? clean(b.issue, 400) : '',
        // v5: rewrites are the consolidated `recommended` bullets of the role, not one per original bullet.
        suggestion: null,
        improvement: null,
        characters: original.length,
        tooLong: bulletTooLong(original),
      }];
    }).slice(0, 15);
    // Recommended bullets: each must come from bullets that are really in the resume and add no numbers.
    const recommended: RecommendedBullet[] = e.recommended.flatMap(r => {
      const textOut = clean(stripBullet(r.text), 400);
      const basedOn = cleanList(r.basedOn.map(stripBullet), 8, 600).filter(b => inSource(b, source, 8));
      if (!textOut || basedOn.length === 0 || addsNumbers(textOut) || mentionsMoney(textOut) || !keep(textOut)) {
        checks.add('bullet_suggestion_removed');
        return [];
      }
      return [{ text: textOut, praq: { P: clean(r.P, 250), R: clean(r.R, 250), A: clean(r.A, 250), Q: clean(r.Q, 250) }, basedOn }];
    }).slice(0, 8);
    const originalCount = fact?.bulletCount ?? bullets.length;
    return [{
      title, organization, type: e.type, relevance: e.relevance, action: e.action, reason: keep(e.reason) ? clean(e.reason, 400) : '',
      repetitive: e.repetitive, hasImpact: e.hasImpact,
      start: fact?.start ?? null, end: fact?.end ?? null, months: fact?.months ?? null,
      bulletCount: fact?.bulletCount ?? null, longBullets: fact?.longBullets ?? null,
      bullets,
      recommendedCount: recommended.length ? Math.max(1, Math.min(Math.round(e.recommendedCount) || recommended.length, Math.max(originalCount, recommended.length))) : null,
      consolidation: keep(e.consolidation) ? clean(e.consolidation, 500) : '',
      recommended,
    }];
  }).slice(0, 15);

  const experience: ExperienceAssessment = {
    direction: clean(ai.experience.direction, 200),
    documentType: ai.experience.documentType,
    entries,
    plan: ai.experience.plan
      .map(p => ({ priority: p.priority, action: clean(p.action, 300) }))
      .filter(p => p.action && keep(p.action))
      .sort((a, b) => PRIORITY.indexOf(a.priority) - PRIORITY.indexOf(b.priority))
      .slice(0, 6),
    reductionIdeas: cleanList(ai.experience.reductionIdeas, 5, 300).filter(keep),
    totalMonths: ctx.totalMonths,
    bulletLimit: BULLET_LIMITS.maxCharacters,
  };

  /* Skills: listed and evidenced skills must be in the resume; suggestions are labelled as such, never claimed. */
  const seen = new Set<string>();
  const unique = (items: string[], grounded: boolean) => cleanList(items, 15, 80).filter(item => {
    const k = normalizeForMatch(item);
    if (!k || seen.has(k)) return false;
    if (grounded && !inSource(item, source, 2)) { checks.add('skill_removed'); return false; }
    seen.add(k);
    return true;
  });
  const categories: SkillCategory[] = ai.skills.categories.map(c => {
    const listed = unique(c.listed, true);
    const evidenced = unique(c.evidenced, true);
    return { name: clean(c.name, 80), listed, evidenced, suggested: unique(c.suggested, false).filter(x => !mentionsMoney(x)) };
  }).filter(c => c.name && (c.listed.length || c.evidenced.length || c.suggested.length)).slice(0, 8);
  const skills: SkillsAssessment = { categories, note: clean(ai.skills.note, 400) };

  const length: LengthAssessment = {
    pageCount: ctx.pageCount,
    pageSource: ctx.pageCount ? ctx.pageSource : null,
    status: lengthStatus(ctx.pageCount, ai.experience.documentType),
    documentType: ai.experience.documentType,
  };

  return { summary, experience, skills, length, checks: [...checks, ...(dateClaims ? ['date_claim_removed' as const] : [])] as WritingCheck[] };
}

/** Length of the report when the writing call failed: still useful from the page count alone. */
export function lengthOnly(pageCount: number | null, pageSource: PageSource | null): LengthAssessment {
  return { pageCount, pageSource: pageCount ? pageSource : null, status: lengthStatus(pageCount), documentType: 'standard' };
}
