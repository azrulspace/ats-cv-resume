import { scoreBand, type ScoreBand } from '@/lib/analysis/rubric';
import { cn } from '@/lib/utils';

/** Status colour per band, from the app's semantic tokens (works in both themes). */
export const BAND_TONE: Record<ScoreBand, string> = {
  excellent: 'text-success',
  veryGood: 'text-success',
  good: 'text-foreground',
  needsImprovement: 'text-warning',
  weak: 'text-destructive',
};

/** A 0–100 score with its band label, or a dash when there is no score. */
export default function ScoreBadge({ score, label, size = 'md', className }: {
  score: number | null;
  /** Band label in the current language (omitted for a bare number). */
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const tone = score === null ? 'text-muted-foreground' : BAND_TONE[scoreBand(score)];
  const number = size === 'lg' ? 'text-5xl font-semibold tracking-[-0.04em]' : size === 'md' ? 'text-2xl font-semibold' : 'text-base font-semibold';
  return (
    <span className={cn('inline-flex items-baseline gap-2 tabular-nums', className)}>
      <span className={cn(number, tone)}>{score ?? '–'}</span>
      {label && <span className={cn('text-sm font-medium', tone)}>{label}</span>}
    </span>
  );
}
