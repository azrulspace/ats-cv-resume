'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircleIcon, CheckCircle2Icon, ChevronRightIcon, FileUpIcon, Loader2Icon, RotateCcwIcon, SearchIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/components/i18n/I18nProvider';
import { MAX_FILE_BYTES, typeFromName, type ImportErrorCode } from '@/lib/import/limits';
import { uploadToLibrary, type UploadPhase } from '@/lib/import/client';
import { scoreBand } from '@/lib/analysis/rubric';
import type { AnalysisErrorCode } from '@/lib/analysis/errors';
import { runAnalysisRequest } from '@/lib/analysis/client';
import type { AnalysisStage } from '@/lib/analysis/stages';
import type { AnalysisSummary } from '@/lib/analysis/service';
import { LOCALE_NAMES, type Locale } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';
import ScoreBadge from './ScoreBadge';
import AnalysisProgress, { type StageState } from './AnalysisProgress';

type Availability = 'ready' | 'unavailable' | 'not_set_up';

/** A Resume Library item as the Analysis page shows it. */
export interface LibraryResume {
  id: string;
  title: string;
  updatedAt: string;
  language: 'en' | 'id';
  /** The newest report of this resume, if any; `outdated` when the resume was edited after it. */
  lastReport: { id: string; createdAt: string; score: number | null; outdated: boolean } | null;
}

const ANALYSIS_STEPS: AnalysisStage[] = ['validating', 'extracting', 'structure', 'writing', 'scoring', 'salary', 'report', 'saving'];

/**
 * New analysis and the saved reports (v1.4.1). Every analysis is of a Resume Library item: an uploaded
 * PDF or Word file first becomes a real resume through the existing import pipeline (so it can be opened
 * in the Resume Builder later and analyzed again without uploading), then it is selected and analyzed.
 */
export default function AnalysisHome({ resumes, reports, availability, quota, defaultLanguage, preselectResumeId }: {
  userId?: string;
  resumes: LibraryResume[];
  reports: AnalysisSummary[];
  availability: Availability;
  quota: { remaining: number; resetsAt: string } | null;
  defaultLanguage: Locale;
  preselectResumeId: string | null;
}) {
  const { t, f, plural, date } = useI18n();
  const a = t.analysis;
  const u = t.improve;
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);

  const [resumeId, setResumeId] = useState<string>(
    preselectResumeId && resumes.some(r => r.id === preselectResumeId) ? preselectResumeId : resumes[0]?.id ?? '',
  );
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState<Locale>(defaultLanguage);
  const [consent, setConsent] = useState(false);
  const [running, setRunning] = useState(false);
  const [stages, setStages] = useState<StageState>({});
  const [error, setError] = useState<{ code: AnalysisErrorCode; lost: boolean } | null>(null);
  // Upload to the Resume Library
  const [file, setFile] = useState<File | null>(null);
  const [uploadPhase, setUploadPhase] = useState<UploadPhase | null>(null);
  const [uploadError, setUploadError] = useState<ImportErrorCode | 'internal' | 'file_type' | null>(null);
  const [uploadedId, setUploadedId] = useState<string | null>(null);
  // The import job of the chosen file: a retry continues it, so the same file never becomes two resumes.
  const uploadJob = useRef<{ file: File; jobId: string } | null>(null);
  // One id per attempt: a retry after a lost response returns the same saved report (no second charge).
  const requestId = useRef<string>(crypto.randomUUID());
  const inFlight = useRef(false);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? resumes.filter(r => (r.title || a.untitled).toLowerCase().includes(q)) : resumes;
  }, [resumes, query, a.untitled]);
  const selected = resumes.find(r => r.id === resumeId) ?? null;
  const uploaded = uploadedId ? resumes.find(r => r.id === uploadedId) ?? null : null;
  const ready = availability === 'ready' && (quota?.remaining ?? 0) > 0;
  const uploading = uploadPhase !== null;
  const canStart = ready && consent && !running && !uploading && !!selected;

  const chooseFile = (picked: File | undefined) => {
    setUploadError(null);
    if (!picked) return;
    if (!typeFromName(picked.name)) return setUploadError('file_type');
    if (picked.size === 0 || picked.size > MAX_FILE_BYTES) return setUploadError('too_large');
    setFile(picked);
  };

  const upload = async () => {
    if (!file || uploading) return;
    setUploadError(null);
    setUploadedId(null);
    const previousJobId = uploadJob.current?.file === file ? uploadJob.current.jobId : null;
    const result = await uploadToLibrary(file, {
      aiConsent: consent, language, previousJobId,
      onJob: jobId => { uploadJob.current = { file, jobId }; },
    }, setUploadPhase);
    setUploadPhase(null);
    if (!result.ok) return setUploadError(result.code);
    uploadJob.current = null;
    setFile(null);
    setUploadedId(result.resumeId);
    setResumeId(result.resumeId);
    setQuery('');
    // Reload the library from the server: the new resume appears in the list, selected.
    router.replace(`/analysis?resume=${result.resumeId}`);
    router.refresh();
  };

  const mark = (stage: AnalysisStage, status: 'active' | 'done' | 'failed') => setStages(prev => ({ ...prev, [stage]: status }));

  const start = async () => {
    // Guard against double submission (double click, Enter key) before React re-renders.
    if (!canStart || inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setStages({});
    setRunning(true);
    const outcome = await runAnalysisRequest(
      { requestId: requestId.current, language, consent: true, source: { type: 'resume', resumeId } },
      (stage, status) => mark(stage, status),
    );
    if (outcome.ok) {
      requestId.current = crypto.randomUUID();
      router.push(`/analysis/${outcome.id}`);
      return;
    }
    setStages(prev => Object.fromEntries(Object.entries(prev).map(([k, v]) => [k, v === 'active' ? 'failed' : v])) as StageState);
    setError({ code: outcome.code, lost: outcome.lost });
    setRunning(false);
    inFlight.current = false;
    // A finished attempt gets a new id; a lost response keeps it, so a retry can't charge twice.
    if (!outcome.lost) requestId.current = crypto.randomUUID();
  };

  const uploadMessage = uploadError === 'file_type' ? a.errors.unsupported_type
    : uploadError ? (t.importer.errors[uploadError as keyof typeof t.importer.errors] ?? t.importer.errors.internal) : null;

  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section aria-labelledby="new-analysis" className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <h2 id="new-analysis" className="text-base font-semibold">{a.newAnalysis}</h2>

        {availability !== 'ready' ? (
          <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground" data-testid="analysis-unavailable">
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
            {availability === 'not_set_up' ? a.unavailableSetup : a.unavailable}
          </p>
        ) : (
          <div className="mt-4 space-y-5">
            {/* 1. Upload a file: it becomes a resume in the library and is selected below. */}
            <div className="space-y-2 rounded-lg border border-dashed border-border p-3" data-testid="upload-to-library">
              <div className="flex items-start gap-2">
                <FileUpIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{u.upload.title}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{u.upload.hint}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()} disabled={uploading || running}>
                  {file ? a.changeFile : u.upload.choose}
                </Button>
                {file && <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>}
                {file && (
                  <Button size="sm" onClick={upload} disabled={uploading || running} className="gap-1.5" data-testid="upload-start">
                    {uploading && <Loader2Icon className="size-3.5 animate-spin" aria-hidden />}
                    {u.upload.add}
                  </Button>
                )}
                <input
                  ref={fileInput}
                  type="file"
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden
                  data-testid="analysis-file-input"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={e => { chooseFile(e.target.files?.[0]); e.target.value = ''; }}
                />
              </div>
              <p className="text-xs text-muted-foreground">{a.file} · {u.upload.aiNote}</p>
              {uploading && (
                <p role="status" className="flex items-center gap-2 text-sm" data-testid="upload-phase">
                  <Loader2Icon className="size-4 animate-spin" aria-hidden />{u.upload[uploadPhase as UploadPhase]}…
                </p>
              )}
              {uploadMessage && (
                <p role="alert" className="flex items-start gap-2 text-sm text-destructive"><AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden />{uploadMessage}</p>
              )}
              {uploadedId && (
                <p role="status" className="flex items-start gap-2 text-sm text-success" data-testid="upload-done">
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0" aria-hidden />{f(u.upload.done, { title: uploaded?.title || a.untitled })}
                </p>
              )}
            </div>

            {/* 2. Choose a resume from the library. */}
            <fieldset className="space-y-3" disabled={running}>
              <legend className="text-[13px] font-medium text-muted-foreground">{u.library.choose}</legend>
              {resumes.length ? (
                <>
                  {resumes.length > 5 && (
                    <div className="relative">
                      <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                      <Input value={query} onChange={e => setQuery(e.target.value)} placeholder={u.library.search} aria-label={u.library.search} className="pl-8" />
                    </div>
                  )}
                  <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1" data-testid="library-list">
                    {visible.map(r => (
                      <li key={r.id}>
                        <label className={cn(
                          'flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                          resumeId === r.id ? 'border-foreground bg-accent' : 'border-border hover:border-edge-strong',
                        )} data-testid="library-item">
                          <input type="radio" name="analysis-resume" value={r.id} checked={resumeId === r.id} onChange={() => setResumeId(r.id)} className="mt-1 accent-foreground" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{r.title || a.untitled}</span>
                            <span className="block text-xs text-muted-foreground">
                              {f(u.library.updated, { date: date(r.updatedAt) })}
                              {' · '}
                              {r.lastReport
                                ? f(u.library.lastReport, { date: date(r.lastReport.createdAt), score: r.lastReport.score === null ? a.notScored : String(r.lastReport.score) })
                                : u.library.notAnalyzed}
                            </span>
                            {r.lastReport?.outdated && <span className="block text-xs text-warning">{u.library.outdated}</span>}
                          </span>
                        </label>
                      </li>
                    ))}
                    {visible.length === 0 && <li className="px-1 py-2 text-sm text-muted-foreground">{u.library.noMatch}</li>}
                  </ul>
                  {selected && (
                    <div className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground" data-testid="library-selected">
                      <p className="font-medium text-foreground">{u.library.selected}: {selected.title || a.untitled}</p>
                      <p>{f(u.library.language, { language: LOCALE_NAMES[selected.language] })} · {f(u.library.updated, { date: date(selected.updatedAt) })}</p>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">{a.noResumes}</p>
              )}
            </fieldset>

            <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" disabled={running}>
              <legend className="sr-only">{a.reportLanguage}</legend>
              <span aria-hidden className="font-medium">{a.reportLanguage}:</span>
              {(['en', 'id'] as const).map(l => (
                <label key={l} className="flex cursor-pointer items-center gap-1.5">
                  <input type="radio" name="analysis-language" value={l} checked={language === l} onChange={() => setLanguage(l)} className="accent-foreground" />
                  {a.languages[l]}
                </label>
              ))}
            </fieldset>

            <div className="space-y-2 rounded-lg border border-border p-3">
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <Checkbox checked={consent} onCheckedChange={v => setConsent(v === true)} disabled={running} className="mt-0.5" aria-describedby="analysis-consent-details" />
                <span className="font-medium">{a.consent}</span>
              </label>
              <p id="analysis-consent-details" className="pl-6 text-xs leading-relaxed text-muted-foreground">{a.consentDetails}</p>
            </div>

            {quota && (
              <p className="text-xs text-muted-foreground" data-testid="analysis-quota">
                {quota.remaining > 0
                  ? plural(quota.remaining, a.quota, { date: date(quota.resetsAt) })
                  : f(a.quotaNone, { date: date(quota.resetsAt) })}
              </p>
            )}

            {(running || Object.keys(stages).length > 0) && <AnalysisProgress stages={stages} failed={!!error} include={ANALYSIS_STEPS} />}

            {error && (
              <div role="alert" className="space-y-2 rounded-lg border border-destructive/30 p-3 text-sm">
                <p className="flex items-start gap-2 text-destructive"><AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden /> {error.lost ? u.progress.lost : a.errors[error.code]}</p>
                {ready && consent && (
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={start} data-testid="analysis-retry"><RotateCcwIcon className="size-3.5" aria-hidden /> {u.retry}</Button>
                )}
              </div>
            )}

            <Button onClick={start} disabled={!canStart} className="w-full gap-2" data-testid="analysis-start">
              {running && <Loader2Icon className="size-4 animate-spin" aria-hidden />}
              {running ? a.running : a.start}
            </Button>
            <p className="text-xs leading-relaxed text-muted-foreground">{a.disclaimer}</p>
          </div>
        )}
      </section>

      <div className="space-y-6">
        <section aria-labelledby="analysis-history">
          <h2 id="analysis-history" className="text-base font-semibold">{a.history}</h2>
          {reports.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-border px-4 py-5 text-center text-sm text-muted-foreground">{a.historyEmpty}</p>
          ) : (
            <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card" data-testid="analysis-history">
              {reports.map(r => (
                <li key={r.id}>
                  <Link href={`/analysis/${r.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <ScoreBadge score={r.overallScore} size="sm" className="w-8 justify-center" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{r.sourceLabel || (r.sourceType === 'upload' ? a.fromUpload : a.untitled)}</span>
                      <span className="block text-xs text-muted-foreground">
                        {date(r.createdAt)} · {r.overallScore === null ? a.notScored : a.bands[scoreBand(r.overallScore)]} · {f(a.coverageShort, { coverage: r.coverage })} · {r.language.toUpperCase()}
                      </span>
                    </span>
                    <ChevronRightIcon className="size-4 text-muted-foreground" aria-hidden />
                    <span className="sr-only">{a.open}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="analysis-how" className="rounded-xl border border-border p-5" data-testid="analysis-how">
          <h2 id="analysis-how" className="text-sm font-semibold">{a.how.title}</h2>
          <ol className="mt-3 space-y-3">
            {[a.how.choose, a.how.review, a.how.saved].map((step, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed text-muted-foreground">
                <span aria-hidden className="flex size-5 shrink-0 items-center justify-center rounded-full border border-border text-[11px] font-medium text-foreground">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
