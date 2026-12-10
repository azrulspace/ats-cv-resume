import 'server-only';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/types/database';
import { aiPolicy } from '@/lib/ai/config';
import { generateStructured, safeAiErrorInfo, usageFromError, type AiUsage } from '@/lib/ai/gemini';
import { finishAi, reserveAi } from '@/lib/ai/usage';
import { AiError } from '@/lib/ai/errors';
import { RUBRIC_VERSION, type ScoreSummary } from './rubric';
import { AiAnalysisSchema, StoredReportSchema, normalizeAnalysis, type AnalysisReport, type ReportCheck } from './schema';
import { ANALYSIS_PROMPT_VERSION, MAX_ANALYSIS_CHARS, analysisSystem, analysisUserText, writingSystem } from './prompt';
import { deleteUpload, resumeSource, uploadPath, uploadSource, type SourceText } from './source';
import { AnalysisError } from './errors';
import { AiWritingSchema, lengthOnly, normalizeWriting, type AiWriting } from './writing';
import { experienceFacts, futureDates, totalExperienceMonths } from './facts';
import { contentHash } from './resumeText';
import { BULLET_LIMITS, SUMMARY_LIMITS } from '@/lib/writing/standards';
import { EXPERIENCE_GUIDE, SUMMARY_GUIDE } from '@/lib/guidance';
import { createResumeWithSections } from '@/lib/resumes/create';
import { importedTitle, mapToSections } from '@/lib/import/mapToSections';
import { isEmptyExtraction } from '@/lib/import/normalize';
import type { AnalysisStage } from './stages';

type Db = SupabaseClient<Database>;

/** Below this many letters/digits there is not enough CV to assess. */
export const MIN_ANALYSIS_CHARS = 200;

const MISSING_TABLE = new Set(['PGRST205', '42P01']);
/** PostgREST / Postgres: a column the database doesn't have yet (v1.4.1 migration not applied). */
const MISSING_COLUMN = new Set(['PGRST204', '42703']);

export const StartAnalysisSchema = z.object({
  requestId: z.uuid(),
  language: z.enum(['en', 'id']),
  consent: z.literal(true, { error: 'consent_required' }),
  source: z.discriminatedUnion('type', [
    // pageCount: pages in the builder's live preview, sent when the analysis starts from the builder.
    z.object({ type: z.literal('resume'), resumeId: z.uuid(), pageCount: z.number().int().min(1).max(50).optional() }),
    // saveToLibrary: the user chose to keep this resume in the Resume Library (v1.4.1).
    z.object({ type: z.literal('upload'), fileType: z.enum(['pdf', 'docx']), fileName: z.string().min(1).max(255), saveToLibrary: z.boolean().optional() }),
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
  /** v1.4.1: fingerprint of the analyzed text, and the resume's last change at that time (null on older reports). */
  contentHash: string | null;
  resumeUpdatedAt: string | null;
}

export interface RunResult {
  id: string;
  duplicate: boolean;
  /** Set when the upload was saved to the Resume Library (new or an existing copy of the same text). */
  resumeId: string | null;
}

/** Thrown after an upload was saved to the library but the analysis failed: the user can analyze the saved resume. */
export class AnalysisFailedAfterSave extends AnalysisError {
  constructor(code: AnalysisError['code'], public resumeId: string) { super(code); }
}

type Row = Database['public']['Tables']['resume_analyses']['Row'];

function toSummary(r: Pick<Row, 'id' | 'created_at' | 'source_type' | 'source_label' | 'resume_id' | 'language' | 'overall_score' | 'coverage'>): AnalysisSummary {
  return {
    id: r.id, createdAt: r.created_at, sourceType: r.source_type as 'resume' | 'upload', sourceLabel: r.source_label,
    resumeId: r.resume_id, language: r.language === 'id' ? 'id' : 'en', overallScore: r.overall_score, coverage: r.coverage,
  };
}

/** Saved reports, newest first (RLS: own rows only), optionally of one resume. Returns null when the table doesn't exist yet. */
export async function listAnalyses(db: Db, opts: { resumeId?: string; limit?: number } = {}): Promise<AnalysisSummary[] | null> {
  let query = db.from('resume_analyses')
    .select('id, created_at, source_type, source_label, resume_id, language, overall_score, coverage');
  if (opts.resumeId) query = query.eq('resume_id', opts.resumeId);
  const { data, error } = await query
    .order('created_at', { ascending: false })
    .limit(opts.limit ?? 50);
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
  const v141 = data as { content_hash?: string | null; resume_updated_at?: string | null };
  return {
    ...toSummary(data), rubricVersion: data.rubric_version, promptVersion: data.prompt_version, model: data.model, report: report.data,
    contentHash: v141.content_hash ?? null, resumeUpdatedAt: v141.resume_updated_at ?? null,
  };
}

/** The newest report of one resume (for the builder's report panel). */
export async function latestForResume(db: Db, resumeId: string): Promise<AnalysisRecord | null> {
  const list = await listAnalyses(db, { resumeId, limit: 1 });
  return list?.[0] ? getAnalysis(db, list[0].id) : null;
}

export type Freshness = 'current' | 'outdated' | 'unknown';

/**
 * Whether a report still describes its resume. Exact for v1.4.1 reports (the analyzed text's
 * fingerprint against the current text's); older reports fall back to "edited after the report".
 * Upload reports without a saved resume are 'unknown' (there is nothing to compare).
 */
export async function reportFreshness(db: Db, record: Pick<AnalysisRecord, 'resumeId' | 'contentHash' | 'createdAt'>): Promise<Freshness> {
  if (!record.resumeId) return 'unknown';
  try {
    const current = await resumeSource(db, record.resumeId);
    if (record.contentHash) return (await contentHash(current.text.slice(0, MAX_ANALYSIS_CHARS))) === record.contentHash ? 'current' : 'outdated';
    return current.resumeUpdatedAt && Date.parse(current.resumeUpdatedAt) > Date.parse(record.createdAt) ? 'outdated' : 'unknown';
  } catch {
    return 'unknown';
  }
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
 * Order: read the source (an upload is deleted right after reading) → facts in code → reserve quota →
 * (save the upload to the library if asked) → two AI calls in parallel (main report; summary and
 * experience writing) → validate and score in code → save the report → commit the quota. If the
 * commit fails the report is deleted, so AI output is never kept without being counted.
 * `onStage` reports each real step as it starts and ends (for the progress view).
 */
export async function runAnalysis(
  db: Db, userId: string, input: StartAnalysis, onStage: (stage: AnalysisStage, status: 'active' | 'done') => void = () => {},
): Promise<RunResult> {
  const upload = input.source.type === 'upload' ? uploadPath(userId, input.requestId, input.source.fileType) : null;
  const state = { uploadRead: false };
  try {
    return await analyze(db, userId, input, upload, state, onStage);
  } finally {
    // Stopped before the file was read (AI off, missing table, duplicate): still delete the upload.
    if (upload && !state.uploadRead && !(await deleteUpload(db, upload))) console.error('[analysis] uploaded file not deleted');
  }
}

function sumUsage(a: AiUsage | null, b: AiUsage | null): AiUsage | null {
  if (!a) return b;
  if (!b) return a;
  return {
    model: a.model, inputTokens: a.inputTokens + b.inputTokens, outputTokens: a.outputTokens + b.outputTokens,
    latencyMs: Math.max(a.latencyMs, b.latencyMs), costUsd: Math.round((a.costUsd + b.costUsd) * 1e6) / 1e6,
  };
}

/**
 * Saves an uploaded resume to the Resume Library with the rule-based reading (no extra AI call).
 * The same text saved before (and still in the library) is reused, so analyzing a file twice
 * doesn't create duplicates. The original file is never kept (privacy policy).
 */
async function saveToLibrary(db: Db, source: SourceText, hash: string, language: 'en' | 'id', fileName: string): Promise<string | null> {
  const { data: previous } = await db.from('resume_analyses')
    .select('resume_id').eq('content_hash', hash).eq('source_type', 'upload').not('resume_id', 'is', null).limit(1);
  const previousId = (previous as { resume_id: string | null }[] | null)?.[0]?.resume_id;
  if (previousId) {
    const { data: still } = await db.from('resumes').select('id').eq('id', previousId).maybeSingle();
    if (still) return previousId;
  }
  const extraction = source.extraction;
  if (!extraction || isEmptyExtraction(extraction)) return null;
  const created = await createResumeWithSections(db, importedTitle(extraction, fileName), mapToSections(extraction, language), language);
  if ('error' in created) {
    console.error('[analysis] library save failed');
    return null;
  }
  return created.id;
}

async function analyze(
  db: Db, userId: string, input: StartAnalysis, upload: string | null, state: { uploadRead: boolean },
  onStage: (stage: AnalysisStage, status: 'active' | 'done') => void,
): Promise<RunResult> {
  onStage('validating', 'active');
  const policy = aiPolicy();
  if (!policy.enabled) throw new AnalysisError('ai_unavailable');

  // Same request again (double click, retry after a lost response): return the saved report.
  // Not a HEAD request: on a missing table that returns no error code to recognize.
  const { error: tableError } = await db.from('resume_analyses').select('id').limit(1);
  if (tableError && MISSING_TABLE.has(tableError.code)) throw new AnalysisError('not_set_up');
  const existing = await existingFor(db, input.requestId);
  if (existing) return { id: existing, duplicate: true, resumeId: null };
  onStage('validating', 'done');

  onStage('extracting', 'active');
  let source: SourceText;
  if (input.source.type === 'resume') {
    source = await resumeSource(db, input.source.resumeId);
    if (input.source.pageCount) { source.pageCount = input.source.pageCount; source.pageSource = 'builder_preview'; }
  } else {
    state.uploadRead = true; // uploadSource deletes (and verifies) the file itself, whatever happens
    source = await uploadSource(db, upload as string, input.source.fileType, input.source.fileName);
  }
  if (source.text.replace(/[^\p{L}\p{N}]/gu, '').length < MIN_ANALYSIS_CHARS) throw new AnalysisError('too_short');
  onStage('extracting', 'done');

  onStage('structure', 'active');
  const truncated = source.text.length > MAX_ANALYSIS_CHARS;
  const text = source.text.slice(0, MAX_ANALYSIS_CHARS);
  const hash = await contentHash(text);
  const facts = experienceFacts(source.experience);
  const totalMonths = totalExperienceMonths(facts);
  const now = new Date();
  const future = futureDates(text, now);
  onStage('structure', 'done');

  const reservation = await reserveAi(db, 'analysis', input.requestId);
  if (reservation.status === 'duplicate') {
    const saved = await existingFor(db, input.requestId);
    if (saved) return { id: saved, duplicate: true, resumeId: null };
    throw new AnalysisError('busy');
  }
  if (reservation.status !== 'reserved' || !reservation.id) throw new AnalysisError(RESERVE_ERRORS[reservation.status as keyof typeof RESERVE_ERRORS] ?? 'internal');

  let resumeId = source.resumeId;
  if (input.source.type === 'upload' && input.source.saveToLibrary) {
    onStage('library', 'active');
    resumeId = await saveToLibrary(db, source, hash, input.language, input.source.fileName);
    onStage('library', 'done');
  }
  const savedUpload = input.source.type === 'upload' && resumeId ? resumeId : null;
  const fail = (code: AnalysisError['code']) => (savedUpload ? new AnalysisFailedAfterSave(code, savedUpload) : new AnalysisError(code));

  const userText = analysisUserText(text, {
    kind: source.kind, pageCount: source.pageCount, truncated, fileName: input.source.type === 'upload' ? source.label : undefined,
    futureDates: future, today: now.toISOString().slice(0, 10),
  });
  onStage('writing', 'active');
  onStage('scoring', 'active');
  // Both calls get the same text once; the second one can fail without failing the analysis.
  const mainCall = generateStructured({
    feature: 'analysis', system: analysisSystem(input.language), userText, schema: AiAnalysisSchema,
    timeoutMs: 120_000, budgetMs: 270_000, maxOutputTokens: 16_000,
  }).then(r => { onStage('scoring', 'done'); return r; });
  const writingCall = generateStructured({
    feature: 'analysis',
    system: writingSystem(input.language, { summary: SUMMARY_GUIDE, experience: EXPERIENCE_GUIDE }, {
      ...SUMMARY_LIMITS, bulletMaxChars: BULLET_LIMITS.maxCharacters, minBullets: BULLET_LIMITS.minPerRole, maxBullets: BULLET_LIMITS.maxPerRole,
    }),
    userText, schema: AiWritingSchema, timeoutMs: 120_000, budgetMs: 270_000, maxOutputTokens: 16_000,
  }).then(r => { onStage('writing', 'done'); return r; });
  const [main, writing] = await Promise.allSettled([mainCall, writingCall]);
  const writingUsage = writing.status === 'fulfilled' ? writing.value.usage : usageFromError(writing.reason);

  let usage: AiUsage | null = null;
  let normalized: { report: AnalysisReport; scores: ScoreSummary };
  try {
    if (main.status === 'rejected') throw main.reason;
    usage = sumUsage(main.value.usage, writingUsage);
    onStage('salary', 'active');
    normalized = normalizeAnalysis(main.value.data, text, { totalMonths, futureDates: future });
    onStage('salary', 'done');
    onStage('report', 'active');
    if (truncated) normalized.report.checks.push('text_truncated');
    const pageCount = source.pageCount ?? null;
    const pageSource = source.pageSource ?? null;
    if (writing.status === 'fulfilled') {
      const w = normalizeWriting(writing.value.data as AiWriting, {
        sourceText: text, knownSummary: source.kind === 'ordalincv' ? source.summary ?? '' : null,
        facts, totalMonths, pageCount, pageSource, futureDates: future,
      });
      Object.assign(normalized.report, { summary: w.summary, experience: w.experience, length: w.length });
      normalized.report.checks.push(...(w.checks as ReportCheck[]));
    } else {
      console.error('[analysis] writing step failed:', safeAiErrorInfo(writing.reason));
      Object.assign(normalized.report, { summary: null, experience: null, length: lengthOnly(pageCount, pageSource) });
      normalized.report.checks.push('writing_unavailable');
    }
    onStage('report', 'done');
  } catch (e) {
    console.error('[analysis] AI step failed:', safeAiErrorInfo(e));
    await finishAi(db, reservation.id, 'failed', sumUsage(usageFromError(e) ?? usage, writingUsage), e instanceof AiError ? e.code : 'internal');
    throw fail('ai_failed');
  }

  onStage('saving', 'active');
  const { report, scores } = normalized;
  const row = {
    user_id: userId,
    request_id: input.requestId,
    resume_id: resumeId,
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
  };
  let { data: saved, error } = await db.from('resume_analyses')
    .insert({ ...row, content_hash: hash, resume_updated_at: source.resumeUpdatedAt ?? null })
    .select('id').single();
  if (error && MISSING_COLUMN.has(error.code)) {
    // Database without the v1.4.1 columns: save the report without its version fingerprint.
    ({ data: saved, error } = await db.from('resume_analyses').insert(row).select('id').single());
  }
  if (error || !saved) {
    console.error('[analysis] save failed:', error?.code ?? 'no row');
    await finishAi(db, reservation.id, 'failed', usage, 'save_failed');
    throw fail('save_failed');
  }

  if (!(await finishAi(db, reservation.id, 'succeeded', usage))) {
    // The reservation expired or was closed elsewhere: don't keep uncounted AI output.
    await db.from('resume_analyses').delete().eq('id', saved.id);
    throw fail('ai_failed');
  }
  onStage('saving', 'done');
  return { id: saved.id, duplicate: false, resumeId: savedUpload };
}
