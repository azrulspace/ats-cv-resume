import { createClient } from '@/lib/supabase/client';
import { BUCKET, MIME_TYPES, typeFromName, type ImportErrorCode } from './limits';
import type { PublicJob } from './pipeline';
import type { ImportJobStatus } from '@/types/database';

/**
 * Browser side of the existing import pipeline, used by the Analysis page (v1.4.1) to turn an uploaded
 * file into a real Resume Library item: create the job → upload to the job's private path → run the
 * server steps → confirm the review without edits → the resume exists with its own id. The job id makes
 * a retry safe (it never creates a second resume for the same job). Same API as the dashboard import.
 */

export type UploadPhase = 'uploading' | 'reading' | 'saving';
export type UploadResult = { ok: true; resumeId: string; jobId: string } | { ok: false; code: ImportErrorCode | 'internal' };

const STOP: ImportJobStatus[] = ['review', 'completed', 'failed'];

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error('import'), { code: body?.error?.code ?? 'internal' });
  return body as T;
}

const codeOf = (e: unknown) => ((e as { code?: string })?.code ?? 'internal') as ImportErrorCode;

/** Runs the server steps until the job stops (review, completed or failed). */
async function drive(job: PublicJob, onPhase: (p: UploadPhase) => void): Promise<PublicJob> {
  let current = job;
  for (let i = 0; i < 14 && !STOP.includes(current.status); i++) {
    const before = current.status;
    onPhase(current.status === 'creating' ? 'saving' : 'reading');
    current = (await api<{ job: PublicJob }>(`/api/imports/${job.id}/process`, { method: 'POST' })).job;
    // Another tab may be running the step: wait instead of spinning.
    if (current.status === before) await new Promise(r => setTimeout(r, 1500));
  }
  return current;
}

/**
 * `previousJobId`: the job of an earlier attempt with the same file. A retry continues that job (or returns
 * the resume it already created) instead of starting a new one, so a lost response never makes a second
 * resume. The job id is reported through `onJob` as soon as it exists.
 */
export async function uploadToLibrary(
  file: File,
  opts: { aiConsent: boolean; language: 'en' | 'id'; previousJobId?: string | null; onJob?: (jobId: string) => void },
  onPhase: (p: UploadPhase) => void,
): Promise<UploadResult> {
  const type = typeFromName(file.name);
  if (!type) return { ok: false, code: 'unsupported_type' };
  try {
    let job: PublicJob | null = null;
    if (opts.previousJobId) {
      // The earlier attempt's job: reuse it unless it failed (or is gone).
      const previous = await api<{ job: PublicJob }>(`/api/imports/${opts.previousJobId}`).then(r => r.job).catch(() => null);
      if (previous && previous.status !== 'failed') job = previous;
    }
    if (job?.status === 'completed' && job.resumeId) return { ok: true, resumeId: job.resumeId, jobId: job.id };

    onPhase('uploading');
    if (!job) {
      job = (await api<{ job: PublicJob }>('/api/imports', {
        method: 'POST',
        body: JSON.stringify({ fileName: file.name, fileSize: file.size, aiConsent: opts.aiConsent }),
      })).job;
      opts.onJob?.(job.id);
    }
    if (job.status === 'awaiting_upload') {
      // upsert: a retry of an upload that was cut off writes the same private path again.
      const { error } = await createClient().storage.from(BUCKET).upload(job.filePath!, file, { contentType: MIME_TYPES[type], upsert: true });
      if (error) return { ok: false, code: 'upload_missing' };
    }

    let current = await drive(job, onPhase);
    if (current.status === 'review') {
      // Saved as read; the user edits details later in the Resume Builder.
      onPhase('saving');
      current = (await api<{ job: PublicJob }>(`/api/imports/${current.id}/confirm`, { method: 'POST', body: JSON.stringify({ personal: {}, language: opts.language }) })).job;
      current = await drive(current, onPhase);
    }
    if (current.status === 'completed' && current.resumeId) return { ok: true, resumeId: current.resumeId, jobId: current.id };
    return { ok: false, code: (current.error?.code as ImportErrorCode) ?? 'timed_out' };
  } catch (e) {
    return { ok: false, code: codeOf(e) };
  }
}
