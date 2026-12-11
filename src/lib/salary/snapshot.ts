import {
  ALL_INDONESIA, TARGET_COUNTRIES, internationalEstimate, localEstimate,
  type Estimate, type InsufficientReason, type Percentiles, type Seniority, type SourceRef,
} from './estimate';
import type { Currency } from './benchmarks';

/**
 * Career Level & Salary Snapshot (v1.4.1): one monthly salary range for the role, level and country,
 * from the same curated official benchmarks as before (computed in code, no AI, no network).
 * The committed benchmark files are the reusable cache: opening a report never calls a provider.
 *
 * Range: the lowest and highest published percentiles (10th–90th, or 25th–75th) and the median.
 * Sources that publish only an average or a median give a single value, never an invented range.
 */

/** Countries in the selector: Indonesia first, then every international target the app supports. */
export const SNAPSHOT_COUNTRIES = ['ID', ...TARGET_COUNTRIES] as const;
export type SnapshotCountry = (typeof SNAPSHOT_COUNTRIES)[number];

/** Rough percentile where pay for a level usually sits (a rule of thumb shown as a marker, never a number). */
export const LEVEL_PERCENTILE: Record<Seniority, number> = { entry: 20, junior: 35, mid: 50, senior: 75, lead: 85, manager: 85 };

export type Snapshot =
  | {
      status: 'available';
      country: SnapshotCountry;
      currency: Currency;
      /** All values are monthly. */
      kind: 'range' | 'median' | 'average';
      min: number | null;
      median: number | null;
      max: number | null;
      /** Which percentiles min and max are. */
      minPercentile: 10 | 25 | null;
      maxPercentile: 75 | 90 | null;
      /** DOSM publishes a mean beside the median; BPS only a mean. */
      average: number | null;
      /** Annual source converted to monthly (÷ 12). */
      fromAnnual: boolean;
      basis: 'net' | 'gross' | 'unspecified';
      /** Where the level's rule-of-thumb percentile falls on the bar (0–1), when there is a range. */
      levelPosition: number | null;
      /** Monthly value in IDR (median, or the single value), with the ECB rate's date; null for IDR itself. */
      idr: { monthly: number; date: string } | null;
      occupation: { code: string; title: string; system: string };
      source: SourceRef;
      confidence: 'low' | 'medium';
    }
  | { status: 'unavailable'; country: SnapshotCountry; reason: InsufficientReason; source?: SourceRef };

/** Value at percentile `p` by linear interpolation between the published points. */
function valueAt(points: [number, number][], p: number): number {
  const sorted = points.sort((a, b) => a[0] - b[0]);
  if (p <= sorted[0][0]) return sorted[0][1];
  for (let i = 1; i < sorted.length; i++) {
    const [p0, v0] = sorted[i - 1];
    const [p1, v1] = sorted[i];
    if (p <= p1) return v0 + ((v1 - v0) * (p - p0)) / (p1 - p0);
  }
  return sorted[sorted.length - 1][1];
}

function estimateFor(familyId: string | null, country: SnapshotCountry, now: Date): Estimate {
  if (country === 'ID') {
    return localEstimate({ familyId, country: 'ID', province: ALL_INDONESIA, industry: null, employment: 'employee' }, now);
  }
  return internationalEstimate({ familyId, country, arrangement: 'relocate', employment: 'employee' }, now);
}

export function salarySnapshot(familyId: string | null, country: SnapshotCountry, level: Seniority | null, now: Date = new Date()): Snapshot {
  const e = estimateFor(familyId, country, now);
  if (e.status !== 'available') return { status: 'unavailable', country, reason: e.reason, source: e.source };

  const base = {
    status: 'available' as const, country, currency: e.currency, basis: e.basis, occupation: e.occupation, source: e.source, confidence: e.confidence,
    fromAnnual: e.payPeriod === 'annual',
  };
  // Monthly IDR equivalent for other currencies (the conversion is computed on yearly figures).
  const idrOf = (yearlyIdr: number | null | undefined) => (e.conversion && yearlyIdr != null ? { monthly: yearlyIdr / 12, date: e.conversion.date } : null);

  if ('mean' in e.values) {
    return { ...base, kind: 'average', min: null, median: null, max: null, minPercentile: null, maxPercentile: null, average: e.values.mean, levelPosition: null, idr: null };
  }
  const monthly: Percentiles = e.payPeriod === 'annual' ? (e.monthly as Percentiles) : e.values;
  const yearlyIdr = e.conversion && !('mean' in e.conversion.idr) ? e.conversion.idr.median : null;
  const min = monthly.p10 ?? monthly.p25;
  const max = monthly.p90 ?? monthly.p75;
  if (min == null || max == null || monthly.median == null || max <= min) {
    return {
      ...base, kind: 'median', min: null, median: monthly.median, max: null, minPercentile: null, maxPercentile: null,
      average: e.mean ?? null, levelPosition: null, idr: idrOf(yearlyIdr),
    };
  }
  const points: [number, number][] = [[50, monthly.median]];
  for (const [p, v] of [[10, monthly.p10], [25, monthly.p25], [75, monthly.p75], [90, monthly.p90]] as const) if (v != null) points.push([p, v]);
  const minPercentile = monthly.p10 != null ? 10 : 25;
  const maxPercentile = monthly.p90 != null ? 90 : 75;
  let levelPosition: number | null = null;
  if (level) {
    const target = Math.min(maxPercentile, Math.max(minPercentile, LEVEL_PERCENTILE[level]));
    levelPosition = (valueAt(points, target) - min) / (max - min);
  }
  return {
    ...base, kind: 'range', min, median: monthly.median, max, minPercentile, maxPercentile,
    average: e.mean ?? null, levelPosition, idr: idrOf(yearlyIdr),
  };
}
