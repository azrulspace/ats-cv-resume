'use client';

import { useEffect, useState } from 'react';
import { CheckIcon, CircleIcon, Loader2Icon, XIcon } from 'lucide-react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { ANALYSIS_STAGES, type AnalysisStage } from '@/lib/analysis/stages';
import { cn } from '@/lib/utils';

export type StageState = Partial<Record<AnalysisStage, 'active' | 'done' | 'failed'>>;

/**
 * Real progress of one analysis: every step comes from the server's stream (or the browser's own
 * upload), and is marked done only when that step has finished. The percentage is the share of
 * finished steps, never a timer. Screen readers hear each step as it starts and ends.
 */
export default function AnalysisProgress({ stages, include, failed }: {
  stages: StageState;
  /** Steps that apply to this run (upload and library only for uploads). */
  include: AnalysisStage[];
  failed: boolean;
}) {
  const { t, f } = useI18n();
  const u = t.improve;
  const list = ANALYSIS_STAGES.filter(s => include.includes(s));
  const done = list.filter(s => stages[s] === 'done').length;
  const percent = Math.round((done / list.length) * 100);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (failed || done === list.length) return;
    const timer = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(timer);
  }, [failed, done, list.length]);

  // The latest change, announced politely.
  const active = list.filter(s => stages[s] === 'active');
  const lastDone = [...list].reverse().find(s => stages[s] === 'done');
  const announcement = active.length
    ? active.map(s => f(u.progress.announceActive, { stage: u.stages[s] })).join(' ')
    : lastDone ? f(u.progress.announceDone, { stage: u.stages[lastDone] }) : '';

  return (
    <div className="space-y-3 rounded-lg border border-border p-4" data-testid="analysis-progress">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium">{u.progress.title}</p>
        <span className="text-xs tabular-nums text-muted-foreground">{percent}% · {f(u.progress.elapsed, { seconds })}</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={u.progress.title}>
        <div className="h-full rounded-full bg-foreground/70 transition-[width] duration-500" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">{u.progress.intro}</p>
      <ol className="space-y-1.5">
        {list.map(stage => {
          const state = stages[stage];
          return (
            <li key={stage} className="flex items-center gap-2 text-sm" data-testid={`stage-${stage}`} data-state={state ?? 'waiting'}>
              {state === 'done' ? <CheckIcon className="size-4 text-success" aria-hidden />
                : state === 'active' ? <Loader2Icon className="size-4 animate-spin text-foreground" aria-hidden />
                : state === 'failed' ? <XIcon className="size-4 text-destructive" aria-hidden />
                : <CircleIcon className="size-4 text-muted-foreground/50" aria-hidden />}
              <span className={cn(!state && 'text-muted-foreground')}>{u.stages[stage]}</span>
              <span className="sr-only">
                {state === 'done' ? u.progress.done : state === 'active' ? u.progress.active : state === 'failed' ? u.progress.failed : u.progress.waiting}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="sr-only" aria-live="polite" role="status">{announcement}</p>
    </div>
  );
}
