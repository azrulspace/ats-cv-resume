/**
 * Resume writing standards: the single source of truth shared by the Resume Builder (summary meter,
 * ATS checks, Writing tips) and the AI analysis (v1.4.1). Change a rule here and both follow.
 *
 * The wording of each rule lives in the Writing tips (`src/lib/i18n/messages/guidance.ts`);
 * the keys below are the formula steps of those tips.
 */

/** Professional Summary formula (Writing tips → "Writing a strong summary"), in order. */
export const SUMMARY_CRITERIA = ['identity', 'scope', 'expertise', 'impact', 'leadership'] as const;
export type SummaryCriterion = (typeof SUMMARY_CRITERIA)[number];

/** Work Experience formula PRAQ (Writing tips → "Writing strong experience bullets"), in order. */
export const PRAQ_PARTS = ['P', 'R', 'A', 'Q'] as const;
export type PraqPart = (typeof PRAQ_PARTS)[number];

/**
 * Ideal summary length, as the Builder's summary meter shows it ("Aim for 2–4 sentences, about 40–90 words").
 * The Builder measures words and sentences and sets no character limit, so `maxCharacters` is null:
 * character counts are reported for information only and never judged.
 */
export const SUMMARY_LIMITS = {
  minWords: 40,
  maxWords: 90,
  minSentences: 2,
  maxSentences: 4,
  maxCharacters: null as number | null,
} as const;

/** Bullet rules of the Builder: the ATS check flags bullets over 200 characters; the tips say 3–5 bullets per role. */
export const BULLET_LIMITS = {
  maxCharacters: 200,
  minPerRole: 3,
  maxPerRole: 5,
} as const;

export type LengthStatus = 'empty' | 'within' | 'outside';

export interface TextStats {
  characters: number;
  words: number;
  sentences: number;
  status: LengthStatus;
}

export function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Sentences as the summary meter counts them: text between ., ! or ? followed by a space or the end. */
export function countSentences(text: string): number {
  return text.split(/[.!?]+(?:\s|$)/).filter(s => s.trim().length > 0).length;
}

/** Word, sentence and character counts of a summary, judged against SUMMARY_LIMITS (same rule as the summary meter). */
export function summaryStats(text: string): TextStats {
  const words = countWords(text);
  const sentences = countSentences(text);
  const L = SUMMARY_LIMITS;
  const status: LengthStatus = words === 0
    ? 'empty'
    : words < L.minWords || words > L.maxWords || sentences < L.minSentences || sentences > L.maxSentences ? 'outside' : 'within';
  return { characters: text.trim().length, words, sentences, status };
}

/** A bullet longer than the Builder's limit (same rule as the ATS check "long bullet"). */
export const bulletTooLong = (bullet: string) => bullet.trim().length > BULLET_LIMITS.maxCharacters;

/** Whether a role's bullet count is in the 3–5 range of the Writing tips. */
export function bulletCountStatus(count: number): 'none' | 'few' | 'within' | 'many' {
  if (count === 0) return 'none';
  if (count < BULLET_LIMITS.minPerRole) return 'few';
  if (count > BULLET_LIMITS.maxPerRole) return 'many';
  return 'within';
}
