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
 * Summary length guidance (HR-oriented, a guideline rather than a rule), shown by the Builder's summary
 * meter and used by the analysis. Characters include spaces:
 * - under 250: probably too short to say enough;
 * - 250–299 and 501–600: a contextual suggestion, not a failure;
 * - 300–500: the recommended range;
 * - over 600: probably too long, make it more concise.
 * Sentences and words are shown for context (the Writing tips still say two to four sentences).
 */
export const SUMMARY_LIMITS = {
  tooShortBelow: 250,
  minCharacters: 300,
  maxCharacters: 500,
  tooLongAbove: 600,
  minSentences: 2,
  maxSentences: 4,
} as const;

/** Bullet rules of the Builder: the ATS check flags bullets over 200 characters; the tips say 3–5 bullets per role. */
export const BULLET_LIMITS = {
  maxCharacters: 200,
  minPerRole: 3,
  maxPerRole: 5,
} as const;

/** `within`/`outside` are the 1.4.1 word-based statuses, still read from older reports. */
export type LengthStatus = 'empty' | 'too_short' | 'short' | 'ideal' | 'long' | 'too_long' | 'within' | 'outside';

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

/** Characters (with spaces) judged against SUMMARY_LIMITS. */
export function summaryLengthStatus(characters: number): LengthStatus {
  const L = SUMMARY_LIMITS;
  if (characters === 0) return 'empty';
  if (characters < L.tooShortBelow) return 'too_short';
  if (characters < L.minCharacters) return 'short';
  if (characters <= L.maxCharacters) return 'ideal';
  if (characters <= L.tooLongAbove) return 'long';
  return 'too_long';
}

/** Character, word and sentence counts of a summary, judged by characters (same rule as the summary meter). */
export function summaryStats(text: string): TextStats {
  const trimmed = text.trim();
  const characters = trimmed.length;
  return { characters, words: countWords(trimmed), sentences: countSentences(trimmed), status: summaryLengthStatus(characters) };
}

/** Statuses that deserve a warning colour. */
export const isLengthWarning = (s: LengthStatus) => s === 'too_short' || s === 'too_long' || s === 'outside';

/** A bullet longer than the Builder's limit (same rule as the ATS check "long bullet"). */
export const bulletTooLong = (bullet: string) => bullet.trim().length > BULLET_LIMITS.maxCharacters;

/** Whether a role's bullet count is in the 3–5 range of the Writing tips. */
export function bulletCountStatus(count: number): 'none' | 'few' | 'within' | 'many' {
  if (count === 0) return 'none';
  if (count < BULLET_LIMITS.minPerRole) return 'few';
  if (count > BULLET_LIMITS.maxPerRole) return 'many';
  return 'within';
}
