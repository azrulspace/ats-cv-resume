import { CheckIcon, GripVerticalIcon, LightbulbIcon, FileTextIcon, ArrowRightIcon, LockIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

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

// Same labels as the real import progress list (ImportResume.tsx).
const IMPORT_STEPS = ['Upload file', 'Check the file', 'Read the text', 'Find your information', 'Create your resume'];

export function ImportDemo() {
  return (
    <div className="relative">
      <DemoWindow title="Import existing resume">
        <div className="grid gap-4 p-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:p-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
              <FileTextIcon className="size-4 text-muted-foreground" />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium">cv-sample.pdf</p>
                <p className="font-mono text-[10px] text-muted-foreground">2 pages · 184 KB</p>
              </div>
            </div>
            <ol className="space-y-1.5">
              {IMPORT_STEPS.map((step, i) => {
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
            {[['Personal Information', ''], ['Professional Summary', ''], ['Work Experience', '3'], ['Education', '1'], ['Skills', '2 groups']].map(([name, count]) => (
              <div key={name} className="flex items-center justify-between rounded-md border border-border bg-background px-2.5 py-1.5 text-xs">
                <span>{name}</span>
                {count && <span className="font-mono text-[10px] text-muted-foreground">{count}</span>}
              </div>
            ))}
            <p className="pt-1 text-[11px] text-muted-foreground">Review every section in the editor.</p>
          </div>
        </div>
      </DemoWindow>
    </div>
  );
}

export function ReorderDemo() {
  return (
    <div className="relative grid gap-4 sm:grid-cols-[0.8fr_1.2fr]">
      <DemoWindow title="Sections">
        <div className="space-y-1 p-3">
          {['Personal Information', 'Professional Summary', 'Skills', 'Work Experience', 'Education'].map((name, i) => {
            const lifted = name === 'Skills';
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
      <DemoWindow title="Work Experience">
        <div className="space-y-2 p-3">
          <div className="rounded-lg border border-border">
            <div className="flex items-center gap-2 border-b border-border bg-muted/50 px-2.5 py-1.5 text-xs font-medium">
              <GripVerticalIcon className="size-3.5 text-muted-foreground" /> Product Designer
            </div>
            <div className="space-y-1.5 p-2.5">
              {['Ran weekly usability tests with the support team.', 'Redesigned the payout flow for small merchants.', 'Documented patterns in the shared component library.'].map((b, i) => (
                <div key={b} className={cn('flex items-start gap-1.5 rounded-md px-1.5 py-1 text-[11px]', i === 1 && 'bg-card shadow-[0_0_0_1px_var(--blueprint-deep)]')}>
                  <GripVerticalIcon className={cn('mt-px size-3 shrink-0', i === 1 ? 'text-blueprint-deep' : 'text-muted-foreground')} />
                  <span className="text-muted-foreground">•</span>
                  <span>{b}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-2.5 py-1.5 text-xs text-muted-foreground">
            <GripVerticalIcon className="size-3.5" /> UX Designer
          </div>
        </div>
      </DemoWindow>
    </div>
  );
}

const SUMMARY_PARTS = [
  ['Professional Identity', 'Product designer'],
  ['Scope', 'with five years in B2B software'],
  ['Core Expertise', 'focused on research and design systems'],
  ['Impact', 'who turns complex workflows into simple tools.'],
] as const;

export function WritingDemo() {
  return (
    <DemoWindow title="Professional Summary">
      <div className="grid gap-4 p-4 sm:grid-cols-[1.1fr_0.9fr] sm:p-5">
        <div>
          <p className="mb-1.5 text-xs font-medium">Summary</p>
          <p className="rounded-lg border border-border bg-background p-3 text-xs leading-relaxed">
            {SUMMARY_PARTS.map(([, text], i) => (
              <span key={text} className={cn('rounded px-0.5', i % 2 === 0 ? 'bg-blueprint-deep/10' : 'bg-muted')}>{text}{' '}</span>
            ))}
          </p>
          <p className="mt-2 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">Example · fictional</p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium"><LightbulbIcon className="size-3.5" /> Writing tips</p>
          <div className="flex flex-wrap items-center gap-1 text-[10px]">
            {['Identity', 'Scope', 'Expertise', 'Impact', 'Leadership'].map((p, i) => (
              <span key={p} className="flex items-center gap-1">
                {i > 0 && <span className="text-muted-foreground">+</span>}
                <span className="rounded border border-border bg-background px-1.5 py-0.5">{p}</span>
              </span>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            Work Experience uses P + R + A + Q: Problem, Role, Action, Result. Quantify only with a real number.
          </p>
        </div>
      </div>
    </DemoWindow>
  );
}
