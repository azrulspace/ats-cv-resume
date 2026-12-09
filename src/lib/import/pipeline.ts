import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, ImportJobStatus, Json } from '@/types/database';
import { createResumeWithSections, ensureProfile } from '@/lib/resumes/create';
import {
  BUCKET, ERROR_MESSAGES, ImportError, MAX_FILE_BYTES, MAX_IMPORTS_PER_HOUR, REVIEW_STALE_MINUTES, STALE_JOB_MINUTES,
  sniffType, typeFromName, type ImportErrorCode, type ImportWarning, type ImportWarningCode,
} from './limits';
import { parseDocx, parsePdf } from './parsers';
import { heuristicExtract } from './heuristic';
import { groundExtraction, isEmptyExtraction, normalizeExtraction } from './normalize';
import { mapToSections, importedTitle } from './mapToSections';
import { getAiExtractor, getOcrProvider, safeErrorInfo, type UncertainField } from './providers';
import { ExtractedResumeSchema, type ExtractedResume } from './schema';
import { finishAi, reserveAi, type ReserveStatus } from '@/lib/ai/usage';
import { usageFromError, type AiUsage } from '@/lib/ai/gemini';
import { AiError } from '@/lib/ai/errors';
import { z } from 'zod';
import type { ResumeLanguage } from '@/lib/i18n/document';

/**
 * Import pipeline. Each call to advanceImport() runs the next step of one job and
 * stores the real status in import_jobs, so the UI shows what the server is doing.
 * Steps are short (D6) and resumable: a job that stops progressing is failed and
 * its file deleted by sweepOwnJobs() or the scheduled sweeper (supabase/functions/import-sweeper).
 *
 * Everything runs with the signed-in user's session: RLS limits every query and
 * storage call to the user's own jobs and folder.
 */
type Db = SupabaseClient<Database>;
type JobRow = Database['public']['Tables']['import_jobs']['Row'];

/** How the result was read, shown in the review step. */
export interface ReviewMeta {
  reader: 'ai' | 'rules';
  /** Values the AI returned that weren't found in the file (removed, never shown as facts). */
  removed: number;
  /** Values the AI placed but flagged as unsure (e.g. "experience[1].company"). */
  uncertain: UncertainField[];
  /** Fields the user changed in the review step (user-provided, not extracted). */
  edited: string[];
  /** Language of the new resume's headings and dates, chosen by the user (v1.3.3). */
  language?: ResumeLanguage;
}

interface StoredResult {
  extraction: ExtractedResume;
  review: ReviewMeta;
  /** OCR tokens, added to the extraction's usage row. */
  ocrUsage?: AiUsage | null;
}

const ReviewMetaSchema = z.object({
  reader: z.enum(['ai', 'rules']),
  removed: z.number(),
  uncertain: z.array(z.object({ field: z.string(), reason: z.string() })),
  edited: z.array(z.string()),
  language: z.enum(['en', 'id']).optional(),
});

/** Reads job.result: the v1.3.2 shape, or the older plain extraction. */
function readResult(json: unknown): StoredResult | null {
  const wrapped = z.object({ extraction: ExtractedResumeSchema, review: ReviewMetaSchema }).safeParse(json);
  if (wrapped.success) return wrapped.data;
  const plain = ExtractedResumeSchema.safeParse(json);
  return plain.success ? { extraction: plain.data, review: { reader: 'rules', removed: 0, uncertain: [], edited: [] } } : null;
}

export interface PublicJob {
  id: string;
  status: ImportJobStatus;
  fileName: string;
  filePath: string | null;
  resumeId: string | null;
  usedAi: boolean;
  usedOcr: boolean;
  aiConsent: boolean;
  pageCount: number | null;
  warnings: (ImportWarning | string)[];
  error: { code: string; message: string } | null;
  fileDeleted: boolean;
  /** Only while the job waits for the user's review. */
  review: { data: ExtractedResume; meta: ReviewMeta } | null;
}

export function publicJob(row: JobRow): PublicJob {
  return {
    id: row.id,
    status: row.status,
    fileName: row.file_name,
    filePath: row.status === 'awaiting_upload' ? row.file_path : null,
    resumeId: row.resume_id,
    usedAi: row.used_ai,
    usedOcr: row.used_ocr,
    aiConsent: row.ai_consent,
    pageCount: row.page_count,
    warnings: Array.isArray(row.warnings) ? (row.warnings as unknown as (ImportWarning | string)[]) : [],
    error: row.error_code ? { code: row.error_code, message: row.error_message ?? '' } : null,
    fileDeleted: !!row.file_deleted_at,
    review: row.status === 'review' ? toReview(row.result) : null,
  };
}

function toReview(json: unknown): PublicJob['review'] {
  const r = readResult(json);
  return r ? { data: r.extraction, meta: r.review } : null;
}

const TERMINAL: ImportJobStatus[] = ['completed', 'failed'];
/** Statuses the server doesn't advance on its own. */
const WAITING: ImportJobStatus[] = [...TERMINAL, 'review'];
/** Postgres check_violation: the database doesn't know the 'review' status yet (migration not applied). */
const CHECK_VIOLATION = '23514';
/** Database error codes meaning the 1.2.0 migration hasn't been applied. */
const MISSING_TABLE = new Set(['PGRST205', '42P01']);
const now = () => new Date().toISOString();
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const olderThan = (iso: string, minutes: number) => Date.parse(iso) < Date.now() - minutes * 60_000;
const staleAfter = (status: ImportJobStatus) => (status === 'review' ? REVIEW_STALE_MINUTES : STALE_JOB_MINUTES);

/** Step 1: checks the file's metadata and creates the job. The browser then uploads to filePath. */
export async function startImport(
  db: Db,
  user: { id: string; email?: string; user_metadata?: Record<string, unknown> },
  input: { fileName: string; fileSize: number; aiConsent: boolean },
): Promise<PublicJob> {
  const fileType = typeFromName(input.fileName);
  if (!fileType) throw new ImportError('unsupported_type');
  if (!Number.isFinite(input.fileSize) || input.fileSize <= 0) throw new ImportError('empty_file');
  if (input.fileSize > MAX_FILE_BYTES) throw new ImportError('too_large');

  await sweepOwnJobs(db, user.id);

  const { count } = await db.from('import_jobs').select('id', { count: 'exact', head: true })
    .eq('user_id', user.id).gte('created_at', minutesAgo(60));
  if ((count ?? 0) >= MAX_IMPORTS_PER_HOUR) throw new ImportError('rate_limited');

  await ensureProfile(db, user);
  const id = crypto.randomUUID();
  const { data, error } = await db.from('import_jobs').insert({
    id,
    user_id: user.id,
    file_name: input.fileName.slice(0, 255),
    file_type: fileType,
    file_size: input.fileSize,
    file_path: `${user.id}/${id}.${fileType}`,
    ai_consent: input.aiConsent,
  }).select().single();
  if (error || !data) {
    // Error codes only (never file names or content). PGRST205 / 42P01: the import_jobs table is missing.
    console.error('[import] could not create the job:', error?.code ?? 'no row returned');
    if (error && MISSING_TABLE.has(error.code)) throw new ImportError('not_set_up');
    throw new ImportError('internal');
  }
  return publicJob(data);
}

export async function getJob(db: Db, jobId: string): Promise<PublicJob | null> {
  const { data } = await db.from('import_jobs').select('*').eq('id', jobId).maybeSingle();
  return data ? publicJob(data) : null;
}

async function update(db: Db, jobId: string, values: Database['public']['Tables']['import_jobs']['Update']) {
  const { data, error } = await db.from('import_jobs').update({ ...values, updated_at: now() }).eq('id', jobId).select().single();
  // Under RLS, no row back means "not yours or gone": treat it as an error.
  if (error || !data) throw new ImportError('internal');
  return data;
}

/** Runs the next step of a job. Only one step runs at a time per job. */
export async function advanceImport(db: Db, jobId: string): Promise<PublicJob> {
  const { data: claimed } = await db.from('import_jobs')
    .update({ locked_until: new Date(Date.now() + 3 * 60_000).toISOString() })
    .eq('id', jobId)
    .not('status', 'in', `(${WAITING.join(',')})`)
    .or(`locked_until.is.null,locked_until.lt.${now()}`)
    .select()
    .maybeSingle();

  if (!claimed) {
    // Finished, waiting for review, locked by a step already running, or not this user's job.
    const job = await getJob(db, jobId);
    if (!job) throw new ImportError('internal', 'Import not found');
    return job;
  }

  let job = claimed;
  try {
    if (olderThan(job.updated_at, staleAfter(job.status))) throw new ImportError('timed_out');
    switch (job.status) {
      case 'awaiting_upload':
      case 'validating':
      case 'extracting':
        job = await stepRead(db, job);
        break;
      case 'ocr':
        job = await stepOcr(db, job);
        break;
      case 'analyzing':
        job = await stepAnalyze(db, job);
        break;
      case 'creating':
        job = await stepCreate(db, job);
        break;
    }
    job = await update(db, job.id, { locked_until: null });
  } catch (e) {
    job = await failJob(db, job, e);
  }
  return publicJob(job);
}

async function download(db: Db, job: JobRow): Promise<Uint8Array> {
  if (!job.file_path) throw new ImportError('upload_missing');
  const { data, error } = await db.storage.from(BUCKET).download(job.file_path);
  if (error || !data) throw new ImportError('upload_missing');
  return new Uint8Array(await data.arrayBuffer());
}

/** Validate the real file, then extract its text (or route it to OCR). */
async function stepRead(db: Db, job: JobRow): Promise<JobRow> {
  job = await update(db, job.id, { status: 'validating' });
  const bytes = await download(db, job);
  if (bytes.length === 0) throw new ImportError('empty_file');
  if (bytes.length > MAX_FILE_BYTES) throw new ImportError('too_large');
  const actual = sniffType(bytes);
  if (!actual || actual !== job.file_type) throw new ImportError(actual ? 'unsupported_type' : 'malformed');

  job = await update(db, job.id, { status: 'extracting' });
  const parsed = job.file_type === 'pdf' ? await parsePdf(bytes) : await parseDocx(bytes);

  if (parsed.scanned) {
    if (!job.ai_consent) throw new ImportError('scanned_needs_ai');
    if (!getOcrProvider()) throw new ImportError('ocr_unavailable');
    return update(db, job.id, { status: 'ocr', page_count: parsed.pageCount || null });
  }
  if (parsed.text.replace(/\s/g, '').length < 20) throw new ImportError('no_text');
  return update(db, job.id, { status: 'analyzing', extracted_text: parsed.text, page_count: parsed.pageCount || null });
}

/** Reserves this job's AI use (one per import, shared by OCR and extraction). */
async function reserveForJob(db: Db, job: JobRow): Promise<{ id: string } | { blocked: ReserveStatus }> {
  const r = await reserveAi(db, 'import', job.id);
  if ((r.status === 'reserved' || (r.status === 'duplicate' && r.state === 'reserved')) && r.id) return { id: r.id };
  return { blocked: r.status };
}

const BLOCKED_ERROR: Partial<Record<ReserveStatus, ImportErrorCode>> = {
  quota_exceeded: 'ai_quota_exceeded', busy: 'ai_busy', daily_limit: 'ai_limit', global_limit: 'ai_limit',
};
const BLOCKED_WARNING: Partial<Record<ReserveStatus, ImportWarningCode>> = {
  quota_exceeded: 'ai_quota', busy: 'ai_busy', daily_limit: 'ai_limit', global_limit: 'ai_limit',
};

function sumUsage(a: AiUsage | null | undefined, b: AiUsage | null | undefined): AiUsage | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return {
    model: b.model, inputTokens: a.inputTokens + b.inputTokens, outputTokens: a.outputTokens + b.outputTokens,
    latencyMs: a.latencyMs + b.latencyMs, costUsd: Math.round((a.costUsd + b.costUsd) * 1e6) / 1e6,
  };
}
const aiCode = (e: unknown) => (e instanceof AiError ? e.code : 'internal');

async function stepOcr(db: Db, job: JobRow): Promise<JobRow> {
  const ocr = getOcrProvider();
  if (!ocr || !job.ai_consent) throw new ImportError('ocr_unavailable');
  const reservation = await reserveForJob(db, job);
  if ('blocked' in reservation) throw new ImportError(BLOCKED_ERROR[reservation.blocked] ?? 'ocr_unavailable');
  const bytes = await download(db, job);
  let text: string;
  let usage: AiUsage;
  try {
    ({ text, usage } = await ocr.readPdf(bytes));
  } catch (e) {
    console.error('[import] OCR failed', safeErrorInfo(e));
    await finishAi(db, reservation.id, 'failed', usageFromError(e), aiCode(e));
    throw new ImportError('ocr_failed');
  }
  if (text.replace(/\s/g, '').length < 20) {
    await finishAi(db, reservation.id, 'failed', usage, 'ocr_empty');
    throw new ImportError('ocr_failed');
  }
  // The reservation stays open: extraction (next step) closes it with the total usage.
  return update(db, job.id, {
    status: 'analyzing', extracted_text: text, used_ocr: true,
    result: { ocrUsage: usage } as unknown as Json,
  });
}

async function stepAnalyze(db: Db, job: JobRow): Promise<JobRow> {
  const text = job.extracted_text ?? '';
  const warnings: ImportWarning[] = [];
  const ocrUsage = (job.result as { ocrUsage?: AiUsage } | null)?.ocrUsage ?? null;
  let result: ExtractedResume | null = null;
  let usedAi = false;
  let removed = 0;
  let uncertain: UncertainField[] = [];

  const extractor = job.ai_consent ? getAiExtractor() : null;
  if (extractor) {
    const reservation = await reserveForJob(db, job);
    if ('blocked' in reservation) {
      warnings.push({ code: BLOCKED_WARNING[reservation.blocked] ?? 'ai_not_set_up' });
    } else {
      try {
        const ai = await extractor.extract(text);
        const usage = sumUsage(ocrUsage, ai.usage);
        const grounded = groundExtraction(normalizeExtraction(ai.data), text);
        if (isEmptyExtraction(grounded.data)) {
          await finishAi(db, reservation.id, 'failed', usage, 'empty');
          warnings.push({ code: 'ai_failed' });
        } else if (await finishAi(db, reservation.id, 'succeeded', usage)) {
          // Only a committed use returns AI output: closing the reservation elsewhere can't skip the quota.
          result = grounded.data;
          usedAi = true;
          removed = grounded.removed;
          uncertain = ai.uncertain;
          if (removed > 0) warnings.push({ code: 'grounding_removed', count: removed });
        } else {
          warnings.push({ code: 'ai_failed' });
        }
      } catch (e) {
        console.error('[import] AI extraction failed', safeErrorInfo(e));
        await finishAi(db, reservation.id, 'failed', sumUsage(ocrUsage, usageFromError(e)), aiCode(e));
        warnings.push({ code: 'ai_failed' });
      }
    }
  } else {
    warnings.push({ code: job.ai_consent ? 'ai_not_set_up' : 'ai_declined' });
  }

  if (!result) {
    result = groundExtraction(normalizeExtraction(heuristicExtract(text)), text).data;
  }
  if (isEmptyExtraction(result)) throw new ImportError('nothing_found');

  if (job.used_ocr) warnings.push({ code: 'ocr_used' });
  if (!result.personal.full_name) warnings.push({ code: 'no_name' });
  if (!result.personal.email && !result.personal.phone) warnings.push({ code: 'no_contact' });
  const undated = [...result.experience, ...result.education.map(e => ({ start_year: e.start_year, end_year: e.end_year, is_current: false }))]
    .filter(e => !e.start_year && !e.end_year && !e.is_current).length;
  if (undated) warnings.push({ code: 'undated', count: undated });
  if (!result.experience.length) warnings.push({ code: 'no_experience' });

  const stored: StoredResult = { extraction: result, review: { reader: usedAi ? 'ai' : 'rules', removed, uncertain, edited: [] } };
  const values = {
    result: stored as unknown as Json,
    warnings: warnings as unknown as Json,
    used_ai: usedAi,
    // The text isn't needed any more: the user reviews the structured result.
    extracted_text: null,
  };
  // The original file isn't needed for review either: delete it now.
  const deleted = await deleteOriginal(db, job).catch(() => false);
  const fileValues = deleted ? { file_path: null, file_deleted_at: job.file_deleted_at ?? now() } : {};
  const { data, error } = await db.from('import_jobs')
    .update({ ...values, ...fileValues, status: 'review', updated_at: now() }).eq('id', job.id).select().single();
  if (data) return data;
  // Older database (v1.3.2 migration not applied yet): no review step, create directly.
  if (error?.code === CHECK_VIOLATION) return update(db, job.id, { ...values, ...fileValues, status: 'creating' });
  throw new ImportError('internal');
}

/** What the user can change in the review step. Everything else is edited later in the builder. */
export const ReviewEditsSchema = z.object({
  personal: z.object({
    full_name: z.string().max(120), professional_title: z.string().max(150), email: z.string().max(254),
    phone: z.string().max(40), city: z.string().max(100), country: z.string().max(100),
    linkedin_url: z.string().max(500), portfolio_url: z.string().max(500), github_url: z.string().max(500),
  }).partial().strict(),
  summary: z.string().max(3000).optional(),
  /** Indexes of entries to leave out, per list. */
  exclude: z.partialRecord(z.enum(['experience', 'education', 'projects', 'certifications', 'awards', 'volunteer', 'leadership', 'publications', 'languages']),
    z.array(z.number().int().min(0).max(200)).max(200)).optional(),
  language: z.enum(['en', 'id']).optional(),
}).strict();
export type ReviewEdits = z.infer<typeof ReviewEditsSchema>;

/** Applies the user's review edits (user-provided values) and lets the job create the resume. */
export async function confirmImport(db: Db, jobId: string, edits: ReviewEdits): Promise<PublicJob> {
  const { data: job } = await db.from('import_jobs').select('*').eq('id', jobId).maybeSingle();
  if (!job) throw new ImportError('internal', 'Import not found');
  if (job.status !== 'review') return publicJob(job);
  const stored = readResult(job.result);
  if (!stored) throw new ImportError('create_failed');

  const d = structuredClone(stored.extraction);
  const edited = new Set(stored.review.edited);
  for (const [key, value] of Object.entries(edits.personal ?? {})) {
    const k = key as keyof ExtractedResume['personal'];
    if (typeof value === 'string' && value !== d.personal[k]) { d.personal[k] = value; edited.add(`personal.${k}`); }
  }
  if (edits.summary !== undefined && edits.summary !== d.summary) { d.summary = edits.summary; edited.add('summary'); }
  for (const [list, indexes] of Object.entries(edits.exclude ?? {})) {
    const key = list as keyof ExtractedResume;
    const drop = new Set(indexes);
    (d[key] as unknown[]) = (d[key] as unknown[]).filter((_, i) => !drop.has(i));
  }
  const next: StoredResult = {
    extraction: normalizeExtraction(d),
    review: { ...stored.review, edited: [...edited], ...(edits.language ? { language: edits.language } : {}) },
  };
  const { data } = await db.from('import_jobs')
    .update({ status: 'creating', result: next as unknown as Json, updated_at: now() })
    .eq('id', jobId).eq('status', 'review').select().single();
  return publicJob(data ?? job);
}

/** The user cancelled in the review step: nothing is created, the job ends. */
export async function cancelImport(db: Db, jobId: string): Promise<PublicJob> {
  const { data: job } = await db.from('import_jobs').select('*').eq('id', jobId).maybeSingle();
  if (!job) throw new ImportError('internal', 'Import not found');
  if (TERMINAL.includes(job.status)) return publicJob(job);
  return publicJob(await failJob(db, job, new ImportError('cancelled')));
}

async function stepCreate(db: Db, job: JobRow): Promise<JobRow> {
  const stored = readResult(job.result);
  if (!stored) throw new ImportError('create_failed');
  const extraction = stored.extraction;
  let resumeId = job.resume_id;
  if (!resumeId) {
    const lang = stored.review.language ?? 'en';
    const created = await createResumeWithSections(db, importedTitle(extraction, job.file_name), mapToSections(extraction, lang), lang);
    if ('error' in created) throw new ImportError('create_failed');
    resumeId = created.id;
    job = await update(db, job.id, { resume_id: resumeId });
  }
  const deleted = await deleteOriginal(db, job);
  return update(db, job.id, {
    status: 'completed',
    extracted_text: null,
    result: null,
    file_path: deleted ? null : job.file_path,
    file_deleted_at: deleted ? now() : null,
  });
}

async function failJob(db: Db, job: JobRow, e: unknown): Promise<JobRow> {
  const code: ImportErrorCode = e instanceof ImportError ? e.code : 'internal';
  if (!(e instanceof ImportError)) console.error('[import] step failed', safeErrorInfo(e));
  const deleted = await deleteOriginal(db, job).catch(() => false);
  const { data } = await db.from('import_jobs').update({
    status: 'failed',
    error_code: code,
    error_message: e instanceof ImportError ? e.message : ERROR_MESSAGES.internal,
    extracted_text: null,
    result: null,
    locked_until: null,
    file_path: deleted ? null : job.file_path,
    file_deleted_at: deleted ? now() : null,
    updated_at: now(),
  }).eq('id', job.id).select().single();
  return data ?? { ...job, status: 'failed', error_code: code, error_message: ERROR_MESSAGES[code] };
}

/**
 * Deletes the original file and verifies it is gone (listing the folder).
 * Returns true when the file no longer exists.
 */
export async function deleteOriginal(db: Db, job: Pick<JobRow, 'file_path' | 'file_deleted_at'>): Promise<boolean> {
  if (job.file_deleted_at || !job.file_path) return true;
  const path = job.file_path;
  const [folder, name] = [path.slice(0, path.lastIndexOf('/')), path.slice(path.lastIndexOf('/') + 1)];
  await db.storage.from(BUCKET).remove([path]);
  const { data, error } = await db.storage.from(BUCKET).list(folder, { search: name });
  if (error) return false;
  return !(data ?? []).some(o => o.name === name);
}

/**
 * Cleans up the user's own jobs: deletes originals of finished jobs that still have one,
 * and fails jobs that stopped progressing (abandoned tab, crashed step, timeout).
 */
export async function sweepOwnJobs(db: Db, userId: string): Promise<number> {
  const { data: jobs } = await db.from('import_jobs')
    .select('*')
    .eq('user_id', userId)
    // Jobs with a file, plus jobs waiting for review (their file is gone, but the result is kept).
    .or('file_deleted_at.is.null,status.eq.review')
    .limit(50);
  let cleaned = 0;
  for (const job of jobs ?? []) {
    const terminal = TERMINAL.includes(job.status);
    const stale = olderThan(job.updated_at, staleAfter(job.status));
    if (!terminal && !stale) continue;
    const deleted = await deleteOriginal(db, job);
    await db.from('import_jobs').update({
      ...(terminal ? {} : { status: 'failed' as const, error_code: 'timed_out', error_message: ERROR_MESSAGES.timed_out }),
      extracted_text: null,
      result: null,
      locked_until: null,
      file_path: deleted ? null : job.file_path,
      file_deleted_at: deleted ? (job.file_deleted_at ?? now()) : null,
      updated_at: now(),
    }).eq('id', job.id);
    if (deleted) cleaned++;
  }
  return cleaned;
}
