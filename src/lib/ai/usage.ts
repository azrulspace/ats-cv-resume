import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { quotaLimits, type AiFeature } from './config';
import type { AiUsage } from './gemini';

/**
 * Fair-use quota on top of the ai_usage ledger (migration v1.3.2).
 * reserve → call the provider → finish. Writes happen only through the database functions,
 * which run the checks atomically; the limits come from server configuration.
 */
type Db = SupabaseClient<Database>;

export type ReserveStatus =
  | 'reserved' | 'duplicate' | 'busy' | 'quota_exceeded' | 'daily_limit' | 'global_limit' | 'not_set_up';

export interface Reservation {
  status: ReserveStatus;
  id: string | null;
  /** For duplicates: the existing row's state. */
  state: string | null;
  used: number;
  limit: number;
  resetsAt: string | null;
}

/** Database errors meaning the v1.3.2 migration hasn't been applied. */
const MISSING = new Set(['PGRST202', 'PGRST205', '42883', '42P01']);

export function monthlyLimit(feature: AiFeature): number {
  return quotaLimits()[feature];
}

export async function reserveAi(db: Db, feature: AiFeature, requestKey: string): Promise<Reservation> {
  const limits = quotaLimits();
  const { data, error } = await db.rpc('reserve_ai_usage', {
    p_feature: feature,
    p_request_key: requestKey,
    p_monthly_limit: limits[feature],
    p_daily_attempt_limit: limits.dailyAttempts,
    p_global_daily_limit: limits.globalDaily,
  });
  if (error || !data) {
    console.error('[ai] reserve failed:', error?.code ?? 'no data');
    return { status: 'not_set_up', id: null, state: null, used: 0, limit: limits[feature], resetsAt: null };
  }
  const r = data as { status: ReserveStatus; id?: string; state?: string; used?: number; limit?: number; resets_at?: string };
  return {
    status: r.status, id: r.id ?? null, state: r.state ?? null,
    used: r.used ?? 0, limit: r.limit ?? limits[feature], resetsAt: r.resets_at ?? null,
  };
}

/** Closes a reservation. Returns false when it was already closed (or isn't the user's). */
export async function finishAi(
  db: Db, id: string, outcome: 'succeeded' | 'failed' | 'released', usage: AiUsage | null, errorCode: string | null = null,
): Promise<boolean> {
  const { data, error } = await db.rpc('finish_ai_usage', {
    p_id: id,
    p_outcome: outcome,
    p_model: usage?.model ?? null,
    p_input_tokens: usage?.inputTokens ?? 0,
    p_output_tokens: usage?.outputTokens ?? 0,
    p_latency_ms: usage?.latencyMs ?? 0,
    p_cost_usd: usage?.costUsd ?? 0,
    p_error_code: errorCode,
  });
  if (error) console.error('[ai] finish failed:', error.code);
  return !error && data === true;
}

export interface QuotaStatus {
  used: number;
  limit: number;
  remaining: number;
  resetsAt: string;
  setUp: boolean;
}

/** Successful uses this calendar month (UTC), read through RLS (own rows only). */
export async function quotaStatus(db: Db, userId: string, feature: AiFeature): Promise<QuotaStatus> {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const resetsAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
  const limit = monthlyLimit(feature);
  // count without head: a HEAD request on a missing table returns no error code to recognize.
  const { count, error } = await db.from('ai_usage').select('id', { count: 'exact' }).limit(1)
    .eq('user_id', userId).eq('feature', feature).eq('status', 'succeeded').gte('created_at', monthStart.toISOString());
  if (error) return { used: 0, limit, remaining: limit, resetsAt, setUp: !MISSING.has(error.code) };
  const used = count ?? 0;
  return { used, limit, remaining: Math.max(0, limit - used), resetsAt, setUp: true };
}
