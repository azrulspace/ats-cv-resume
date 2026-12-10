'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangleIcon, ArrowLeftIcon, ArrowRightIcon, CheckIcon, CopyIcon, DownloadIcon, FileUpIcon, InfoIcon, Loader2Icon, PencilIcon, RotateCcwIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LinkButton } from '@/components/ui/link-button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useI18n } from '@/components/i18n/I18nProvider';
import { CATEGORY_IDS, CATEGORY_SECTION, MIN_COVERAGE, WEIGHTS, scoreBand, type ScoreBand } from '@/lib/analysis/rubric';
import type { AnalysisRecord, AnalysisSummary, Freshness } from '@/lib/analysis/service';
import type { ReportPdfText } from '@/lib/analysis/reportPdf';
import { cn } from '@/lib/utils';
import ScoreBadge, { BAND_TONE } from './ScoreBadge';
import SalaryInsights from '@/components/salary/SalaryInsights';
import { suggestFamily } from '@/lib/salary/estimate';
import { SECTION_TITLES } from '@/lib/i18n/document';
import type { SectionType } from '@/types/resume';
import { CareerLevelCard, ExperienceSection, SummarySection } from './WritingReport';
import { SENIORITIES, type Seniority } from '@/lib/salary/estimate';

function List({ title, items, className }: { title: string; items: string[]; className?: string }) {
  if (!items.length) return null;
  return (
    <div className={className}>
      <h4 className="text-[13px] font-medium text-muted-foreground">{title}</h4>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed">
        {items.map((item, i) => <li key={i}>{item}</li>)}
      </ul>
    </div>
  );
}

/** Same look for every block of the report: a filled card on the page background. */
const CARD = 'rounded-xl border border-border bg-card';

function CopyButton({ text, label, done }: { text: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked: nothing to do */ }
      }}
    >
      {copied ? <CheckIcon className="size-3.5" aria-hidden /> : <CopyIcon className="size-3.5" aria-hidden />}
      {copied ? done : label}
    </Button>
  );
}

/** A saved analysis report. Everything shown comes from the saved record; text is rendered as plain text. */
export default function AnalysisReportView({ record, pdfText, freshness = 'unknown', history = [] }: {
  record: AnalysisRecord;
  pdfText: ReportPdfText;
  /** Whether the linked resume still matches what this report read (v1.4.1). */
  freshness?: Freshness;
  /** Reports of the same resume, newest first. */
  history?: AnalysisSummary[];
}) {
  const { t, f, date } = useI18n();
  const a = t.analysis;
  const r = a.report;
  const u = t.improve;
  const isOld = record.report.schemaVersion < 4;
  const level = record.report.careerLevel;
  const initialSeniority: Seniority | null = level && (SENIORITIES as readonly string[]).includes(level.level) ? level.level as Seniority : null;
  const analyzeHref = record.resumeId ? `/analysis?resume=${record.resumeId}` : '/analysis';
  const router = useRouter();
  const { report } = record;
  const [pdfBusy, setPdfBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

  const sectionHref = (section: string | null | undefined) =>
    record.resumeId && section ? `/resume/${record.resumeId}/edit?section=${section}` : record.resumeId ? `/resume/${record.resumeId}/edit` : null;

  const downloadPdf = async () => {
    setPdfBusy(true);
    try {
      // Loaded on demand: the PDF library is large.
      const { downloadReportPdf } = await import('@/lib/analysis/reportPdf');
      await downloadReportPdf({
        language: record.language, createdAt: record.createdAt, sourceLabel: record.sourceLabel || a.fromUpload,
        overallScore: record.overallScore, coverage: record.coverage, rubricVersion: record.rubricVersion, model: record.model, report,
      }, pdfText);
    } finally {
      setPdfBusy(false);
    }
  };

  const remove = async () => {
    setDeleteError(false);
    const res = await fetch(`/api/analyses/${record.id}`, { method: 'DELETE' });
    if (!res.ok) {
      setDeleteError(true);
      return;
    }
    setConfirmDelete(false);
    router.push('/analysis');
    router.refresh();
  };

  const band = (s: number) => a.bands[scoreBand(s)];
  // Section names as they appear in the resume itself (the report's language).
  const sectionTitle = (section: string) => SECTION_TITLES[record.language][section as SectionType] ?? section;

  return (
    <article lang={record.language} data-testid="analysis-report">
      <div className="flex items-center justify-between gap-2">
        <Link href="/analysis" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-3.5" aria-hidden /> {r.back}
        </Link>
        {/* Delete stays out of the main actions so it isn't pressed by mistake. */}
        <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)} className="gap-1.5 text-muted-foreground hover:text-destructive">
          <Trash2Icon className="size-4" aria-hidden /> {r.delete}
        </Button>
      </div>

      {/* 1. Overview and overall score */}
      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-[-0.02em]">{record.sourceLabel || a.fromUpload}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {f(r.analyzed, { date: date(record.createdAt, { day: 'numeric', month: 'long', year: 'numeric' }) })}
            {' · '}{record.sourceType === 'upload' ? a.fromUpload : a.sourceResume}
            {' · '}{a.languages[record.language]}
            {' · '}{r.rubric} {record.rubricVersion}
          </p>
          <p className="mt-1 text-xs text-muted-foreground" data-testid="analysis-saved-note">{r.saved}</p>
        </div>
        {/* One primary action (go and fix it), then analyze again and the download. */}
        <div className="flex flex-wrap items-center gap-2" data-testid="report-actions">
          {record.resumeId ? (
            <LinkButton href={`/resume/${record.resumeId}/edit?panel=analysis`} className="gap-1.5"><PencilIcon className="size-4" aria-hidden /> {u.actions.openBuilder}</LinkButton>
          ) : record.sourceType === 'upload' ? (
            <LinkButton href="/dashboard?new=import" className="gap-1.5"><FileUpIcon className="size-4" aria-hidden /> {u.actions.saveToLibrary}</LinkButton>
          ) : null}
          <LinkButton href={analyzeHref} variant="outline" className="gap-1.5" data-testid="analyze-again">
            <RotateCcwIcon className="size-4" aria-hidden /> {freshness === 'outdated' ? u.actions.analyzeLatest : u.actions.analyzeAgain}
          </LinkButton>
          <Button variant="outline" onClick={downloadPdf} disabled={pdfBusy} className="gap-1.5">
            {pdfBusy ? <Loader2Icon className="size-4 animate-spin" aria-hidden /> : <DownloadIcon className="size-4" aria-hidden />}
            {pdfBusy ? r.preparingPdf : r.downloadPdf}
          </Button>
        </div>
      </header>
      {!record.resumeId && record.sourceType === 'upload' && (
        <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground"><InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />{u.actions.saveToLibraryNote}</p>
      )}
      {record.resumeId && record.sourceType === 'upload' && (
        <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground"><CheckIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />{u.actions.savedToLibrary}</p>
      )}
      {freshness === 'outdated' && (
        <div role="status" className="mt-4 flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/5 p-3 text-sm" data-testid="report-outdated">
          <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <div>
            <p className="font-medium">{u.freshness.outdatedTitle}</p>
            <p className="text-muted-foreground">{u.freshness.outdatedText}</p>
          </div>
        </div>
      )}
      {freshness === 'current' && <p className="mt-3 text-xs text-success" data-testid="report-current">{u.freshness.current}</p>}
      {freshness === 'unknown' && record.resumeId && <p className="mt-3 text-xs text-muted-foreground">{u.freshness.unknown}</p>}

      <section className={cn(CARD, 'mt-6 grid gap-6 p-5 sm:grid-cols-[auto_1fr]')} aria-label={r.overall}>
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">{r.overall}</p>
          <ScoreBadge score={record.overallScore} size="lg" className="mt-1" />
          <p className={cn('text-sm font-medium', record.overallScore === null ? 'text-muted-foreground' : BAND_TONE[scoreBand(record.overallScore)])}>
            {record.overallScore === null ? a.notScored : `${r.outOf} · ${band(record.overallScore)}`}
          </p>
        </div>
        {/* 2. Coverage and limitations */}
        <div className="space-y-2 text-sm">
          <h2 className="font-medium">{r.coverage}</h2>
          <p className="text-muted-foreground">
            {record.overallScore === null ? f(r.coverageNoScore, { min: MIN_COVERAGE }) : f(r.coverageText, { coverage: record.coverage })}
          </p>
          <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
            <InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {a.disclaimer}
          </p>
        </div>
      </section>

      {/* What to fix first: the action plan with where each change goes, so the user can act on it. */}
      {report.actionPlan.length > 0 && (
        <section className="mt-8" aria-labelledby="fix-first" data-testid="fix-first">
          <h2 id="fix-first" className="text-base font-semibold">{r.fixFirst}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{r.fixFirstNote}</p>
          <ol className="mt-3 space-y-2">
            {report.actionPlan.map((p, i) => {
              const href = sectionHref(p.section);
              return (
                <li key={i} className={cn(CARD, 'p-4')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn('rounded-full border px-2 py-0.5 text-xs font-medium',
                      p.priority === 'high' ? 'border-destructive/40 text-destructive' : p.priority === 'medium' ? 'border-warning/40 text-warning' : 'border-border text-muted-foreground')}>
                      {a.priority[p.priority]}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {p.section ? f(r.inSection, { section: sectionTitle(p.section) }) : a.categories[p.category]}
                    </span>
                    {href && p.section && <Link href={href} className="ml-auto text-xs font-medium hover:underline">{r.openSection}</Link>}
                  </div>
                  <p className="mt-2 text-sm font-medium leading-relaxed">{p.action}</p>
                  {p.quote && (
                    <div className={cn('mt-3 grid gap-2', p.suggestion && 'sm:grid-cols-2')}>
                      <div className="rounded-lg bg-muted/60 p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{r.find}</p>
                        <p className="mt-1 text-sm leading-relaxed">“{p.quote}”</p>
                      </div>
                      {p.suggestion && (
                        <div className="rounded-lg border border-success/30 bg-success/5 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[11px] font-medium uppercase tracking-wide text-success">{r.changeTo}</p>
                            <CopyButton text={p.suggestion} label={r.copy} done={r.copied} />
                          </div>
                          <p className="mt-1 text-sm leading-relaxed">{p.suggestion}</p>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {(report.overview || report.limitations.length > 0 || report.checks.length > 0) && (
        <section className={cn(CARD, 'mt-8 p-5')}>
          {report.overview && (
            <>
              <h2 className="text-base font-semibold">{r.overview}</h2>
              <p className="mt-2 text-sm leading-relaxed">{report.overview}</p>
            </>
          )}
          {(report.limitations.length > 0 || report.checks.length > 0) && (
            <List title={r.limitations} items={[...report.limitations, ...report.checks.map(c => r.checks[c])]} className={report.overview ? 'mt-4' : ''} />
          )}
        </section>
      )}

      {/* 3. Eight category scores */}
      <section className="mt-8" aria-labelledby="category-scores">
        <h2 id="category-scores" className="text-base font-semibold">{r.categories}</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="category-scores">
          {CATEGORY_IDS.map(id => {
            const c = report.categories.find(x => x.id === id);
            const score = c?.assessable ? c.score : null;
            return (
              <li key={id} className="rounded-lg border border-border bg-card px-3 py-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <a href={`#category-${id}`} className="text-sm font-medium hover:underline">{a.categories[id]}</a>
                  <span className="text-xs text-muted-foreground">{f(r.weight, { weight: WEIGHTS[id] })}</span>
                </div>
                {score === null || score === undefined ? (
                  <p className="mt-1 text-sm text-muted-foreground">{r.notAssessable}</p>
                ) : (
                  <>
                    <p className={cn('mt-1 text-sm font-medium tabular-nums', BAND_TONE[scoreBand(score)])}>{score} · {band(score)}</p>
                    <div className="mt-1.5 h-1.5 rounded-full bg-muted" aria-hidden>
                      <div className="h-full rounded-full bg-foreground/70" style={{ width: `${score}%` }} />
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* 4–5. Strengths and weaknesses */}
      {(report.strengths.length > 0 || report.weaknesses.length > 0) && (
        <section className={cn(CARD, 'mt-8 grid gap-6 p-5 sm:grid-cols-2')}>
          <List title={r.allStrengths} items={report.strengths} />
          <List title={r.weaknesses} items={report.weaknesses} />
        </section>
      )}

      {/* v1.4.1: the Builder's writing standards, then resume length and work experience */}
      <SummarySection summary={report.summary} />
      <ExperienceSection experience={report.experience} length={report.length} />

      {/* 6–13. Feedback and recommendations per category */}
      <section className="mt-8 space-y-4">
        {report.categories.map(c => {
          const href = sectionHref(CATEGORY_SECTION[c.id]);
          return (
            <div key={c.id} id={`category-${c.id}`} className={cn(CARD, 'scroll-mt-20 p-5')}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold">{a.categories[c.id]}</h3>
                <span className="text-sm">
                  {c.assessable && c.score !== null
                    ? <span className={cn('font-medium tabular-nums', BAND_TONE[scoreBand(c.score)])}>{c.score} · {band(c.score)}</span>
                    : <span className="text-muted-foreground">{r.notAssessable}</span>}
                  <span className="ml-2 text-xs text-muted-foreground">{f(r.confidence, { level: a.confidence[c.confidence] })}</span>
                </span>
              </div>
              {c.rationale && <p className="mt-2 text-sm leading-relaxed">{c.rationale}</p>}
              {!c.assessable && <p className="mt-2 text-sm text-muted-foreground">{c.limitations || r.notAssessableNote}</p>}
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <List title={r.evidence} items={c.evidence} />
                <List title={r.strengths} items={c.strengths} />
                <List title={r.issues} items={c.issues} />
                <List title={r.recommendations} items={c.recommendations} />
              </div>
              {c.assessable && c.limitations && <p className="mt-3 text-xs text-muted-foreground">{c.limitations}</p>}
              {href && CATEGORY_SECTION[c.id] && (
                <Link href={href} className="mt-3 inline-flex items-center gap-1 text-sm font-medium hover:underline">
                  {r.openSection} <ArrowRightIcon className="size-3.5" aria-hidden />
                </Link>
              )}
            </div>
          );
        })}
      </section>

      {/* 14. Fact-preserving rewrites */}
      {report.rewrites.length > 0 && (
        <section className="mt-8">
          <h2 className="text-base font-semibold">{r.rewrites}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{r.rewritesNote}</p>
          <ul className="mt-3 space-y-3">
            {report.rewrites.map((w, i) => (
              <li key={i} className={cn(CARD, 'grid gap-3 p-4 sm:grid-cols-2')}>
                <p className="text-xs text-muted-foreground sm:col-span-2">{f(r.inSection, { section: sectionTitle(w.section) })}</p>
                <div>
                  <p className="text-[13px] font-medium text-muted-foreground">{r.original}</p>
                  <p className="mt-1 text-sm leading-relaxed">{w.original}</p>
                </div>
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13px] font-medium text-muted-foreground">{r.suggestion}</p>
                    <CopyButton text={w.suggestion} label={r.copy} done={r.copied} />
                  </div>
                  <p className="mt-1 text-sm leading-relaxed">{w.suggestion}</p>
                  {w.note && <p className="mt-1 text-xs text-muted-foreground">{w.note}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* v1.3.5: salary benchmarks (official data, computed in code), then AI career guidance from the same report */}
      <section className="mt-8 space-y-3" aria-labelledby="salary-estimates" data-testid="career-level-salary">
        <h2 id="salary-estimates" className="text-base font-semibold">{r.salaryTitle}</h2>
        <CareerLevelCard level={level} isOld={isOld} />
        <p className="text-sm text-muted-foreground">{u.salaryIntro}</p>
        <SalaryInsights
          // The AI's job family first, then what the report says about the current role, then the file or resume name.
          initialFamily={report.careerPositioning?.jobFamily ?? suggestFamily(report.careerPositioning?.currentScope) ?? suggestFamily(record.sourceLabel)}
          initialSeniority={initialSeniority}
          suggested
          fromResume={!!initialSeniority}
        />
      </section>

      <section className="mt-8" aria-labelledby="career-positioning" data-testid="career-positioning">
        <h2 id="career-positioning" className="text-base font-semibold">{r.career.title}</h2>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground"><InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />{r.career.guidance}</p>
        {report.careerPositioning === undefined ? (
          <p className="mt-3 text-sm text-muted-foreground">{r.career.oldReport}</p>
        ) : report.careerPositioning === null ? (
          <p className="mt-3 text-sm text-muted-foreground">{r.career.none}</p>
        ) : (
          <div className={cn(CARD, 'mt-3 space-y-4 p-4')}>
            <div>
              <h3 className="text-[13px] font-medium text-muted-foreground">{r.career.currentScope}</h3>
              <p className="mt-1 text-sm leading-relaxed">{report.careerPositioning.currentScope}</p>
            </div>
            <List title={r.career.basedOn} items={report.careerPositioning.evidence.map(e => `“${e}”`)} />
            {report.careerPositioning.nextRoles.length > 0 && (
              <div>
                <h3 className="text-[13px] font-medium text-muted-foreground">{r.career.nextRoles}</h3>
                <ul className="mt-2 grid gap-3 sm:grid-cols-2">
                  {report.careerPositioning.nextRoles.map((role, i) => (
                    <li key={i} className="rounded-lg border border-border p-3">
                      <p className="font-medium">{role.title}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{role.rationale}</p>
                      <List title={r.career.gaps} items={role.gaps} className="mt-2" />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <List title={r.career.missingContext} items={report.careerPositioning.missingContext} />
          </div>
        )}
      </section>

      {report.marketPositioning && report.marketPositioning.length > 0 && (
        <section className="mt-8" aria-labelledby="market-positioning" data-testid="market-positioning">
          <h2 id="market-positioning" className="text-base font-semibold">{r.market.title}</h2>
          <ul className="mt-3 space-y-2">
            {report.marketPositioning.map((m, i) => (
              <li key={i} className={cn(CARD, 'px-4 py-3 text-sm')}>
                <p>{m.action}</p>
                {m.reason && <p className="mt-1 text-xs text-muted-foreground">{f(r.market.why, { reason: m.reason })}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {history.length > 1 && (
        <section className="mt-8" aria-labelledby="report-history" data-testid="report-history">
          <h2 id="report-history" className="text-base font-semibold">{u.history.title}</h2>
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
            {history.map(h => (
              <li key={h.id}>
                {h.id === record.id ? (
                  <span className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <ScoreBadge score={h.overallScore} size="sm" className="w-8 justify-center" />
                    <span className="flex-1">{date(h.createdAt)}</span>
                    <span className="text-xs text-muted-foreground">{u.history.viewing}</span>
                  </span>
                ) : (
                  <Link href={`/analysis/${h.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-accent">
                    <ScoreBadge score={h.overallScore} size="sm" className="w-8 justify-center" />
                    <span className="flex-1">{date(h.createdAt)}</span>
                    <ArrowRightIcon className="size-3.5 text-muted-foreground" aria-hidden />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={cn(CARD, 'mt-8 p-4 text-xs text-muted-foreground')}>
        <h2 className="font-medium text-foreground">{r.scoreDefinitions}</h2>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {(Object.keys(a.bands) as ScoreBand[]).map(b => <li key={b}><span className="tabular-nums">{a.bandRanges[b]}</span> {a.bands[b]}</li>)}
        </ul>
        <p className="mt-2">{r.model}: {record.model} · {record.promptVersion}</p>
      </section>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{r.deleteTitle}</DialogTitle>
            <DialogDescription>{r.deleteText}</DialogDescription>
          </DialogHeader>
          {deleteError && <p role="alert" className="text-sm text-destructive">{r.deleteFailed}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>{t.common.cancel}</Button>
            <Button variant="destructive" onClick={remove}>{t.common.delete}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  );
}
