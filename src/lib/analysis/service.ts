import 'server-only';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/types/database';
import { aiPolicy } from '@/lib/ai/config';
import { generateStructured, safeAiErrorInfo, usageFromError, type AiUsage } from '@/lib/ai/gemini';
import { finishAi, reserveAi } from '@/lib/ai/usage';
import { AiError } from '@/lib/ai/errors';
import { RUBRIC_VERSION, type ScoreSummary } from './rubric';
import { AiAnalysisSchema, StoredReportSchema, normalizeAnalysis, type AnalysisReport } from './schema';
import { ANALYSIS_PROMPT_VERSION, MAX_ANALYSIS_CHARS, analysisSystem, analysisUserText } from './prompt';
import { deleteUpload, resumeSource, uploadPath, uploadSource, type SourceText } from './source';
import { AnalysisError } from './errors';

type Db = SupabaseClient<Database>;

/** Below this many letters/digits there is not enough CV to assess. */
export const MIN_ANALYSIS_CHARS = 200;

const MISSING_TABLE = new Set(['PGRST205', '42P01']);

export const StartAnalysisSchema = z.object({
  requestId: z.uuid(),
  language: z.enum(['en', 'id']),
  consent: z.literal(true, { error: 'consent_required' }),
  source: z.discriminatedUnion('type', [
    z.object({ type: z.literal('resume'), resumeId: z.uuid() }),
    z.object({ type: z.literal('upload'), fileType: z.enum(['pdf', 'docx']), fileName: z.string().min(1).max(255) }),
  ]),
});
export type StartAnalysis = z.infer<typeof StartAnalysisSchema>;

export interface AnalysisSummary {
  id: string;
  createdAt: string;
  sourceType: 'resume' | 'upload';
  sourceLabel: string;
  resumeId: string | null;
  language: 'en' | 'id';
  overallScore: number | null;
  coverage: number;
}

export interface AnalysisRecord extends AnalysisSummary {
  rubricVersion: string;
  promptVersion: string;
  model: string;
  report: AnalysisReport;
}

type Row = Database['public']['Tables']['resume_analyses']['Row'];

function toSummary(r: Pick<Row, 'id' | 'created_at' | 'source_type' | 'source_label' | 'resume_id' | 'language' | 'overall_score' | 'coverage'>): AnalysisSummary {
  return {
    id: r.id, createdAt: r.created_at, sourceType: r.source_type as 'resume' | 'upload', sourceLabel: r.source_label,
    resumeId: r.resume_id, language: r.language === 'id' ? 'id' : 'en', overallScore: r.overall_score, coverage: r.coverage,
  };
}

/** Saved reports, newest first (RLS: own rows only). Returns null when the table doesn't exist yet. */
export async function listAnalyses(db: Db): Promise<AnalysisSummary[] | null> {
  const { data, error } = await db.from('resume_analyses')
    .select('id, created_at, source_type, source_label, resume_id, language, overall_score, coverage')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    if (!MISSING_TABLE.has(error.code)) console.error('[analysis] list failed:', error.code);
    return null;
  }
  return (data ?? []).map(toSummary);
}

/** One saved report. Reading never calls the AI or touches the quota. */
export async function getAnalysis(db: Db, id: string): Promise<AnalysisRecord | null> {
  const { data, error } = await db.from('resume_analyses').select('*').eq('id', id).maybeSingle();
  if (error || !data) return null;
  const report = StoredReportSchema.safeParse(data.report);
  if (!report.success) {
    console.error('[analysis] stored report has an unexpected shape');
    return null;
  }
  return { ...toSummary(data), rubricVersion: data.rubric_version, promptVersion: data.prompt_version, model: data.model, report: report.data };
}

export async function deleteAnalysis(db: Db, id: string): Promise<boolean> {
  const { data, error } = await db.from('resume_analyses').delete().eq('id', id).select('id');
  return !error && (data ?? []).length === 1;
}

async function existingFor(db: Db, requestId: string): Promise<string | null> {
  const { data } = await db.from('resume_analyses').select('id').eq('request_id', requestId).maybeSingle();
  return data?.id ?? null;
}

const RESERVE_ERRORS = { busy: 'busy', quota_exceeded: 'quota_exceeded', daily_limit: 'daily_limit', global_limit: 'global_limit', not_set_up: 'not_set_up' } as const;

/**
 * Runs one analysis end to end and returns the saved report's id.
 * Order: read the source (an upload is deleted right after reading) → reserve quota → AI →
 * validate and score in code → save the report → commit the quota. If the commit fails
 * the report is deleted, so AI output is never kept without being counted.
 */
export async function runAnalysis(db: Db, userId: string, input: StartAnalysis): Promise<{ id: string; duplicate: boolean }> {
  const upload = input.source.type === 'upload' ? uploadPath(userId, input.requestId, input.source.fileType) : null;
  const state = { uploadRead: false };
  try {
    return await analyze(db, userId, input, upload, state);
  } finally {
    // Stopped before the file was read (AI off, missing table, duplicate): still delete the upload.
    if (upload && !state.uploadRead && !(await deleteUpload(db, upload))) console.error('[analysis] uploaded file not deleted');
  }
}

async function analyze(
  db: Db, userId: string, input: StartAnalysis, upload: string | null, state: { uploadRead: boolean },
): Promise<{ id: string; duplicate: boolean }> {
  const policy = aiPolicy();
  if (!policy.enabled) throw new AnalysisError('ai_unavailable');

  // Same request again (double click, retry after a lost response): return the saved report.
  // Not a HEAD request: on a missing table that returns no error code to recognize.
  const { error: tableError } = await db.from('resume_analyses').select('id').limit(1);
  if (tableError && MISSING_TABLE.has(tableError.code)) throw new AnalysisError('not_set_up');
  const existing = await existingFor(db, input.requestId);
  if (existing) return { id: existing, duplicate: true };

  let source: SourceText;
  if (input.source.type === 'resume') {
    source = await resumeSource(db, input.source.resumeId);
  } else {
    state.uploadRead = true; // uploadSource deletes (and verifies) the file itself, whatever happens
    source = await uploadSource(db, upload as string, input.source.fileType, input.source.fileName);
  }

  if (source.text.replace(/[^\p{L}\p{N}]/gu, '').length < MIN_ANALYSIS_CHARS) throw new AnalysisError('too_short');
  const truncated = source.text.length > MAX_ANALYSIS_CHARS;
  const text = source.text.slice(0, MAX_ANALYSIS_CHARS);

  const reservation = await reserveAi(db, 'analysis', input.requestId);
  if (reservation.status === 'duplicate') {
    const saved = await existingFor(db, input.requestId);
    if (saved) return { id: saved, duplicate: true };
    throw new AnalysisError('busy');
  }
  if (reservation.status !== 'reserved' || !reservation.id) throw new AnalysisError(RESERVE_ERRORS[reservation.status as keyof typeof RESERVE_ERRORS] ?? 'internal');

  let usage: AiUsage | null = null;
  let normalized: { report: AnalysisReport; scores: ScoreSummary };
  try {
    const result = await generateStructured({
      feature: 'analysis',
      system: analysisSystem(input.language),
      userText: analysisUserText(text, { kind: source.kind, pageCount: source.pageCount, truncated, fileName: input.source.type === 'upload' ? source.label : undefined }),
      schema: AiAnalysisSchema,
      timeoutMs: 120_000,
      // All attempts (retry, fallback model) must fit in the route's 300 s limit.
      budgetMs: 270_000,
      maxOutputTokens: 16_000,
    });
    usage = result.usage;
    normalized = normalizeAnalysis(result.data, text);
    if (truncated) normalized.report.checks.push('text_truncated');
  } catch (e) {
    console.error('[analysis] AI step failed:', safeAiErrorInfo(e));
    await finishAi(db, reservation.id, 'failed', usageFromError(e) ?? usage, e instanceof AiError ? e.code : 'internal');
    throw new AnalysisError('ai_failed');
  }

  const { report, scores } = normalized;
  const { data: saved, error } = await db.from('resume_analyses').insert({
    user_id: userId,
    request_id: input.requestId,
    resume_id: source.resumeId,
    source_type: input.source.type,
    source_label: source.label,
    language: input.language,
    rubric_version: RUBRIC_VERSION,
    prompt_version: ANALYSIS_PROMPT_VERSION,
    model: usage?.model ?? 'unknown',
    overall_score: scores.overall,
    coverage: scores.coverage,
    category_scores: scores.categories as unknown as Json,
    report: report as unknown as Json,
  }).select('id').single();
  if (error || !saved) {
    console.error('[analysis] save failed:', error?.code ?? 'no row');
    await finishAi(db, reservation.id, 'failed', usage, 'save_failed');
    throw new AnalysisError('save_failed');
  }

  if (!(await finishAi(db, reservation.id, 'succeeded', usage))) {
    // The reservation expired or was closed elsewhere: don't keep uncounted AI output.
    await db.from('resume_analyses').delete().eq('id', saved.id);
    throw new AnalysisError('ai_failed');
  }
  return { id: saved.id, duplicate: false };
}
