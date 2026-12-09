'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircleIcon, ChevronRightIcon, FileTextIcon, FileUpIcon, Loader2Icon } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useI18n } from '@/components/i18n/I18nProvider';
import { BUCKET, MAX_FILE_BYTES, MIME_TYPES, typeFromName } from '@/lib/import/limits';
import { scoreBand } from '@/lib/analysis/rubric';
import { ANALYSIS_ERROR_CODES, type AnalysisErrorCode } from '@/lib/analysis/errors';
import type { AnalysisSummary } from '@/lib/analysis/service';
import type { Locale } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';
import ScoreBadge from './ScoreBadge';

type Availability = 'ready' | 'unavailable' | 'not_set_up';

const codeOf = (value: unknown): AnalysisErrorCode =>
  (ANALYSIS_ERROR_CODES as readonly string[]).includes(String(value)) ? (value as AnalysisErrorCode) : 'internal';

/** New analysis (one of my resumes or an uploaded file) and the list of saved reports. */
export default function AnalysisHome({ userId, resumes, reports, availability, quota, defaultLanguage, preselectResumeId }: {
  userId: string;
  resumes: { id: string; title: string }[];
  reports: AnalysisSummary[];
  availability: Availability;
  quota: { remaining: number; resetsAt: string } | null;
  defaultLanguage: Locale;
  preselectResumeId: string | null;
}) {
  const { t, f, plural, date } = useI18n();
  const a = t.analysis;
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);

  const [sourceType, setSourceType] = useState<'resume' | 'upload'>(resumes.length ? 'resume' : 'upload');
  const [resumeId, setResumeId] = useState<string>(
    preselectResumeId && resumes.some(r => r.id === preselectResumeId) ? preselectResumeId : resumes[0]?.id ?? '',
  );
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState<Locale>(defaultLanguage);
  const [consent, setConsent] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'running'>('idle');
  const [error, setError] = useState<AnalysisErrorCode | null>(null);
  // One id per attempt: a retry after a lost response returns the same saved report (no second charge).
  const requestId = useRef<string>(crypto.randomUUID());

  const resumeItems = useMemo(() => resumes.map(r => ({ value: r.id, label: r.title || a.untitled })), [resumes, a.untitled]);
  const ready = availability === 'ready' && (quota?.remaining ?? 0) > 0;
  const busy = phase !== 'idle';
  const canStart = ready && consent && !busy && (sourceType === 'resume' ? !!resumeId : !!file);

  const chooseFile = (f: File | undefined) => {
    setError(null);
    if (!f) return;
    if (!typeFromName(f.name)) return setError('unsupported_type');
    if (f.size === 0 || f.size > MAX_FILE_BYTES) return setError('unreadable');
    setFile(f);
  };

  const start = async () => {
    if (!canStart) return;
    setError(null);
    const id = requestId.current;
    try {
      let source: Record<string, string>;
      if (sourceType === 'upload' && file) {
        const fileType = typeFromName(file.name)!;
        setPhase('uploading');
        // Private bucket, the user's own folder; the server reads it, deletes it and verifies the deletion.
        const { error: uploadError } = await createClient().storage
          .from(BUCKET)
          .upload(`${userId}/analysis-${id}.${fileType}`, file, { contentType: MIME_TYPES[fileType], upsert: true });
        if (uploadError) throw new Error('upload_missing');
        source = { type: 'upload', fileType, fileName: file.name };
      } else {
        source = { type: 'resume', resumeId };
      }
      setPhase('running');
      const res = await fetch('/api/analyses', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ requestId: id, language, consent: true, source }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.id) throw new Error(body?.error?.code ?? 'internal');
      router.push(`/analysis/${body.id}`);
    } catch (e) {
      const code = codeOf(e instanceof Error ? e.message : null);
      setError(code);
      setPhase('idle');
      // A finished attempt (success or a final error) gets a new id; a lost response keeps it.
      if (code !== 'internal') requestId.current = crypto.randomUUID();
    }
  };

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
            <fieldset className="space-y-2" disabled={busy}>
              <legend className="text-[13px] font-medium text-muted-foreground">{a.source}</legend>
              <div className="grid grid-cols-2 gap-2">
                {(['resume', 'upload'] as const).map(type => (
                  <label
                    key={type}
                    className={cn(
                      'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors',
                      sourceType === type ? 'border-foreground bg-accent' : 'border-border hover:border-edge-strong',
                    )}
                  >
                    <input type="radio" name="analysis-source" value={type} checked={sourceType === type} onChange={() => { setSourceType(type); setError(null); }} className="sr-only" />
                    {type === 'resume' ? <FileTextIcon className="size-4" aria-hidden /> : <FileUpIcon className="size-4" aria-hidden />}
                    {type === 'resume' ? a.sourceResume : a.sourceUpload}
                  </label>
                ))}
              </div>
            </fieldset>

            {sourceType === 'resume' ? (
              resumes.length ? (
                <Select items={resumeItems} value={resumeId} onValueChange={v => setResumeId(String(v ?? ''))} disabled={busy}>
                  <SelectTrigger className="w-full" aria-label={a.chooseResume}>
                    <SelectValue placeholder={a.chooseResume} />
                  </SelectTrigger>
                  <SelectContent>
                    {resumeItems.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm text-muted-foreground">{a.noResumes}</p>
              )
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-border px-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{file ? file.name : a.chooseFile}</p>
                  <p className="text-xs text-muted-foreground">{a.file}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()} disabled={busy}>
                  {file ? a.changeFile : a.chooseFile}
                </Button>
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
            )}

            <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" disabled={busy}>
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
                <Checkbox checked={consent} onCheckedChange={v => setConsent(v === true)} disabled={busy} className="mt-0.5" aria-describedby="analysis-consent-details" />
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

            {error && (
              <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
                <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden /> {a.errors[error]}
              </p>
            )}

            <Button onClick={start} disabled={!canStart} className="w-full gap-2">
              {busy && <Loader2Icon className="size-4 animate-spin" aria-hidden />}
              {phase === 'uploading' ? a.uploading : phase === 'running' ? a.running : a.start}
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
