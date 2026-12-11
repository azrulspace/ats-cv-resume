'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangleIcon, ArrowRightIcon, CheckIcon, ExternalLinkIcon, Loader2Icon, RotateCcwIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useI18n } from '@/components/i18n/I18nProvider';
import { useResumeStore } from '@/lib/store/resumeStore';
import type { AnalysisRecord, AnalysisSummary } from '@/lib/analysis/service';
import { ANALYSIS_TEXT_LIMIT, contentHash, resumeToText } from '@/lib/analysis/resumeText';
import { appliedContent, hasPlaceholder, locateText, type TextLocation } from '@/lib/analysis/apply';
import { runAnalysisRequest } from '@/lib/analysis/client';
import type { AnalysisErrorCode } from '@/lib/analysis/errors';
import type { AnalysisStage } from '@/lib/analysis/stages';
import { toResumeLanguage, SECTION_TITLES } from '@/lib/i18n/document';
import { scoreBand } from '@/lib/analysis/rubric';
import AnalysisProgress, { type StageState } from '@/components/analysis/AnalysisProgress';
import ScoreBadge from '@/components/analysis/ScoreBadge';
import { CareerLevelCard, CopyText, LengthSection, RecommendedBullets, SkillsSection, SummarySection } from '@/components/analysis/WritingReport';
import SalarySnapshot from '@/components/salary/SalarySnapshot';
import { suggestFamily } from '@/lib/salary/estimate';
import type { EntryContent, Resume, SectionType } from '@/types/resume';
import { cn } from '@/lib/utils';

/** What the editor page loads for the panel (v1.4.1). */
export interface BuilderAnalysis {
  latest: AnalysisRecord | null;
  history: AnalysisSummary[];
  ai: { available: boolean; remaining: number };
  /** Open the panel on load (`?panel=analysis`, from the report's "Open in Resume Builder"). */
  openOnLoad: boolean;
}

type Freshness = 'current' | 'outdated' | 'unknown';

const PANEL_TABS = ['overview', 'summary', 'experience', 'skills', 'sections', 'salary'] as const;
type PanelTab = (typeof PANEL_TABS)[number];

/**
 * The analysis report beside the editor: score, whether it still matches the resume, what to fix
 * first, the summary review and bullet rewrites. Non-modal (the form stays usable) and closable
 * without leaving the builder. Suggestions are applied only after the user confirms, with Undo.
 */
export default function AnalysisPanel({ resume, analysis, open, onOpenChange }: {
  resume: Resume;
  analysis: BuilderAnalysis;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, f, date, locale } = useI18n();
  const u = t.improve;
  const p = u.panel;
  const a = t.analysis;
  const router = useRouter();
  const { setActiveSectionId, updateSummary, updateEntry, previewPages } = useResumeStore();
  const record = analysis.latest;
  const freshness = useFreshness(resume, record);

  const [pending, setPending] = useState<{ original: string; suggestion: string; location: TextLocation } | null>(null);
  const [undo, setUndo] = useState<{ location: TextLocation } | null>(null);
  const [consent, setConsent] = useState(false);
  const [running, setRunning] = useState(false);
  const [stages, setStages] = useState<StageState>({});
  const [error, setError] = useState<AnalysisErrorCode | null>(null);
  const requestId = useRef<string>(crypto.randomUUID());

  const write = (location: TextLocation, content: EntryContent) =>
    location.kind === 'summary' ? updateSummary(location.sectionId, content) : updateEntry(location.sectionId, location.entryId, content);

  const confirmApply = () => {
    if (!pending) return;
    write(pending.location, appliedContent(pending.location, pending.original, pending.suggestion) as EntryContent);
    setUndo({ location: pending.location });
    setPending(null);
  };
  const undoApply = () => {
    if (!undo) return;
    write(undo.location, undo.location.content as EntryContent);
    setUndo(null);
  };

  const goTo = (sectionType: string | null | undefined) => {
    const section = sectionType ? resume.sections.find(s => s.section_type === sectionType) : undefined;
    if (section) setActiveSectionId(section.id);
  };

  const applyControls = (original: string, suggestion: string) => {
    const location = locateText(resume, original);
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {location ? (
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setPending({ original, suggestion, location })} data-testid="apply-suggestion">
            {p.apply}
          </Button>
        ) : <span className="text-xs text-muted-foreground">{p.notInResume}</span>}
        {location && hasPlaceholder(suggestion) && <span className="text-xs text-muted-foreground">{p.placeholders}</span>}
      </div>
    );
  };

  const analyze = async () => {
    if (running || !consent) return;
    setRunning(true);
    setError(null);
    setStages({});
    const outcome = await runAnalysisRequest(
      {
        requestId: requestId.current,
        language: locale,
        consent: true,
        source: { type: 'resume', resumeId: resume.id, ...(previewPages ? { pageCount: previewPages } : {}) },
      },
      (stage: AnalysisStage, status) => setStages(prev => ({ ...prev, [stage]: status })),
    );
    if (outcome.ok || !outcome.lost) requestId.current = crypto.randomUUID();
    setRunning(false);
    if (outcome.ok) {
      setStages({});
      setConsent(false);
      router.refresh();
    } else {
      setError(outcome.lost ? 'internal' : outcome.code);
    }
  };

  const report = record?.report;
  const [tab, setTab] = useState<PanelTab>('overview');
  const sectionTitle = (s: string) => SECTION_TITLES[toResumeLanguage(resume.language)][s as SectionType] ?? s;

  return (
    <Sheet open={open} onOpenChange={onOpenChange} modal={false} disablePointerDismissal>
      <SheetContent side="right" showOverlay={false} className="gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-[520px]" data-testid="analysis-panel">
        <SheetHeader className="border-b border-border p-5 pr-12">
          <SheetTitle>{p.title}</SheetTitle>
          <SheetDescription>{record ? f(p.latest, { date: date(record.createdAt, { day: 'numeric', month: 'long', year: 'numeric' }) }) : p.none}</SheetDescription>
        </SheetHeader>

        <div className="space-y-6 p-5">
          {undo && (
            <p role="status" className="flex items-center justify-between gap-2 rounded-lg border border-success/30 bg-success/5 px-3 py-2 text-sm">
              <span className="flex items-center gap-1.5"><CheckIcon className="size-4 text-success" aria-hidden />{p.applied}</span>
              <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={undoApply}><RotateCcwIcon className="size-3.5" aria-hidden />{p.undo}</Button>
            </p>
          )}

          {record && report && (
            <section className="space-y-3">
              <div className="flex items-center gap-4">
                <ScoreBadge score={record.overallScore} size="lg" />
                <div className="min-w-0 text-sm">
                  <p className="font-medium">{record.overallScore === null ? a.notScored : a.bands[scoreBand(record.overallScore)]}</p>
                  <p className="text-xs text-muted-foreground">{f(a.coverageShort, { coverage: record.coverage })}</p>
                </div>
              </div>
              {freshness === 'outdated' ? (
                <p className="flex items-start gap-1.5 rounded-lg border border-warning/40 bg-warning/5 p-2.5 text-xs" data-testid="panel-outdated">
                  <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
                  <span><span className="font-medium">{u.freshness.outdatedTitle}.</span> {u.freshness.outdatedText}</span>
                </p>
              ) : freshness === 'current' ? (
                <p className="text-xs text-success" data-testid="panel-current">{u.freshness.current}</p>
              ) : <p className="text-xs text-muted-foreground">{u.freshness.unknown}</p>}
              <Link href={`/analysis/${record.id}`} className="inline-flex items-center gap-1 text-sm font-medium hover:underline">
                {p.openFull} <ExternalLinkIcon className="size-3.5" aria-hidden />
              </Link>
            </section>
          )}

          {/* Analyze (again) without leaving the builder. */}
          <section className="space-y-3 rounded-lg border border-border p-3">
            {!analysis.ai.available ? <p className="text-sm text-muted-foreground">{p.unavailableAi}</p> : analysis.ai.remaining <= 0 ? (
              <p className="text-sm text-muted-foreground">{a.errors.quota_exceeded}</p>
            ) : (
              <>
                <label className="flex cursor-pointer items-start gap-2 text-sm">
                  <Checkbox checked={consent} onCheckedChange={v => setConsent(v === true)} disabled={running} className="mt-0.5" />
                  <span>{p.consent} <span className="text-xs text-muted-foreground">{p.quota}</span></span>
                </label>
                <Button onClick={analyze} disabled={!consent || running} className="w-full gap-2" variant={record ? 'outline' : 'default'} data-testid="panel-analyze">
                  {running ? <Loader2Icon className="size-4 animate-spin" aria-hidden /> : <RotateCcwIcon className="size-4" aria-hidden />}
                  {running ? p.analyzing : !record ? p.analyze : freshness === 'outdated' ? u.actions.analyzeLatest : u.actions.analyzeAgain}
                </Button>
                {(running || Object.keys(stages).length > 0) && (
                  <AnalysisProgress stages={stages} failed={!!error} include={['validating', 'extracting', 'structure', 'writing', 'scoring', 'salary', 'report', 'saving']} />
                )}
                {error && <p role="alert" className="text-sm text-destructive">{a.errors[error]}</p>}
              </>
            )}
          </section>

          {report && (
            <div className="space-y-4">
              <div role="tablist" aria-label={p.title} className="flex flex-wrap gap-1.5" data-testid="panel-tabs">
                {PANEL_TABS.map(id => (
                  <button
                    key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} data-testid={`panel-tab-${id}`}
                    className={cn('rounded-full border px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                      tab === id ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:text-foreground')}
                  >
                    {p.tabs[id]}
                  </button>
                ))}
              </div>

              {tab === 'overview' && (
                <div className="space-y-6" role="tabpanel">
                  {report.actionPlan.length > 0 && (
                    <section aria-labelledby="panel-fix-first">
                      <h3 id="panel-fix-first" className="text-sm font-semibold">{p.fixFirst}</h3>
                      <ol className="mt-2 space-y-2">
                        {report.actionPlan.slice(0, 6).map((item, i) => (
                          <li key={i} className="rounded-lg border border-border p-3 text-sm">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={cn('rounded-full border px-1.5 text-[11px] font-medium',
                                item.priority === 'high' ? 'border-destructive/40 text-destructive' : item.priority === 'medium' ? 'border-warning/40 text-warning' : 'border-border text-muted-foreground')}>
                                {a.priority[item.priority]}
                              </span>
                              {item.section && <span className="text-xs text-muted-foreground">{sectionTitle(item.section)}</span>}
                              {item.section && resume.sections.some(s => s.section_type === item.section) && (
                                <button type="button" onClick={() => goTo(item.section)} className="ml-auto inline-flex items-center gap-1 text-xs font-medium hover:underline">
                                  {p.goTo} <ArrowRightIcon className="size-3" aria-hidden />
                                </button>
                              )}
                            </div>
                            <p className="mt-1.5 font-medium">{item.action}</p>
                            {item.quote && <p className="mt-1 text-xs text-muted-foreground">“{item.quote}”</p>}
                            {item.quote && item.suggestion && (
                              <div className="mt-2 rounded-md border border-success/30 bg-success/5 p-2">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-sm">{item.suggestion}</p>
                                  <CopyText text={item.suggestion} />
                                </div>
                                {applyControls(item.quote, item.suggestion)}
                              </div>
                            )}
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}

                  {report.weaknesses.length > 0 && (
                    <section aria-labelledby="panel-issues">
                      <h3 id="panel-issues" className="text-sm font-semibold">{p.keyIssues}</h3>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{report.weaknesses.slice(0, 5).map((w, i) => <li key={i}>{w}</li>)}</ul>
                    </section>
                  )}

                </div>
              )}

              {tab === 'summary' && (
                <div role="tabpanel" className="-mt-8">
                  <SummarySection
                    summary={report.summary}
                    actions={report.summary?.suggestion ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {applyControls(report.summary.text ?? '', report.summary.suggestion)}
                        <button type="button" onClick={() => goTo('summary')} className="mt-2 text-xs font-medium hover:underline">{p.goTo}</button>
                      </div>
                    ) : null}
                  />
                </div>
              )}

              {tab === 'experience' && (
                <div role="tabpanel" className="space-y-3">
                  <LengthSection length={report.length} />
                  {report.experience === undefined ? <p className="text-sm text-muted-foreground">{u.oldReport}</p>
                    : report.experience === null ? <p className="text-sm text-muted-foreground">{u.unavailable}</p>
                    : report.experience.entries.map((e, i) => (
                      <div key={i} className="rounded-lg border border-border p-3" data-testid="panel-experience-entry">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium">{e.title}{e.organization ? ` · ${e.organization}` : ''}</p>
                          <button type="button" onClick={() => goTo('experience')} className="shrink-0 text-xs font-medium hover:underline">{p.goTo}</button>
                        </div>
                        {e.reason && <p className="mt-1 text-xs text-muted-foreground">{u.experience.actions[e.action]}: {e.reason}</p>}
                        {e.recommended && e.recommended.length > 0 && <RecommendedBullets entry={e} />}
                        {/* 1.4.1 reports: one rewrite per original bullet, which can be applied. */}
                        {e.bullets.filter(b => b.suggestion).map((b, j) => (
                          <div key={j} className="mt-2 rounded-md border border-border p-2 text-sm">
                            <p className="text-muted-foreground line-through decoration-muted-foreground/40">{b.original}</p>
                            <div className="mt-1 flex items-start justify-between gap-2"><p>{b.suggestion}</p><CopyText text={b.suggestion as string} /></div>
                            {applyControls(b.original, b.suggestion as string)}
                          </div>
                        ))}
                      </div>
                    ))}
                </div>
              )}

              {tab === 'skills' && <div role="tabpanel"><SkillsSection skills={report.skills} compact /></div>}

              {tab === 'sections' && (
                <div role="tabpanel" className="space-y-2">
                  <p className="text-xs text-muted-foreground">{p.sectionsIntro}</p>
                  {report.categories.map(c => (
                    <details key={c.id} className="rounded-lg border border-border p-3 text-sm" data-testid="panel-category">
                      <summary className="flex cursor-pointer items-center justify-between gap-2 font-medium">
                        <span>{a.categories[c.id]}</span>
                        <span className="text-xs tabular-nums text-muted-foreground">{c.assessable && c.score !== null ? `${c.score} · ${a.bands[scoreBand(c.score)]}` : a.report.notAssessable}</span>
                      </summary>
                      {c.rationale && <p className="mt-2 leading-relaxed">{c.rationale}</p>}
                      {c.issues.length > 0 && <><p className="mt-2 text-xs font-medium text-muted-foreground">{a.report.issues}</p><ul className="list-disc pl-5">{c.issues.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
                      {c.recommendations.length > 0 && <><p className="mt-2 text-xs font-medium text-muted-foreground">{a.report.recommendations}</p><ul className="list-disc pl-5">{c.recommendations.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
                    </details>
                  ))}
                </div>
              )}

              {tab === 'salary' && (
                <div role="tabpanel" className="space-y-3">
                  <CareerLevelCard level={report.careerLevel} isOld={report.schemaVersion < 4} />
                  <SalarySnapshot
                    compact
                    level={report.careerLevel}
                    jobFamily={report.careerPositioning?.jobFamily ?? suggestFamily(report.careerPositioning?.currentScope) ?? suggestFamily(record?.sourceLabel)}
                  />
                </div>
              )}
            </div>
          )}

          {analysis.history.length > 0 && (
            <section aria-labelledby="panel-history">
              <h3 id="panel-history" className="text-sm font-semibold">{p.history}</h3>
              <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
                {analysis.history.map(h => (
                  <li key={h.id}>
                    <Link href={`/analysis/${h.id}`} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-accent">
                      <ScoreBadge score={h.overallScore} size="sm" className="w-8 justify-center" />
                      <span className="flex-1">{date(h.createdAt)}</span>
                      <ArrowRightIcon className="size-3.5 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <Dialog open={!!pending} onOpenChange={o => { if (!o) setPending(null); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{p.applyTitle}</DialogTitle>
              <DialogDescription>{p.applyText}</DialogDescription>
            </DialogHeader>
            {pending && (
              <div className="space-y-2 text-sm">
                <p className="rounded-md bg-muted/60 p-2 text-muted-foreground">{pending.original}</p>
                <p className="rounded-md border border-success/30 bg-success/5 p-2">{pending.suggestion}</p>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setPending(null)}>{t.common.cancel}</Button>
              <Button onClick={confirmApply} data-testid="apply-confirm">{p.applyConfirm}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Whether the report still matches the resume being edited: the same fingerprint as the server's,
 * computed from the editor's current content (so unsaved edits count too). Debounced while typing.
 */
function useFreshness(resume: Resume, record: AnalysisRecord | null): Freshness {
  const [state, setState] = useState<{ key: string; value: Freshness }>({ key: '', value: 'unknown' });
  const hash = record?.contentHash ?? null;
  useEffect(() => {
    if (!hash) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const text = resumeToText(resume.sections, toResumeLanguage(resume.language)).slice(0, ANALYSIS_TEXT_LIMIT);
      const current = await contentHash(text);
      if (!cancelled) setState({ key: hash, value: current === hash ? 'current' : 'outdated' });
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [resume.sections, resume.language, hash]);
  return hash && state.key === hash ? state.value : 'unknown';
}
