import 'server-only';

/**
 * AI configuration, read on the server only. Names, never values, appear in docs and logs.
 *
 * GEMINI_API_KEY        Google Gemini Developer API key (server secret, never NEXT_PUBLIC_).
 * GEMINI_MODEL          Model id. Default: gemini-3.5-flash-lite (stable, lowest cost, Dec 2026).
 * GEMINI_FALLBACK_MODEL Model used when GEMINI_MODEL stays overloaded (503) or out of quota (429) after one
 *                       retry. Default: gemini-3.5-flash (slower, more reliable). "none" turns it off.
 * GEMINI_THINKING_LEVEL Optional: MINIMAL | LOW | MEDIUM | HIGH (model dependent; unset = model default).
 * GEMINI_PAID_TIER      "true" once billing is enabled on the Gemini project. The free (unpaid) tier
 *                       terms forbid personal information, so without this AI is off in production
 *                       and runs in test mode elsewhere (synthetic CVs only).
 * AI_FEATURES_ENABLED   "false" switches every AI feature off (kill switch).
 * AI_IMPORT_MONTHLY_LIMIT, AI_ANALYSIS_MONTHLY_LIMIT, AI_USER_DAILY_ATTEMPTS, AI_GLOBAL_DAILY_LIMIT
 *                       Fair-use limits (defaults 5, 3, 10, 200).
 * GEMINI_PRICE_INPUT_PER_M, GEMINI_PRICE_OUTPUT_PER_M
 *                       USD per 1M tokens for the cost estimate (defaults: published paid prices of
 *                       gemini-3.5-flash-lite, checked 2026-12-09: 0.30 / 2.50).
 */
export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

const int = (name: string, fallback: number, min = 0, max = 100_000) => {
  const n = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
};
const num = (name: string, fallback: number) => {
  const n = Number.parseFloat(process.env[name] ?? '');
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export type AiFeature = 'import' | 'analysis';

export type AiUnavailableReason = 'not_configured' | 'disabled' | 'unpaid_tier_production';

export interface AiPolicy {
  enabled: boolean;
  reason: AiUnavailableReason | null;
  /** Free tier outside production: show "test mode, use sample CVs only". */
  testMode: boolean;
}

export function aiPolicy(): AiPolicy {
  if (!process.env.GEMINI_API_KEY) return { enabled: false, reason: 'not_configured', testMode: false };
  if (process.env.AI_FEATURES_ENABLED === 'false') return { enabled: false, reason: 'disabled', testMode: false };
  const paid = process.env.GEMINI_PAID_TIER === 'true';
  const production = process.env.VERCEL_ENV === 'production';
  if (!paid && production) return { enabled: false, reason: 'unpaid_tier_production', testMode: false };
  return { enabled: true, reason: null, testMode: !paid };
}

export function aiModel(): string {
  const m = (process.env.GEMINI_MODEL ?? '').trim();
  return /^[a-z0-9][a-z0-9.\-]{2,80}$/i.test(m) ? m : DEFAULT_MODEL;
}

export const DEFAULT_FALLBACK_MODEL = 'gemini-3.5-flash';

/** Second model for overload/quota errors, or null when off or the same as the main model. */
export function aiFallbackModel(): string | null {
  const raw = (process.env.GEMINI_FALLBACK_MODEL ?? '').trim();
  if (/^(none|off|false)$/i.test(raw)) return null;
  const m = /^[a-z0-9][a-z0-9.\-]{2,80}$/i.test(raw) ? raw : DEFAULT_FALLBACK_MODEL;
  return m === aiModel() ? null : m;
}

export function thinkingLevel(): 'MINIMAL' | 'LOW' | 'MEDIUM' | 'HIGH' | null {
  const v = (process.env.GEMINI_THINKING_LEVEL ?? '').trim().toUpperCase();
  return v === 'MINIMAL' || v === 'LOW' || v === 'MEDIUM' || v === 'HIGH' ? v : null;
}

export function quotaLimits() {
  return {
    import: int('AI_IMPORT_MONTHLY_LIMIT', 5, 0, 1000),
    analysis: int('AI_ANALYSIS_MONTHLY_LIMIT', 3, 0, 1000),
    dailyAttempts: int('AI_USER_DAILY_ATTEMPTS', 10, 1, 1000),
    globalDaily: int('AI_GLOBAL_DAILY_LIMIT', 200, 1, 1_000_000),
  };
}

/** Estimated USD cost from token counts (thinking tokens are billed as output). */
export function estimateCostUsd(inputTokens: number, outputTokens: number): number {
  const cost = (inputTokens * num('GEMINI_PRICE_INPUT_PER_M', 0.3) + outputTokens * num('GEMINI_PRICE_OUTPUT_PER_M', 2.5)) / 1_000_000;
  return Math.round(cost * 1_000_000) / 1_000_000;
}
