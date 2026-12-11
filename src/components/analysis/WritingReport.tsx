'use client';

import { useState } from 'react';
import { CheckIcon, ChevronDownIcon, CopyIcon, InfoIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n/I18nProvider';
import type { CareerLevel } from '@/lib/analysis/schema';
import type { CriterionStatus, ExperienceAssessment, LengthAssessment, PartStatus, SkillsAssessment, SummaryAssessment } from '@/lib/analysis/writing';
import { PRAQ_PARTS, isLengthWarning, type LengthStatus } from '@/lib/writing/standards';
import { cn } from '@/lib/utils';

/**
 * Report sections added in v1.4.1: Professional Summary (the Builder's five-part formula), resume length,
 * Work Experience (relevance and PRAQ per bullet) and career level. Plain-text rendering only.
 * The formula step names are read from the Writing tips, so the report and the Builder use one wording.
 */

export const CARD = 'rounded-xl border border-border bg-card';

const STATUS_TONE: Record<CriterionStatus | PartStatus, string> = {
  present: 'border-success/40 text-success',
  partial: 'border-warning/40 text-warning',
  weak: 'border-warning/40 text-warning',
  missing: 'border-destructive/40 text-destructive',
  not_applicable: 'border-border text-muted-foreground',
  unknown: 'border-border text-muted-foreground',
};

function Pill({ tone, children, testId }: { tone: string; children: React.ReactNode; testId?: string }) {
  return <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium', tone)} data-testid={testId}>{children}</span>;
}

export function CopyText({ text, className, label }: { text: string; className?: string; label?: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost" size="sm" className={cn('h-7 gap-1 px-2 text-xs', className)}
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
      }}
    >
      {copied ? <CheckIcon className="size-3.5" aria-hidden /> : <CopyIcon className="size-3.5" aria-hidden />}
      <span aria-live="polite">{copied ? t.analysis.report.copied : label ?? t.analysis.report.copy}</span>
    </Button>
  );
}

function BulletList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className="text-[13px] font-medium text-muted-foreground">{title}</h4>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}

/** "3 years 4 months" from a month count. */
export function useDuration() {
  const { t, plural } = useI18n();
  const d = t.improve.duration;
  return (months: number | null | undefined) => {
    if (months == null || months <= 0) return null;
    const y = Math.floor(months / 12);
    const m = months % 12;
    return [y ? plural(y, d.years) : '', m ? plural(m, d.months) : ''].filter(Boolean).join(' ');
  };
}

function Missing({ text }: { text: string }) {
  return <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground"><InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />{text}</p>;
}

/* ---------------- Professional Summary ---------------- */

export function SummarySection({ summary, actions }: {
  summary: SummaryAssessment | null | undefined;
  /** Extra controls under the suggestion (the builder panel adds "Apply"). */
  actions?: React.ReactNode;
}) {
  const { t, f } = useI18n();
  const u = t.improve.summary;
  const formula = t.guidance.summary.formula;
  return (
    <section className="mt-8" aria-labelledby="summary-assessment" data-testid="summary-assessment">
      <h2 id="summary-assessment" className="text-base font-semibold">{u.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{u.intro}</p>
      {summary === undefined ? <Missing text={t.improve.oldReport} /> : summary === null ? <Missing text={t.improve.unavailable} /> : (
        <div className={cn(CARD, 'mt-3 space-y-5 p-5')}>
          {!summary.found ? <p className="text-sm">{u.notFound}</p> : (
            <div className="space-y-2">
              <h3 className="text-[13px] font-medium text-muted-foreground">{u.yours}</h3>
              {summary.text ? <p className="rounded-lg bg-muted/60 p-3 text-sm leading-relaxed">{summary.text}</p> : <p className="text-sm text-muted-foreground">{u.notLocated}</p>}
              {summary.current && <Stats stats={summary.current} />}
            </div>
          )}

          <ol className="space-y-3" data-testid="summary-criteria">
            {summary.criteria.map(c => {
              const step = formula.findIndex(p => p.key === c.key);
              return (
                <li key={c.key} className="rounded-lg border border-border p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex size-5 items-center justify-center rounded-full border border-border text-[11px] font-semibold" aria-hidden>{step + 1}</span>
                    <span className="text-sm font-medium">{formula[step]?.label ?? c.key}</span>
                    <Pill tone={STATUS_TONE[c.status]} testId={`criterion-${c.key}`}>{u.statuses[c.status]}</Pill>
                  </div>
                  {c.status === 'present' || c.status === 'not_applicable' || c.status === 'unknown' ? (
                    c.explanation && <p className="mt-2 text-sm leading-relaxed">{c.explanation}</p>
                  ) : (
                    <dl className="mt-2 space-y-1.5 text-sm" data-testid={`criterion-detail-${c.key}`}>
                      {c.explanation && <div><dt className="inline font-medium">{u.whatsMissing}: </dt><dd className="inline">{c.explanation}</dd></div>}
                      <div><dt className="inline font-medium">{u.whyLabel}: </dt><dd className="inline text-muted-foreground">{u.why[c.key]}</dd></div>
                      {c.recommendation && <div><dt className="inline font-medium">{u.howToImprove}: </dt><dd className="inline">{c.recommendation}</dd></div>}
                    </dl>
                  )}
                  {c.evidence.length > 0 && (
                    <p className="mt-2 text-xs text-muted-foreground">{u.evidence}: {c.evidence.map(e => `“${e}”`).join(' · ')}</p>
                  )}
                  {c.status === 'present' && c.recommendation && <p className="mt-2 text-sm"><span className="font-medium">{u.recommendation}:</span> {c.recommendation}</p>}
                </li>
              );
            })}
          </ol>

          {summary.overall && <p className="text-sm leading-relaxed">{summary.overall}</p>}
          <BulletList title={u.recommendations} items={summary.recommendations} />

          {summary.suggestion && (
            <div className="rounded-lg border border-success/30 bg-success/5 p-3" data-testid="summary-suggestion">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[11px] font-medium uppercase tracking-wide text-success">{u.suggested}</h3>
                <CopyText text={summary.suggestion} />
              </div>
              <p className="mt-1 text-sm leading-relaxed">{summary.suggestion}</p>
              {summary.suggested && <Stats stats={summary.suggested} firstPerson={summary.suggested.firstPerson} />}
              <p className="mt-2 text-xs text-muted-foreground">{u.suggestionNote}</p>
              {actions}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {'minCharacters' in summary.limits
              ? u.range
              : f(u.limits, { minWords: summary.limits.minWords ?? 40, maxWords: summary.limits.maxWords ?? 90, minSentences: summary.limits.minSentences ?? 2, maxSentences: summary.limits.maxSentences ?? 4 })}
          </p>
        </div>
      )}
    </section>
  );
}

function Stats({ stats, firstPerson }: { stats: { words: number; sentences: number; characters: number; status: LengthStatus }; firstPerson?: boolean }) {
  const { t, f } = useI18n();
  const u = t.improve.summary;
  return (
    <p className={cn('text-xs', isLengthWarning(stats.status) ? 'text-warning' : stats.status === 'ideal' ? 'text-success' : 'text-muted-foreground')} data-testid="summary-stats">
      {f(u.stats, stats)} · {u.lengthStatus[stats.status]}
      {firstPerson && <span className="block text-warning">{u.firstPerson}</span>}
    </p>
  );
}

/* ---------------- Resume length ---------------- */

export function LengthSection({ length }: { length: LengthAssessment | undefined }) {
  const { t, plural } = useI18n();
  const u = t.improve.length;
  if (!length) return null;
  return (
    <div className={cn(CARD, 'p-5')} data-testid="length-assessment">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold">{u.title}</h3>
        {length.pageCount ? <span className="text-sm font-medium tabular-nums" data-testid="page-count-value">{plural(length.pageCount, u.pages)}</span> : null}
      </div>
      <p className={cn('mt-2 text-sm leading-relaxed', length.status === 'optimize' && 'text-warning')}>{u.status[length.status]}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {length.pageSource ? `${u.sources[length.pageSource]} ` : ''}{u.documentTypes[length.documentType]} · {u.guideline}
      </p>
    </div>
  );
}

/* ---------------- Work experience ---------------- */

export function ExperienceSection({ experience, length, bulletActions }: {
  experience: ExperienceAssessment | null | undefined;
  length?: LengthAssessment;
  /** Extra controls under a suggested bullet (the builder panel adds "Apply"). */
  bulletActions?: (original: string, suggestion: string) => React.ReactNode;
}) {
  const { t, f, plural } = useI18n();
  const u = t.improve.experience;
  const duration = useDuration();
  return (
    <section className="mt-8 space-y-3" aria-labelledby="experience-assessment" data-testid="experience-assessment">
      <div>
        <h2 id="experience-assessment" className="text-base font-semibold">{u.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{u.intro}</p>
      </div>
      <LengthSection length={length} />
      {experience === undefined ? <Missing text={t.improve.oldReport} /> : experience === null ? <Missing text={t.improve.unavailable} /> : (
        <>
          {(experience.direction || experience.totalMonths) && (
            <div className="space-y-1 text-sm text-muted-foreground">
              {experience.direction && <p>{f(u.direction, { direction: experience.direction })}</p>}
              {duration(experience.totalMonths) && <p>{f(u.total, { duration: duration(experience.totalMonths) as string })}</p>}
            </div>
          )}
          {experience.reductionIdeas.length > 0 && (
            <div className={cn(CARD, 'p-4')}><BulletList title={t.improve.length.reduce} items={experience.reductionIdeas} /></div>
          )}
          {experience.entries.length === 0 && <p className="text-sm text-muted-foreground">{u.noEntries}</p>}
          <ul className="space-y-3">
            {experience.entries.map((e, i) => (
              <li key={i} className={cn(CARD, 'p-4')} data-testid="experience-entry">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{e.title}{e.organization ? ` · ${e.organization}` : ''}</p>
                    <p className="text-xs text-muted-foreground">
                      {[e.start && `${e.start} – ${e.end === 'present' ? '…' : e.end ?? ''}`, duration(e.months), e.bulletCount != null && plural(e.bulletCount, u.bullets)].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Pill tone="border-border text-muted-foreground">{u.types[e.type]}</Pill>
                    <Pill tone={e.relevance === 'high' ? 'border-success/40 text-success' : e.relevance === 'low' ? 'border-warning/40 text-warning' : 'border-border text-muted-foreground'}>{u.relevance[e.relevance]}</Pill>
                    <Pill tone={e.action === 'keep' ? 'border-success/40 text-success' : 'border-warning/40 text-warning'} testId="entry-action">{u.actions[e.action]}</Pill>
                  </div>
                </div>
                {e.reason && <p className="mt-2 text-sm leading-relaxed">{e.reason}</p>}
                {e.action === 'consider_removing' && <p className="mt-1 text-xs text-muted-foreground">{u.considerNote}</p>}
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {e.repetitive && <span>{u.repetitive}</span>}
                  {!e.hasImpact && <span>{u.noImpact}</span>}
                  {e.bulletCount != null && (e.bulletCount < 3 || e.bulletCount > 5) && <span>{u.bulletsAdvice}</span>}
                  {!!e.longBullets && <span className="text-warning">{plural(e.longBullets, u.longBullets, { limit: experience.bulletLimit })}</span>}
                </div>
                {e.recommended && e.recommended.length > 0 && <RecommendedBullets entry={e} />}
                {e.bullets.length > 0 && <BulletReview bullets={e.bullets} limit={experience.bulletLimit} actions={bulletActions} />}
              </li>
            ))}
          </ul>
          {experience.plan.length > 0 && (
            <div className={cn(CARD, 'p-4')}>
              <h3 className="text-sm font-semibold">{u.plan}</h3>
              <ol className="mt-2 space-y-1.5 text-sm">
                {experience.plan.map((p, i) => (
                  <li key={i} className="flex gap-2">
                    <span className={cn('mt-0.5 shrink-0 rounded-full border px-1.5 text-[11px] font-medium', p.priority === 'high' ? 'border-destructive/40 text-destructive' : p.priority === 'medium' ? 'border-warning/40 text-warning' : 'border-border text-muted-foreground')}>{t.analysis.priority[p.priority]}</span>
                    {p.action}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** The role's bullets rewritten as fewer, stronger PRAQ bullets, each with what P, R, A and Q are, and Copy. */
export function RecommendedBullets({ entry }: { entry: ExperienceAssessment['entries'][number] }) {
  const { t, f } = useI18n();
  const u = t.improve.experience;
  const praq = t.guidance.experience.formula;
  const recommended = entry.recommended ?? [];
  return (
    <div className="mt-3 space-y-2 border-t border-border pt-3" data-testid="recommended-bullets">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{u.recommendedTitle}</h4>
        <CopyText text={recommended.map(r => `• ${r.text}`).join('\n')} label={u.copyAll} />
      </div>
      {entry.bulletCount != null && (
        <p className="text-xs text-muted-foreground" data-testid="bullet-counts">{f(u.counts, { original: entry.bulletCount, recommended: entry.recommendedCount ?? recommended.length })}</p>
      )}
      {entry.consolidation && <p className="text-sm"><span className="font-medium">{u.whyConsolidate}:</span> {entry.consolidation}</p>}
      <ol className="space-y-2">
        {recommended.map((r, i) => (
          <li key={i} className="rounded-lg border border-success/30 bg-success/5 p-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-medium leading-relaxed">{i + 1}. {r.text}</p>
              <CopyText text={r.text} />
            </div>
            <dl className="mt-1.5 grid gap-x-2 gap-y-0.5 text-xs sm:grid-cols-[auto_1fr]">
              {PRAQ_PARTS.map(p => (
                <div key={p} className="contents">
                  <dt className="font-medium" title={praq.find(x => x.key === p)?.label}>{p}</dt>
                  <dd className={cn(!r.praq[p] && 'text-warning')}>{r.praq[p] || u.praqUnknown}</dd>
                </div>
              ))}
            </dl>
            {r.basedOn.length > 0 && <p className="mt-1.5 text-xs text-muted-foreground">{u.basedOn}: {r.basedOn.map(b => `“${b}”`).join(' · ')}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------------- Skills ---------------- */

/** Skills grouped into categories, ready to copy (only skills the resume shows; suggestions are labelled). */
export function SkillsSection({ skills, compact = false }: { skills: SkillsAssessment | null | undefined; compact?: boolean }) {
  const { t } = useI18n();
  const u = t.improve.skills;
  const lineOf = (c: SkillsAssessment['categories'][number]) => `${c.name}: ${[...c.listed, ...c.evidenced].join(', ')}`;
  const copyable = (skills?.categories ?? []).filter(c => c.listed.length + c.evidenced.length > 0);
  return (
    <section className={cn(!compact && 'mt-8')} aria-labelledby="skills-assessment" data-testid="skills-assessment">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="skills-assessment" className="text-base font-semibold">{u.title}</h2>
        {copyable.length > 0 && <CopyText text={copyable.map(lineOf).join('\n')} label={u.copyAll} />}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{u.intro}</p>
      {skills === undefined ? <Missing text={t.improve.oldReport} /> : skills === null ? <Missing text={t.improve.unavailable} /> : skills.categories.length === 0 ? <Missing text={u.none} /> : (
        <>
          <ul className={cn('mt-3 grid gap-3', !compact && 'sm:grid-cols-2')}>
            {skills.categories.map((c, i) => (
              <li key={i} className={cn(CARD, 'space-y-2 p-4')} data-testid="skill-category">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold">{c.name}</h3>
                  {c.listed.length + c.evidenced.length > 0 && <CopyText text={lineOf(c)} label={u.copy} />}
                </div>
                <SkillChips title={u.listed} items={c.listed} tone="border-border" />
                <SkillChips title={u.evidenced} items={c.evidenced} tone="border-success/40 text-success" />
                <SkillChips title={u.suggested} items={c.suggested} tone="border-dashed border-border text-muted-foreground" />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">{u.copyNote}{skills.note ? ` ${skills.note}` : ''}</p>
        </>
      )}
    </section>
  );
}

function SkillChips({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="text-xs text-muted-foreground">{title}</p>
      <ul className="mt-1 flex flex-wrap gap-1.5">{items.map(x => <li key={x} className={cn('rounded-full border px-2 py-0.5 text-xs', tone)}>{x}</li>)}</ul>
    </div>
  );
}

function BulletReview({ bullets, limit, actions }: {
  bullets: ExperienceAssessment['entries'][number]['bullets']; limit: number;
  actions?: (original: string, suggestion: string) => React.ReactNode;
}) {
  const { t, f, plural } = useI18n();
  const u = t.improve.experience;
  const praq = t.guidance.experience.formula;
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 border-t border-border pt-3">
      <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} className="flex items-center gap-1 text-sm font-medium hover:underline">
        <ChevronDownIcon className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
        {plural(bullets.length, u.review)}
      </button>
      {open && (
        <ul className="mt-3 space-y-3" data-testid="bullet-review">
          {bullets.map((b, i) => {
            const strong = PRAQ_PARTS.every(p => b.parts[p] === 'present') && !b.suggestion;
            return (
              <li key={i} className="rounded-lg border border-border p-3">
                <p className="text-sm leading-relaxed">{b.original}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {PRAQ_PARTS.map(p => (
                    <span key={p} title={praq.find(x => x.key === p)?.label}>
                      <Pill tone={STATUS_TONE[b.parts[p]]}>{p}: {u.partStatus[b.parts[p]]}</Pill>
                    </span>
                  ))}
                  {b.tooLong && <Pill tone="border-warning/40 text-warning">{f(u.tooLong, { count: b.characters, limit })}</Pill>}
                </div>
                {strong ? <p className="mt-2 text-xs text-success">{u.strong}</p> : b.issue && <p className="mt-2 text-sm text-muted-foreground">{b.issue}</p>}
                {b.suggestion && (
                  <div className="mt-2 rounded-lg border border-success/30 bg-success/5 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-success">{u.suggestion}</p>
                      <CopyText text={b.suggestion} />
                    </div>
                    <p className="mt-1 text-sm leading-relaxed">{b.suggestion}</p>
                    {b.improvement && <p className="mt-1 text-xs text-muted-foreground">{u.improvement}: {b.improvement}</p>}
                    {actions?.(b.original, b.suggestion)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Career level ---------------- */

export function CareerLevelCard({ level, isOld }: { level: CareerLevel | null | undefined; isOld: boolean }) {
  const { t, f } = useI18n();
  const u = t.improve.level;
  const s = t.salary;
  const duration = useDuration();
  if (!level) return <Missing text={isOld ? u.old : u.none} />;
  return (
    <div className={cn(CARD, 'space-y-4 p-4')} data-testid="career-level">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">{u.estimate}</p>
          <p className="text-xl font-semibold" data-testid="career-level-value">{s.seniorities[level.level]}</p>
        </div>
        <span className="text-xs text-muted-foreground">{f(u.confidence, { level: t.analysis.confidence[level.confidence] })}</span>
      </div>
      <div>
        <h3 className="text-[13px] font-medium text-muted-foreground">{u.reasoning}</h3>
        <p className="mt-1 text-sm leading-relaxed">{level.reasoning}</p>
      </div>
      <BulletList title={u.evidence} items={level.evidence.map(e => `“${e}”`)} />
      {duration(level.totalMonths) && <p className="text-xs text-muted-foreground">{f(u.years, { duration: duration(level.totalMonths) as string })}</p>}
      <BulletList title={u.limitations} items={level.limitations} />
      {level.nextLevel && (
        <div className="rounded-lg border border-border p-3">
          <p className="text-[13px] font-medium text-muted-foreground">{u.next}</p>
          <p className="font-medium">{s.seniorities[level.nextLevel]}</p>
          <BulletList title={u.gaps} items={level.gaps} />
        </div>
      )}
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground"><InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />{u.disclaimer}</p>
    </div>
  );
}
