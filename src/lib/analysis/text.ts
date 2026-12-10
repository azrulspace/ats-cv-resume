/**
 * Text helpers for checking model output against the resume (shared by the main analysis and the
 * v1.4.1 writing assessment). Pure functions.
 */
// Control characters (except tab/newline) and zero-width/bidi characters are removed from model text.
const UNSAFE_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g;

export function clean(s: string, max: number): string {
  return s.replace(UNSAFE_CHARS, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
}
/** Lowercase, whitespace-collapsed text for "does this appear in the CV" checks. */
export function normalizeForMatch(s: string): string {
  return s.toLowerCase().replace(/[‐-―]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
}

/** Numbers in a text, ignoring placeholders in square brackets ("[X%]", "[number]"). */
export function numbersIn(s: string): string[] {
  return (s.replace(/\[[^\]]*\]/g, ' ').match(/\d+(?:[.,]\d+)?/g) ?? []).map(n => n.replace(',', '.'));
}

/** Salary or pay figures (the app never shows AI-made compensation numbers; benchmarks come from data). */
const MONEY = /(?:\b(?:rp|idr|usd|gbp|eur|sgd|myr|rm)\.?\s?\d|[$£€]\s?\d|\d[\d.,]*\s?(?:rupiah|idr|usd|gbp|sgd|myr|ringgit|dollars?|pounds?|euros?)\b)/i;
const PAY_WORD = /\b(?:salary|salaries|wage|gaji|upah|compensation|kompensasi)\b/i;
export const mentionsMoney = (s: string) => MONEY.test(s) || (PAY_WORD.test(s) && /\d/.test(s));

