'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { CheckIcon, LightbulbIcon, XIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Guide } from '@/lib/guidance';
import { useI18n } from '@/components/i18n/I18nProvider';

/** Step colors (design tokens). The step number is always shown too, so color is never the only cue. */
const STEP = [
  { circle: 'bg-tip-1', mark: 'bg-tip-1/15' },
  { circle: 'bg-tip-2', mark: 'bg-tip-2/15' },
  { circle: 'bg-tip-3', mark: 'bg-tip-3/15' },
  { circle: 'bg-tip-4', mark: 'bg-tip-4/15' },
  { circle: 'bg-tip-5', mark: 'bg-tip-5/15' },
];

/**
 * Writing tips as a side sheet from the right. Non-modal and without a backdrop, so the form stays
 * visible and editable while reading. One component for every section; content comes from `guide`.
 * Read-only: nothing is ever inserted into the resume.
 */
export default function WritingTipsSheet({ guide }: { guide: Guide }) {
  const [open, setOpen] = useState(false);
  const { t, f } = useI18n();
  const ui = t.guidance.ui;
  const [exampleIndex, setExampleIndex] = useState(0);
  const [annotated, setAnnotated] = useState(true);
  const step = (key?: string) => guide.formula.findIndex(p => p.key === key);
  const example = guide.examples[exampleIndex];

  return (
    <Sheet open={open} onOpenChange={setOpen} modal={false} disablePointerDismissal>
      <SheetTrigger
        render={<Button variant="ghost" size="sm" className="gap-1.5" data-testid={`writing-guide-${guide.id}`} />}
      >
        <LightbulbIcon className="size-3.5" aria-hidden /> {ui.button}
      </SheetTrigger>
      <SheetContent
        side="right"
        showOverlay={false}
        className="gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-[480px]"
      >
        <SheetHeader className="flex-row items-start gap-3 border-b border-border p-5 pr-12">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-subtle">
            <LightbulbIcon className="size-4" aria-hidden />
          </span>
          <div>
            <SheetTitle>{guide.title}</SheetTitle>
            <SheetDescription>{guide.intro}</SheetDescription>
          </div>
        </SheetHeader>

        <div className="space-y-8 p-5">
          <section aria-labelledby={`${guide.id}-formula`}>
            <h3 id={`${guide.id}-formula`} className="mb-3 text-[13px] font-medium text-muted-foreground">{ui.formula}</h3>
            <ol className="space-y-3">
              {guide.formula.map((part, i) => (
                <li key={part.key} className="flex gap-3">
                  <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-background', STEP[i].circle)} aria-hidden>
                    {i + 1}
                  </span>
                  <div className="pt-0.5">
                    <p className="text-sm font-medium">{part.label}</p>
                    <p className="text-[13px] text-muted-foreground">{part.hint}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-label={ui.doDont} className="grid gap-3 sm:grid-cols-2">
            <TipCard tone="do" items={guide.dos} label={ui.do} />
            <TipCard tone="dont" items={guide.donts} label={ui.dont} />
          </section>

          <section aria-labelledby={`${guide.id}-examples`}>
            <h3 id={`${guide.id}-examples`} className="mb-3 text-[13px] font-medium text-muted-foreground">{ui.examples}</h3>
            <div role="tablist" aria-label={ui.persona} className="flex flex-wrap gap-1.5">
              {guide.examples.map((ex, i) => (
                <button
                  key={ex.title}
                  type="button"
                  role="tab"
                  aria-selected={i === exampleIndex}
                  onClick={() => setExampleIndex(i)}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                    i === exampleIndex ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:text-foreground',
                  )}
                >
                  {ex.title}
                </button>
              ))}
            </div>

            <div className="mt-3 rounded-xl border border-border">
              <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
                <span className="text-[13px] font-medium">{example.title}</span>
                <div role="radiogroup" aria-label={ui.style} className="inline-flex rounded-md border border-border p-0.5">
                  {[{ v: true, l: ui.annotated }, { v: false, l: ui.concise }].map(o => (
                    <button
                      key={o.l}
                      type="button"
                      role="radio"
                      aria-checked={annotated === o.v}
                      onClick={() => setAnnotated(o.v)}
                      className={cn('rounded px-2 py-0.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                        annotated === o.v ? 'bg-surface-subtle font-medium text-foreground' : 'text-muted-foreground hover:text-foreground')}
                    >
                      {o.l}
                    </button>
                  ))}
                </div>
              </div>
              <p className="px-3 py-3 text-sm leading-7">
                {annotated
                  ? example.detailed.map((seg, i) => {
                      const n = step(seg.part);
                      return n >= 0 ? (
                        <mark key={i} className={cn('rounded px-0.5 text-foreground', STEP[n].mark)}>
                          {seg.text}
                          <sup className="ml-0.5 text-[10px] font-semibold text-muted-foreground" aria-hidden>{n + 1}</sup>
                          <span className="sr-only"> ({f(ui.step, { n: n + 1, label: guide.formula[n].label })})</span>
                        </mark>
                      ) : <span key={i}>{seg.text}</span>;
                    })
                  : example.concise}
              </p>
            </div>
            <p className="mt-2 text-xs text-text-tertiary">
              {ui.examplesOnly}
              {guide.exampleNote ? ` ${guide.exampleNote}` : ''}
            </p>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function TipCard({ tone, items, label }: { tone: 'do' | 'dont'; items: readonly string[]; label: string }) {
  const Icon = tone === 'do' ? CheckIcon : XIcon;
  return (
    <div className="rounded-xl border border-border p-3">
      <p className={cn('mb-2 flex items-center gap-1.5 text-[13px] font-medium', tone === 'do' ? 'text-success' : 'text-danger')}>
        <Icon className="size-3.5" aria-hidden /> {label}
      </p>
      <ul className="space-y-1.5 text-[13px] text-muted-foreground">
        {items.map(item => <li key={item}>{item}</li>)}
      </ul>
    </div>
  );
}
