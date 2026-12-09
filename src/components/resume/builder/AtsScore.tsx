'use client';

import { useState } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { useAtsValidation, type AtsWarning } from '@/hooks/useAtsValidation';
import { calculateCompletion } from '@/lib/resumeHelpers';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { CheckCircle2Icon, ChevronRightIcon, CircleAlertIcon, InfoIcon, TriangleAlertIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Resume } from '@/types/resume';
import { useI18n } from '@/components/i18n/I18nProvider';

/** Status color of a score (same thresholds as before: 80 and 50). */
export function scoreTone(score: number) {
  return score >= 80 ? 'success' : score >= 50 ? 'warning' : 'danger';
}
const TONE = {
  success: { pill: 'bg-success/10 text-success', text: 'text-success', bar: 'bg-success' },
  warning: { pill: 'bg-warning/10 text-warning', text: 'text-warning', bar: 'bg-warning' },
  danger: { pill: 'bg-danger/10 text-danger', text: 'text-danger', bar: 'bg-danger' },
} as const;

const SEVERITY = {
  error: { icon: CircleAlertIcon, className: 'text-danger', label: 'severityError' },
  warning: { icon: TriangleAlertIcon, className: 'text-warning', label: 'severityWarning' },
  info: { icon: InfoIcon, className: 'text-text-tertiary', label: 'severityInfo' },
} as const;

/**
 * The single place the score appears: a pill in the editor header. Clicking it lists the checks
 * from the existing ATS logic; a check links to its section. Nothing here changes the scoring.
 */
export default function AtsScore({ resume, compact = false }: { resume: Resume; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const { t, f, plural } = useI18n();
  const a = t.editor.ats;
  const { setActiveSectionId } = useResumeStore();
  const score = calculateCompletion(resume);
  const warnings = useAtsValidation(resume);
  const tone = TONE[scoreTone(score)];

  const jump = (w: AtsWarning) => {
    if (w.sectionId) setActiveSectionId(w.sectionId);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          'inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-semibold tabular-nums transition-opacity hover:opacity-80',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
          tone.pill,
        )}
        aria-label={f(a.pillLabel, { score, issues: plural(warnings.length, a.issueCount) })}
        data-testid="ats-score"
      >
        {compact ? `${score}%` : `ATS ${score}%`}
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0">
        <div className="space-y-3 p-4">
          <div className="flex items-baseline justify-between">
            <PopoverTitle>{a.resumeScore}</PopoverTitle>
            <span className={cn('text-2xl font-semibold tabular-nums', tone.text)}>{score}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle" role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label={a.resumeScore}>
            <div className={cn('h-full rounded-full transition-[width]', tone.bar)} style={{ width: `${score}%` }} />
          </div>
        </div>
        <div className="max-h-72 overflow-y-auto border-t border-border p-2">
          {warnings.length === 0 ? (
            <p className="flex items-center gap-2 px-2 py-1.5 text-sm text-success">
              <CheckCircle2Icon className="size-4" aria-hidden /> {a.allPassed}
            </p>
          ) : (
            <ul className="space-y-0.5">
              {warnings.map(w => {
                const sev = SEVERITY[w.severity];
                const Icon = sev.icon;
                return (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => jump(w)}
                      className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      <Icon className={cn('mt-0.5 size-4 shrink-0', sev.className)} aria-label={a[sev.label]} />
                      <span className="flex-1">
                        <span className="block">{w.message}</span>
                        <span className="block text-xs text-text-tertiary">{w.section}</span>
                      </span>
                      <ChevronRightIcon className="mt-0.5 size-3.5 shrink-0 text-text-tertiary" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
