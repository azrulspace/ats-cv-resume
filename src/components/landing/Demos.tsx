import { CheckIcon, GripVerticalIcon, LightbulbIcon, FileTextIcon, ArrowRightIcon, LockIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Dictionary } from '@/lib/i18n/dictionaries';

type DemoText = Dictionary['landing']['demos'];

/**
 * Product demonstrations built from the real app's vocabulary (labels, steps, formulas),
 * with fictional sample data. Decorative for assistive technology: the text next to each
 * demo carries the meaning.
 */

export function DemoWindow({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative overflow-hidden rounded-xl bg-card text-left',
        'shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_2px_rgba(0,0,0,0.04),0_8px_16px_-4px_rgba(0,0,0,0.04)] dark:shadow-[0_0_0_1px_var(--panel-edge)]',
        className,
      )}
    >
      <div className="flex h-9 items-center gap-1.5 border-b border-border px-3">
        <span className="size-2 rounded-full bg-border" />
        <span className="size-2 rounded-full bg-border" />
        <span className="size-2 rounded-full bg-border" />
        <span className="ml-2 font-mono text-[11px] text-muted-foreground">{title}</span>
      </div>
      {children}
    </div>
  );
}

/** Fades the bottom of a demonstration into the page canvas. */
export function Dissolve() {
  return <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background to-transparent" />;
}

// Same labels as the real import progress list (ImportResume.tsx, importer.steps).
export function ImportDemo({ t }: { t: DemoText }) {
  const sec = t.sections;
  return (
    <div className="relative">
      <DemoWindow title={t.importTitle}>
        <div className="grid gap-4 p-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:p-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
              <FileTextIcon className="size-4 text-muted-foreground" />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium">cv-sample.pdf</p>
                <p className="font-mono text-[10px] text-muted-foreground">{t.fileMeta}</p>
              </div>
            </div>
            <ol className="space-y-1.5">
              {t.importSteps.map((step, i) => {
                const done = i < 4;
                return (
                  <li key={step} className="flex items-center gap-2 text-xs">
                    <span className={cn('flex size-4 items-center justify-center rounded-full border', done ? 'border-foreground bg-foreground text-background' : 'border-blueprint-deep')}>
                      {done ? <CheckIcon className="size-2.5" /> : <span className="size-1.5 rounded-full bg-blueprint-deep" />}
                    </span>
                    <span className={done ? 'text-muted-foreground' : 'font-medium'}>{step}</span>
                  </li>
                );
              })}
            </ol>
          </div>
          <ArrowRightIcon className="mx-auto size-4 rotate-90 text-muted-foreground sm:rotate-0" />
          <div className="space-y-1.5">
            {[[sec.personal, ''], [sec.summary, ''], [sec.experience, '3'], [sec.education, '1'], [sec.skills, t.skillGroups]].map(([name, count]) => (
              <div key={name} className="flex items-center justify-between rounded-md border border-border bg-background px-2.5 py-1.5 text-xs">
                <span>{name}</span>
                {count && <span className="font-mono text-[10px] text-muted-foreground">{count}</span>}
              </div>
            ))}
            <p className="pt-1 text-[11px] text-muted-foreground">{t.reviewNote}</p>
          </div>
        </div>
      </DemoWindow>
    </div>
  );
}

export function ReorderDemo({ t }: { t: DemoText }) {
  const sec = t.sections;
  return (
    <div className="relative grid gap-4 sm:grid-cols-[0.8fr_1.2fr]">
      <DemoWindow title={t.sectionsTitle}>
        <div className="space-y-1 p-3">
          {[sec.personal, sec.summary, sec.skills, sec.experience, sec.education].map((name, i) => {
            const lifted = i === 2;
            return (
              <div
                key={name}
                className={cn(
                  'flex items-center gap-2 rounded-md px-2 py-1.5 text-xs',
                  lifted ? 'translate-x-1.5 bg-card shadow-[0_0_0_1px_var(--blueprint-deep),0_6px_14px_-4px_rgba(0,0,0,0.18)]' : 'bg-background',
                )}
              >
                {i === 0 ? <LockIcon className="size-3 text-muted-foreground" /> : <GripVerticalIcon className={cn('size-3.5', lifted ? 'text-blueprint-deep' : 'text-muted-foreground')} />}
                <span>{name}</span>
              </div>
            );
          })}
        </div>
      </DemoWindow>
      <DemoWindow title={sec.experience}>
        <div className="space-y-2 p-3">
          <div className="rounded-lg border border-border">
            <div className="flex items-center gap-2 border-b border-border bg-muted/50 px-2.5 py-1.5 text-xs font-medium">
              <GripVerticalIcon className="size-3.5 text-muted-foreground" /> {t.jobTitle}
            </div>
            <div className="space-y-1.5 p-2.5">
              {t.bullets.map((b, i) => (
                <div key={b} className={cn('flex items-start gap-1.5 rounded-md px-1.5 py-1 text-[11px]', i === 1 && 'bg-card shadow-[0_0_0_1px_var(--blueprint-deep)]')}>
                  <GripVerticalIcon className={cn('mt-px size-3 shrink-0', i === 1 ? 'text-blueprint-deep' : 'text-muted-foreground')} />
                  <span className="text-muted-foreground">•</span>
                  <span>{b}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-2.5 py-1.5 text-xs text-muted-foreground">
            <GripVerticalIcon className="size-3.5" /> {t.jobTitle2}
          </div>
        </div>
      </DemoWindow>
    </div>
  );
}


export function WritingDemo({ t }: { t: DemoText }) {
  return (
    <DemoWindow title={t.sections.summary}>
      <div className="grid gap-4 p-4 sm:grid-cols-[1.1fr_0.9fr] sm:p-5">
        <div>
          <p className="mb-1.5 text-xs font-medium">{t.summaryLabel}</p>
          <p className="rounded-lg border border-border bg-background p-3 text-xs leading-relaxed">
            {t.summaryParts.map((text, i) => (
              <span key={text} className={cn('rounded px-0.5', i % 2 === 0 ? 'bg-blueprint-deep/10' : 'bg-muted')}>{text}{' '}</span>
            ))}
          </p>
          <p className="mt-2 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">{t.example}</p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium"><LightbulbIcon className="size-3.5" /> {t.tips}</p>
          <div className="flex flex-wrap items-center gap-1 text-[10px]">
            {t.formula.map((p, i) => (
              <span key={p} className="flex items-center gap-1">
                {i > 0 && <span className="text-muted-foreground">+</span>}
                <span className="rounded border border-border bg-background px-1.5 py-0.5">{p}</span>
              </span>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            {t.experienceFormula}
          </p>
        </div>
      </div>
    </DemoWindow>
  );
}
