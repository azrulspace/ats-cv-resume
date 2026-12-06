'use client';

import { useState } from 'react';
import { LightbulbIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Guide } from '@/lib/guidance';
import { cn } from '@/lib/utils';

const PART_STYLES = [
  'bg-blue-100 text-blue-900 dark:bg-blue-900/40 dark:text-blue-100',
  'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100',
  'bg-green-100 text-green-900 dark:bg-green-900/40 dark:text-green-100',
  'bg-purple-100 text-purple-900 dark:bg-purple-900/40 dark:text-purple-100',
  'bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-100',
];

/**
 * "Writing tips" button that opens the formula, tips and examples in an accessible dialog
 * (focus is trapped, Escape closes, focus returns to the button). Read-only: nothing is
 * ever copied into the resume.
 */
export default function WritingGuide({ guide }: { guide: Guide }) {
  const [open, setOpen] = useState(false);
  const style = (key?: string) => {
    const i = guide.formula.findIndex(p => p.key === key);
    return i >= 0 ? PART_STYLES[i % PART_STYLES.length] : '';
  };
  const label = (key?: string) => guide.formula.find(p => p.key === key)?.label ?? '';

  return (
    <>
      <Button
        variant="ghost"
        size="xs"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="text-primary"
        data-testid={`writing-guide-${guide.id}`}
      >
        <LightbulbIcon className="size-3 mr-1" aria-hidden /> Writing tips
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{guide.title}</DialogTitle>
            <DialogDescription>{guide.intro}</DialogDescription>
          </DialogHeader>

          <section aria-labelledby={`${guide.id}-formula`}>
            <h3 id={`${guide.id}-formula`} className="sr-only">Formula</h3>
            <p className="flex flex-wrap items-center gap-1 text-sm font-medium" aria-label={`Formula: ${guide.formula.map(p => p.label).join(' plus ')}`}>
              {guide.formula.map((p, i) => (
                <span key={p.key} className="flex items-center gap-1" aria-hidden>
                  {i > 0 && <span className="text-muted-foreground">+</span>}
                  <span className={cn('rounded-md px-1.5 py-0.5 text-xs', style(p.key))}>{p.label}</span>
                </span>
              ))}
            </p>
            <dl className="mt-3 space-y-1.5 text-sm">
              {guide.formula.map(p => (
                <div key={p.key} className="flex gap-2">
                  <dt className="font-medium shrink-0">{p.label}:</dt>
                  <dd className="text-muted-foreground">{p.hint}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby={`${guide.id}-tips`}>
            <h3 id={`${guide.id}-tips`} className="text-sm font-semibold mb-1.5">Tips</h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              {guide.tips.map(t => <li key={t}>{t}</li>)}
            </ul>
          </section>

          <section aria-labelledby={`${guide.id}-examples`} className="space-y-4">
            <div>
              <h3 id={`${guide.id}-examples`} className="text-sm font-semibold">Examples</h3>
              <p className="text-xs text-muted-foreground">Examples only. Don’t copy them: write about your own real experience.</p>
            </div>
            {guide.examples.map(ex => (
              <article key={ex.title} className="rounded-lg border border-border p-3 space-y-2">
                <h4 className="text-sm font-semibold">{ex.title}</h4>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Detailed (each part marked)</p>
                  <p className="text-sm leading-relaxed">
                    {ex.detailed.map((seg, i) => seg.part ? (
                      <mark key={i} className={cn('rounded px-0.5', style(seg.part))} title={label(seg.part)}>
                        {seg.text}<span className="sr-only"> ({label(seg.part)})</span>
                      </mark>
                    ) : <span key={i}>{seg.text}</span>)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Concise</p>
                  <p className="text-sm leading-relaxed">{ex.concise}</p>
                </div>
              </article>
            ))}
          </section>
        </DialogContent>
      </Dialog>
    </>
  );
}
