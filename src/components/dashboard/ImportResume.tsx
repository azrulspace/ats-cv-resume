'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertCircleIcon, CheckCircle2Icon, CircleIcon, FileUpIcon, Loader2Icon, XCircleIcon } from 'lucide-react';
import {
  MAX_FILE_BYTES, MIME_TYPES, typeFromName, ERROR_MESSAGES, FAILED_STEP, type ImportErrorCode, type ImportStep,
} from '@/lib/import/limits';
import type { PublicJob, ReviewEdits } from '@/lib/import/pipeline';
import ImportReview from './ImportReview';
import type { ImportJobStatus } from '@/types/database';
import { cn } from '@/lib/utils';

type StepKey = ImportStep;
const STEP_LABELS: Record<StepKey, string> = {
  upload: 'Upload file',
  validating: 'Check the file',
  extracting: 'Read the text',
  ocr: 'Read scanned pages (OCR)',
  analyzing: 'Find your information',
  creating: 'Create your resume',
};
const ORDER: StepKey[] = ['upload', 'validating', 'extracting', 'ocr', 'analyzing', 'creating'];

function stepOf(status: ImportJobStatus | 'uploading'): StepKey | 'done' {
  switch (status) {
    case 'uploading': case 'awaiting_upload': return 'upload';
    case 'review': return 'analyzing';
    case 'completed': return 'done';
    case 'failed': return 'upload';
    default: return status;
  }
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = body?.error?.code as ImportErrorCode | undefined;
    throw new Error((code && ERROR_MESSAGES[code]) || body?.error?.message || ERROR_MESSAGES.internal);
  }
  return body as T;
}

const TERMINAL = ['completed', 'failed'];
/** The loop stops here too: the user reviews the result. */
const STOP = [...TERMINAL, 'review'];

interface AiInfo { aiAvailable: boolean; testMode: boolean; quota: { used: number; limit: number; remaining: number; resetsAt: string } | null }

/**
 * Import Existing Resume: choose a PDF/DOCX, upload it to private storage, then drive
 * the server pipeline one step at a time. The progress list shows the status the
 * server reports (polled), not a timer.
 */
export default function ImportResume({ onCancel }: { onCancel: () => void }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);
  const [aiInfo, setAiInfo] = useState<AiInfo | null>(null);
  const [reviewJob, setReviewJob] = useState<PublicJob | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [consent, setConsent] = useState(false);
  const [phase, setPhase] = useState<'choose' | 'running' | 'review' | 'failed'>('choose');
  const [status, setStatus] = useState<ImportJobStatus | 'uploading'>('uploading');
  const [sawOcr, setSawOcr] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [failedStep, setFailedStep] = useState<StepKey>('upload');

  useEffect(() => {
    api<AiInfo>('/api/imports')
      .then(r => { setAiInfo(r); setAiAvailable(r.aiAvailable && (r.quota?.remaining ?? 1) > 0); })
      .catch(() => setAiAvailable(false));
  }, []);

  const choose = (f: File | null | undefined) => {
    setFileError(null);
    if (!f) return;
    if (!typeFromName(f.name)) return setFileError(ERROR_MESSAGES.unsupported_type);
    if (f.size === 0) return setFileError(ERROR_MESSAGES.empty_file);
    if (f.size > MAX_FILE_BYTES) return setFileError(ERROR_MESSAGES.too_large);
    setFile(f);
  };

  const fail = (message: string, at: StepKey) => {
    setFailedStep(at);
    setError(message);
    setPhase('failed');
  };

  const show = (job: PublicJob) => {
    setStatus(job.status);
    if (job.status === 'ocr' || job.usedOcr) setSawOcr(true);
  };

  const start = async () => {
    if (!file) return;
    setPhase('running');
    setStatus('uploading');
    setSawOcr(false);
    setError(null);
    const useAi = consent && !!aiAvailable;
    let job: PublicJob;
    try {
      ({ job } = await api<{ job: PublicJob }>('/api/imports', {
        method: 'POST',
        body: JSON.stringify({ fileName: file.name, fileSize: file.size, aiConsent: useAi }),
      }));
    } catch (e) {
      return fail((e as Error).message, 'upload');
    }

    const type = typeFromName(file.name)!;
    const { error: uploadError } = await createClient().storage
      .from('resume-imports')
      .upload(job.filePath!, file, { contentType: MIME_TYPES[type], upsert: false });
    if (uploadError) return fail(ERROR_MESSAGES.upload_missing, 'upload');

    await drive(job);
  };

  /** Runs the server steps until the job finishes or waits for review. */
  const drive = async (job: PublicJob) => {
    // Poll the real status while the server works on the current step.
    let current = job;
    // The last step seen running: used when an error doesn't belong to one particular step.
    let lastSeen: StepKey = current.status === 'creating' ? 'creating' : 'validating';
    show(current);
    const poll = setInterval(async () => {
      try {
        const r = await api<{ job: PublicJob }>(`/api/imports/${job.id}`);
        if (!STOP.includes(r.job.status)) { show(r.job); lastSeen = stepOf(r.job.status) as StepKey; }
      } catch { /* the next process call reports problems */ }
    }, 1200);

    try {
      for (let i = 0; i < 12 && !STOP.includes(current.status); i++) {
        const before = current.status;
        current = (await api<{ job: PublicJob }>(`/api/imports/${job.id}/process`, { method: 'POST' })).job;
        show(current);
        if (!STOP.includes(current.status)) lastSeen = stepOf(current.status) as StepKey;
        // Another tab may be running the step: wait for it instead of spinning.
        if (current.status === before) await new Promise(r => setTimeout(r, 1500));
      }
    } catch (e) {
      clearInterval(poll);
      return fail((e as Error).message, stepOf(current.status) as StepKey);
    }
    clearInterval(poll);

    if (current.status === 'review' && current.review) {
      setReviewJob(current);
      setPhase('review');
      return;
    }
    if (current.status === 'completed' && current.resumeId) {
      router.push(`/resume/${current.resumeId}/edit?import=${job.id}`);
      return;
    }
    const code = current.error?.code as ImportErrorCode | undefined;
    const failed = FAILED_STEP[code as ImportErrorCode] ?? lastSeen;
    if (failed === 'ocr') setSawOcr(true);
    fail((code && ERROR_MESSAGES[code]) || current.error?.message || ERROR_MESSAGES.timed_out, failed);
  };

  const confirmReview = async (edits: ReviewEdits) => {
    if (!reviewJob) return;
    setConfirming(true);
    try {
      const { job } = await api<{ job: PublicJob }>(`/api/imports/${reviewJob.id}/confirm`, { method: 'POST', body: JSON.stringify(edits) });
      setPhase('running');
      await drive(job);
    } catch (e) {
      fail((e as Error).message, 'creating');
    } finally {
      setConfirming(false);
    }
  };

  const cancelReview = async () => {
    if (reviewJob) await api(`/api/imports/${reviewJob.id}/cancel`, { method: 'POST' }).catch(() => {});
    setReviewJob(null);
    setPhase('choose');
  };

  const steps = ORDER.filter(s => s !== 'ocr' || sawOcr);
  const active = stepOf(status);

  if (phase === 'review' && reviewJob) {
    return <ImportReview job={reviewJob} busy={confirming} onConfirm={confirmReview} onCancel={cancelReview} />;
  }

  if (phase !== 'choose') {
    const failedAt = phase === 'failed' ? failedStep : null;
    // In the failed state, steps before the failed one are done.
    const activeIndex = steps.indexOf((failedAt ?? active) as StepKey);
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground truncate">{file?.name}</p>
        <ol className="space-y-2" aria-label="Import progress">
          {steps.map((s, i) => {
            const done = active === 'done' || i < activeIndex;
            const isActive = !done && i === activeIndex;
            const isFailed = isActive && phase === 'failed';
            return (
              <li key={s} className="flex items-center gap-2 text-sm" data-testid={`import-step-${s}`}
                data-state={isFailed ? 'failed' : done ? 'done' : isActive ? 'active' : 'pending'}>
                {isFailed ? <XCircleIcon className="size-4 text-destructive" aria-hidden /> :
                  done ? <CheckCircle2Icon className="size-4 text-success" aria-hidden /> :
                  isActive ? <Loader2Icon className="size-4 animate-spin text-primary" aria-hidden /> :
                  <CircleIcon className="size-4 text-muted-foreground/50" aria-hidden />}
                <span className={cn(!done && !isActive && 'text-muted-foreground')}>{STEP_LABELS[s]}</span>
                <span className="sr-only">{isFailed ? '(failed)' : done ? '(done)' : isActive ? '(in progress)' : ''}</span>
              </li>
            );
          })}
        </ol>
        <div aria-live="polite" className="min-h-5 text-sm">
          {phase === 'running' && <span className="text-muted-foreground">{STEP_LABELS[active === 'done' ? 'creating' : active]}…</span>}
          {phase === 'failed' && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-destructive" role="alert">
              <AlertCircleIcon className="size-4 mt-0.5 shrink-0" aria-hidden />
              <span>{error}</span>
            </div>
          )}
        </div>
        {phase === 'failed' && (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={onCancel}>Back</Button>
            <Button variant="outline" onClick={() => { setPhase('choose'); setFile(null); }}>Choose another file</Button>
            {/* A new job with the same file; the failed job created no resume, so nothing is duplicated. */}
            {file && <Button onClick={start}>Try again</Button>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => { e.preventDefault(); setDragOver(false); choose(e.dataTransfer.files?.[0]); }}
        className={cn('rounded-xl border-2 border-dashed p-6 text-center transition-colors',
          dragOver ? 'border-primary bg-primary/5' : 'border-border')}
      >
        <FileUpIcon className="size-8 mx-auto text-muted-foreground mb-2" aria-hidden />
        <p className="text-sm font-medium break-all" aria-live="polite">{file ? file.name : 'Drop your resume here'}</p>
        <p className="text-xs text-muted-foreground mt-1">
          {file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : 'PDF or Word (.docx), up to 10 MB and 10 pages'}
        </p>
        <div className="mt-3 flex justify-center gap-2">
          <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            {file ? 'Choose another file' : 'Choose file'}
          </Button>
          {file && (
            <Button variant="ghost" size="sm" onClick={() => setFile(null)} aria-label={`Remove ${file.name}`}>
              Remove
            </Button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          aria-label="Resume file (PDF or DOCX)"
          data-testid="import-file-input"
          onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}
        />
      </div>
      {fileError && <p className="text-sm text-destructive" role="alert">{fileError}</p>}

      <div className="rounded-lg border border-border p-3 space-y-2">
        <label className="flex items-start gap-2 text-sm cursor-pointer">
          <Checkbox
            checked={consent}
            onCheckedChange={v => setConsent(v === true)}
            disabled={aiAvailable === false}
            className="mt-0.5"
            aria-describedby="ai-consent-details"
          />
          <span className="font-medium">Use AI to read my resume (more accurate)</span>
        </label>
        <p id="ai-consent-details" className="text-xs text-muted-foreground leading-relaxed">
          {aiAvailable === false
            ? aiInfo?.aiAvailable && aiInfo.quota?.remaining === 0
              ? `You’ve used all ${aiInfo.quota.limit} AI readings for this month (resets ${new Date(aiInfo.quota.resetsAt).toLocaleDateString()}). Basic reading will be used; scanned PDFs can’t be read.`
              : 'AI reading isn’t available right now. Basic reading will be used; scanned PDFs can’t be read.'
            : 'If ticked, your resume’s text (or the file itself, if it’s a scanned PDF) is sent to Google Gemini to find your details. If not ticked, we use basic reading only, and scanned PDFs can’t be read.'}
          {' '}Your original file is stored privately and deleted as soon as it has been read. Only the resume details are kept.
        </p>
        {aiAvailable && aiInfo?.quota && (
          <p className="text-xs text-muted-foreground" data-testid="ai-quota">
            AI readings left this month: {aiInfo.quota.remaining} of {aiInfo.quota.limit} (resets {new Date(aiInfo.quota.resetsAt).toLocaleDateString()}). A reading counts only when it succeeds.
          </p>
        )}
        {aiAvailable && aiInfo?.testMode && (
          <p className="rounded-md bg-warning/10 px-2 py-1.5 text-xs text-warning" role="note">
            Test mode: AI runs on Google’s free tier, which may use submitted content to improve its products. Use sample CVs only, not real personal data.
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>Back</Button>
        <Button onClick={start} disabled={!file || aiAvailable === null}>Import resume</Button>
      </div>
    </div>
  );
}
