import { ASHE, BLS, BPS, FAMILIES, FX, findFamily, type Currency, type FxSnapshot, type JobFamily, type PercentileSourceData } from './benchmarks';

/**
 * Salary estimates from curated official benchmarks. Pure, deterministic code: no AI, no network.
 * A number is returned only when a benchmark really covers the request; otherwise the result is
 * `insufficient_data` with the reason. Text is produced by the UI from the codes returned here.
 */

export const SENIORITIES = ['entry', 'mid', 'senior', 'lead'] as const;
export type Seniority = (typeof SENIORITIES)[number];
export const EMPLOYMENT_TYPES = ['employee', 'contractor'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export const ARRANGEMENTS = ['relocate', 'remote'] as const;
export type Arrangement = (typeof ARRANGEMENTS)[number];

/** Local market: Indonesia is covered (BPS); any other country is shown as insufficient data. */
export const LOCAL_COUNTRIES = ['ID', 'OTHER'] as const;
export type LocalCountry = (typeof LOCAL_COUNTRIES)[number];
/** International targets offered. Only US (BLS) and GB (ONS) have benchmarks today. */
export const TARGET_COUNTRIES = ['US', 'GB', 'SG', 'AU', 'MY', 'JP', 'DE', 'NL', 'CA', 'AE'] as const;
export type TargetCountry = (typeof TARGET_COUNTRIES)[number];
export const SUPPORTED_TARGETS: readonly TargetCountry[] = ['US', 'GB'];

/** Province code for "all of Indonesia" in the BPS table. */
export const ALL_INDONESIA = '9999';
export const PROVINCES = BPS.occupation.provinces
  .map(p => ({ code: p.code, name: p.name }))
  .sort((a, b) => (a.code === ALL_INDONESIA ? -1 : b.code === ALL_INDONESIA ? 1 : a.name.localeCompare(b.name)));
export const INDUSTRIES = Object.keys(BPS.sector.values).filter(k => k !== 'all');
/** BPS groups used by the families (labels are translated in the UI). */
export const BPS_GROUPS = ['744', '745', '746', '747', '748', '749', '750'] as const;

/** Months after the reference date at which a benchmark counts as stale (sources publish yearly or twice a year). */
export const STALE_AFTER_MONTHS = { bps: 18, bls: 30, ashe: 30 } as const;
/** Days after which the exchange-rate snapshot counts as stale. */
export const FX_STALE_AFTER_DAYS = 14;

export interface SourceRef {
  id: 'bps' | 'bls' | 'ashe';
  name: string;
  url: string;
  licence: string;
  period: string;
  referenceDate: string;
  retrievedAt: string;
  population: string;
  stale: boolean;
}

export type Caveat =
  | 'all_seniority'      // the benchmark doesn't split by experience level
  | 'broad_group'        // BPS: broad occupation group, not the specific role
  | 'mean_only'          // BPS: average only; no range published
  | 'rse'                // BPS: some values have a relative standard error of 25–50%
  | 'net_pay'            // take-home pay after tax and contributions
  | 'gross_pay'          // before tax
  | 'national_only'      // no regional split
  | 'remote_not_covered' // pay of people working in that country, not remote hires
  | 'percentiles_suppressed' // some percentiles not published (sample quality)
  | 'employer_factors';  // employer location, tax, benefits and contract type change pay

export type InsufficientReason =
  | 'no_role'
  /** An occupation group was chosen (role not listed): only the Indonesian benchmark is by group. */
  | 'group_only'
  | 'unsupported_country'
  | 'no_occupation_match'
  | 'not_published'
  | 'contractor_not_covered';

export interface Percentiles { p10: number | null; p25: number | null; median: number | null; p75: number | null; p90: number | null }

export interface Conversion {
  /** Converted to IDR with the dated ECB reference rate; indicative only. */
  idr: Percentiles | { mean: number };
  rate: number;        // 1 unit of `from` in IDR
  from: Currency;
  date: string;
  source: string;
  url: string;
  stale: boolean;
}

export type Estimate =
  | {
      status: 'available';
      market: 'local' | 'international';
      country: 'ID' | 'US' | 'GB';
      geography: { kind: 'province' | 'national'; name: string };
      occupation: { code: string; title: string; system: 'BPS' | 'SOC 2018' | 'SOC 2020' };
      currency: Currency;
      payPeriod: 'monthly' | 'annual';
      basis: 'net' | 'gross';
      statistic: 'mean' | 'percentiles';
      values: Percentiles | { mean: number };
      /** Monthly equivalent of an annual figure (÷ 12), same currency. */
      monthly?: Percentiles;
      conversion: Conversion | null;
      /** Indonesia only: average across all occupations in the chosen industry (national). */
      industry?: { key: string; mean: number; source: SourceRef };
      confidence: 'low' | 'medium';
      caveats: Caveat[];
      source: SourceRef;
    }
  | { status: 'insufficient_data'; market: 'local' | 'international'; reason: InsufficientReason; source?: SourceRef };

const monthsBetween = (from: string, now: Date) => {
  const d = new Date(`${from}T00:00:00Z`);
  return (now.getUTCFullYear() - d.getUTCFullYear()) * 12 + (now.getUTCMonth() - d.getUTCMonth());
};
const daysBetween = (from: string, now: Date) => Math.floor((now.getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86_400_000);

export function sourceRef(id: SourceRef['id'], now: Date): SourceRef {
  const s = id === 'bls' ? BLS : id === 'ashe' ? ASHE : BPS.occupation;
  return {
    id, name: s.source, url: s.url, licence: s.licence, period: s.period, referenceDate: s.referenceDate,
    retrievedAt: s.retrievedAt, population: s.population, stale: monthsBetween(s.referenceDate, now) > STALE_AFTER_MONTHS[id],
  };
}

/** Converts between currencies through the EUR-based reference rates. Deterministic; no rounding. */
export function convert(amount: number, from: Currency, to: Currency, fx: FxSnapshot = FX): number {
  return (amount / fx.rates[from]) * fx.rates[to];
}

export function fxStale(now: Date, fx: FxSnapshot = FX): boolean {
  return daysBetween(fx.date, now) > FX_STALE_AFTER_DAYS;
}

const mapPercentiles = (p: Percentiles, fn: (n: number) => number): Percentiles => ({
  p10: p.p10 === null ? null : fn(p.p10), p25: p.p25 === null ? null : fn(p.p25), median: p.median === null ? null : fn(p.median),
  p75: p.p75 === null ? null : fn(p.p75), p90: p.p90 === null ? null : fn(p.p90),
});

function conversion(values: Percentiles | { mean: number }, from: Currency, now: Date, fx: FxSnapshot): Conversion | null {
  if (from === 'IDR') return null;
  const toIdr = (n: number) => convert(n, from, 'IDR', fx);
  return {
    idr: 'mean' in values ? { mean: toIdr(values.mean) } : mapPercentiles(values, toIdr),
    rate: convert(1, from, 'IDR', fx), from, date: fx.date, source: fx.source, url: fx.url, stale: fxStale(now, fx),
  };
}

export interface LocalInput {
  familyId: string | null;
  /** BPS occupation group, used when the role isn't in the list (ignored when familyId is set). */
  groupCode?: string | null;
  country: LocalCountry;
  province: string;
  industry: string | null;
  employment: EmploymentType;
}

export function localEstimate(input: LocalInput, now = new Date(), fx: FxSnapshot = FX): Estimate {
  const market = 'local';
  const family = findFamily(input.familyId);
  const group = !family && input.groupCode && BPS.occupation.groups[input.groupCode] ? input.groupCode : null;
  if (!family && !group) return { status: 'insufficient_data', market, reason: 'no_role' };
  if (input.country !== 'ID') return { status: 'insufficient_data', market, reason: 'unsupported_country' };
  const source = sourceRef('bps', now);
  if (input.employment === 'contractor') return { status: 'insufficient_data', market, reason: 'contractor_not_covered', source };
  const idn = family ? family.idn : group;
  if (!idn) return { status: 'insufficient_data', market, reason: 'no_occupation_match', source };

  const province = BPS.occupation.provinces.find(p => p.code === input.province) ?? BPS.occupation.provinces.find(p => p.code === ALL_INDONESIA)!;
  const mean = province.values[idn];
  // BPS leaves a cell empty when its relative standard error is 50% or more.
  if (!mean) return { status: 'insufficient_data', market, reason: 'not_published', source };

  const industryMean = input.industry ? BPS.sector.values[input.industry] : undefined;
  return {
    status: 'available', market, country: 'ID',
    geography: { kind: province.code === ALL_INDONESIA ? 'national' : 'province', name: province.name },
    occupation: { code: idn, title: BPS.occupation.groups[idn] ?? idn, system: 'BPS' },
    currency: 'IDR', payPeriod: 'monthly', basis: 'net', statistic: 'mean',
    values: { mean },
    conversion: conversion({ mean }, 'IDR', now, fx),
    industry: industryMean && input.industry
      ? { key: input.industry, mean: industryMean, source: { ...source, name: BPS.sector.source, url: BPS.sector.url, period: BPS.sector.period, referenceDate: BPS.sector.referenceDate, stale: monthsBetween(BPS.sector.referenceDate, now) > STALE_AFTER_MONTHS.bps } }
      : undefined,
    confidence: 'low',
    caveats: ['broad_group', 'mean_only', 'all_seniority', 'net_pay', 'rse'],
    source,
  };
}

export interface InternationalInput {
  familyId: string | null;
  /** Set when the user chose an occupation group instead of a listed role. */
  groupCode?: string | null;
  country: TargetCountry;
  arrangement: Arrangement;
  employment: EmploymentType;
}

export function internationalEstimate(input: InternationalInput, now = new Date(), fx: FxSnapshot = FX): Estimate {
  const market = 'international';
  const family = findFamily(input.familyId);
  if (!family) return { status: 'insufficient_data', market, reason: input.groupCode ? 'group_only' : 'no_role' };
  if (input.country !== 'US' && input.country !== 'GB') return { status: 'insufficient_data', market, reason: 'unsupported_country' };

  const id = input.country === 'US' ? 'bls' : 'ashe';
  const data: PercentileSourceData = id === 'bls' ? BLS : ASHE;
  const code = input.country === 'US' ? family.us : family.uk;
  const source = sourceRef(id, now);
  if (input.employment === 'contractor') return { status: 'insufficient_data', market, reason: 'contractor_not_covered', source };
  if (!code) return { status: 'insufficient_data', market, reason: 'no_occupation_match', source };
  const occ = data.occupations[code];
  if (!occ || occ.median == null) return { status: 'insufficient_data', market, reason: 'not_published', source };

  const values: Percentiles = { p10: occ.p10 ?? null, p25: occ.p25 ?? null, median: occ.median, p75: occ.p75 ?? null, p90: occ.p90 ?? null };
  const caveats: Caveat[] = ['all_seniority', 'gross_pay', 'national_only', 'employer_factors'];
  if (Object.values(values).some(v => v === null)) caveats.push('percentiles_suppressed');
  if (input.arrangement === 'remote') caveats.unshift('remote_not_covered');

  return {
    status: 'available', market, country: input.country,
    geography: { kind: 'national', name: data.geography },
    occupation: { code, title: occ.title, system: input.country === 'US' ? 'SOC 2018' : 'SOC 2020' },
    currency: data.currency, payPeriod: 'annual', basis: 'gross', statistic: 'percentiles',
    values,
    monthly: mapPercentiles(values, n => n / 12),
    conversion: conversion(values, data.currency, now, fx),
    confidence: values.p25 !== null && values.p75 !== null ? 'medium' : 'low',
    caveats,
    source,
  };
}

const normalize = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;

/** BPS occupation groups a user can choose when their role isn't listed (every group with published data). */
export const OCCUPATION_GROUPS: string[] = Object.keys(BPS.occupation.groups);

/** Suggests a job family from free text (a resume title or headline). The user always confirms it. */
export function suggestFamily(text: string | null | undefined, families: JobFamily[] = FAMILIES): string | null {
  if (!text) return null;
  const t = normalize(text);
  let best: { id: string; len: number } | null = null;
  for (const f of families) {
    for (const k of f.keywords) {
      const key = normalize(k);
      if (t.includes(key) && (!best || key.length > best.len)) best = { id: f.id, len: key.length };
    }
  }
  return best?.id ?? null;
}
