'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeftIcon, ArrowRightIcon, DownloadIcon, InfoIcon, Loader2Icon, PencilIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LinkButton } from '@/components/ui/link-button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useI18n } from '@/components/i18n/I18nProvider';
import { CATEGORY_IDS, CATEGORY_SECTION, MIN_COVERAGE, WEIGHTS, scoreBand, type ScoreBand } from '@/lib/analysis/rubric';
import type { AnalysisRecord } from '@/lib/analysis/service';
import type { ReportPdfText } from '@/lib/analysis/reportPdf';
import { cn } from '@/lib/utils';
import ScoreBadge, { BAND_TONE } from './ScoreBadge';
import SalaryInsights from '@/components/salary/SalaryInsights';
import { suggestFamily } from '@/lib/salary/estimate';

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

/** A saved analysis report. Everything shown comes from the saved record; text is rendered as plain text. */
export default function AnalysisReportView({ record, pdfText }: { record: AnalysisRecord; pdfText: ReportPdfText }) {
  const { t, f, date } = useI18n();
  const a = t.analysis;
  const r = a.report;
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

  return (
    <article lang={record.language} data-testid="analysis-report">
      <Link href="/analysis" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-3.5" aria-hidden /> {r.back}
      </Link>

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
        <div className="flex flex-wrap gap-2">
          {record.resumeId ? (
            <LinkButton href={`/resume/${record.resumeId}/edit`} className="gap-1.5"><PencilIcon className="size-4" aria-hidden /> {r.improve}</LinkButton>
          ) : record.sourceType === 'upload' ? (
            <LinkButton href="/dashboard" variant="outline" className="gap-1.5">{r.importToImprove}</LinkButton>
          ) : null}
          <Button variant="outline" onClick={downloadPdf} disabled={pdfBusy} className="gap-1.5">
            {pdfBusy ? <Loader2Icon className="size-4 animate-spin" aria-hidden /> : <DownloadIcon className="size-4" aria-hidden />}
            {pdfBusy ? r.preparingPdf : r.downloadPdf}
          </Button>
          <Button variant="ghost" onClick={() => setConfirmDelete(true)} aria-label={r.delete} className="text-muted-foreground hover:text-destructive">
            <Trash2Icon className="size-4" aria-hidden />
          </Button>
        </div>
      </header>

      <section className="mt-6 grid gap-6 rounded-xl border border-border bg-card p-5 sm:grid-cols-[auto_1fr]" aria-label={r.overall}>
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

      {report.overview && (
        <section className="mt-6">
          <h2 className="text-base font-semibold">{r.overview}</h2>
          <p className="mt-2 text-sm leading-relaxed">{report.overview}</p>
        </section>
      )}

      {(report.limitations.length > 0 || report.checks.length > 0) && (
        <List title={r.limitations} items={[...report.limitations, ...report.checks.map(c => r.checks[c])]} className="mt-4" />
      )}

      {/* 3. Eight category scores */}
      <section className="mt-8" aria-labelledby="category-scores">
        <h2 id="category-scores" className="text-base font-semibold">{r.categories}</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="category-scores">
          {CATEGORY_IDS.map(id => {
            const c = report.categories.find(x => x.id === id);
            const score = c?.assessable ? c.score : null;
            return (
              <li key={id} className="rounded-lg border border-border px-3 py-2.5">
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
        <section className="mt-8 grid gap-6 sm:grid-cols-2">
          <List title={r.allStrengths} items={report.strengths} />
          <List title={r.weaknesses} items={report.weaknesses} />
        </section>
      )}

      {/* 6–13. Feedback and recommendations per category */}
      <section className="mt-8 space-y-4">
        {report.categories.map(c => {
          const href = sectionHref(CATEGORY_SECTION[c.id]);
          return (
            <div key={c.id} id={`category-${c.id}`} className="scroll-mt-20 rounded-xl border border-border p-5">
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
              <li key={i} className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2">
                <div>
                  <p className="text-[13px] font-medium text-muted-foreground">{r.original}</p>
                  <p className="mt-1 text-sm leading-relaxed">{w.original}</p>
                </div>
                <div>
                  <p className="text-[13px] font-medium text-muted-foreground">{r.suggestion}</p>
                  <p className="mt-1 text-sm leading-relaxed">{w.suggestion}</p>
                  {w.note && <p className="mt-1 text-xs text-muted-foreground">{w.note}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 15–16. Prioritized action plan with builder links */}
      {report.actionPlan.length > 0 && (
        <section className="mt-8">
          <h2 className="text-base font-semibold">{r.actionPlan}</h2>
          <ol className="mt-3 space-y-2">
            {report.actionPlan.map((p, i) => {
              const href = sectionHref(p.section);
              return (
                <li key={i} className="flex flex-wrap items-start gap-3 rounded-lg border border-border px-4 py-3">
                  <span className={cn('rounded-full border px-2 py-0.5 text-xs font-medium',
                    p.priority === 'high' ? 'border-destructive/40 text-destructive' : p.priority === 'medium' ? 'border-warning/40 text-warning' : 'border-border text-muted-foreground')}>
                    {a.priority[p.priority]}
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="text-muted-foreground">{a.categories[p.category]}: </span>{p.action}
                  </span>
                  {href && p.section && <Link href={href} className="text-sm font-medium hover:underline">{r.openSection}</Link>}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* v1.3.5: salary benchmarks (official data, computed in code), then AI career guidance from the same report */}
      <section className="mt-8" aria-labelledby="salary-estimates">
        <h2 id="salary-estimates" className="text-base font-semibold">{r.salaryTitle}</h2>
        <p className="mt-1 mb-3 text-sm text-muted-foreground">{t.salary.intro}</p>
        <SalaryInsights initialFamily={report.careerPositioning?.jobFamily ?? suggestFamily(record.sourceLabel)} suggested />
      </section>

      <section className="mt-8" aria-labelledby="career-positioning" data-testid="career-positioning">
        <h2 id="career-positioning" className="text-base font-semibold">{r.career.title}</h2>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground"><InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />{r.career.guidance}</p>
        {report.careerPositioning === undefined ? (
          <p className="mt-3 text-sm text-muted-foreground">{r.career.oldReport}</p>
        ) : report.careerPositioning === null ? (
          <p className="mt-3 text-sm text-muted-foreground">{r.career.none}</p>
        ) : (
          <div className="mt-3 space-y-4 rounded-xl border border-border p-4">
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
              <li key={i} className="rounded-lg border border-border px-4 py-3 text-sm">
                <p>{m.action}</p>
                {m.reason && <p className="mt-1 text-xs text-muted-foreground">{f(r.market.why, { reason: m.reason })}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8 rounded-xl border border-border p-4 text-xs text-muted-foreground">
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
