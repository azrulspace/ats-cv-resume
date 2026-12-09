import { z } from 'zod';
import familiesJson from './data/families.json';
import blsJson from './data/bls.json';
import asheJson from './data/ashe.json';
import bpsJson from './data/bps.json';
import fxJson from './data/fx.json';

/**
 * Curated salary benchmarks and exchange rates, committed as JSON (src/lib/salary/data) and
 * refreshed from official sources by scripts/salary/* (see docs/SALARY_DATA.md). Every file is
 * checked against these schemas when the module loads, so a malformed update fails the build
 * and the tests instead of showing wrong numbers.
 */

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const money = z.number().int().positive().nullable();

const SourceMeta = {
  source: z.string().min(5),
  url: z.string().url(),
  licence: z.string().min(5),
  period: z.string().min(3),
  referenceDate: date,
  retrievedAt: date,
  population: z.string().min(5),
};

const PercentileOccupation = z.object({
  title: z.string().min(2),
  p10: money.optional(), p25: money.optional(), median: money.optional(), p75: money.optional(), p90: money.optional(),
});

const PercentileSource = z.object({
  ...SourceMeta,
  geography: z.string(),
  currency: z.enum(['USD', 'GBP']),
  payPeriod: z.literal('annual'),
  basis: z.literal('gross'),
  occupations: z.record(z.string(), PercentileOccupation),
});
export type PercentileSourceData = z.infer<typeof PercentileSource>;

const BpsCommon = {
  ...SourceMeta,
  currency: z.literal('IDR'),
  payPeriod: z.literal('monthly'),
  basis: z.literal('net'),
  statistic: z.literal('mean'),
  tableUpdated: z.string().nullable(),
};

const BpsData = z.object({
  occupation: z.object({
    ...BpsCommon,
    note: z.string(),
    groups: z.record(z.string(), z.string()),
    provinces: z.array(z.object({ code: z.string(), name: z.string(), values: z.record(z.string(), z.number().int().positive()) })).min(1),
  }),
  sector: z.object({
    ...BpsCommon,
    geography: z.string(),
    values: z.record(z.string(), z.number().int().positive()),
  }),
});

export const CURRENCIES = ['IDR', 'USD', 'GBP', 'EUR'] as const;
export type Currency = (typeof CURRENCIES)[number];

const FxData = z.object({
  source: z.string(), url: z.string().url(), licence: z.string(),
  base: z.literal('EUR'), date, retrievedAt: date,
  rates: z.object({ EUR: z.literal(1), IDR: z.number().positive(), USD: z.number().positive(), GBP: z.number().positive() }),
});
export type FxSnapshot = z.infer<typeof FxData>;

const FamiliesData = z.object({
  families: z.array(z.object({
    id: z.string().regex(/^[a-z_]+$/),
    us: z.string().regex(/^\d{2}-\d{4}$/).nullable(),
    uk: z.string().regex(/^\d{4}$/).nullable(),
    idn: z.string().regex(/^\d{3}$/).nullable(),
    keywords: z.array(z.string().min(2)).min(1),
  })).min(1),
});
export type JobFamily = z.infer<typeof FamiliesData>['families'][number];

export const FAMILIES: JobFamily[] = FamiliesData.parse(familiesJson).families;

export const BLS: PercentileSourceData = PercentileSource.parse(blsJson);
export const ASHE: PercentileSourceData = PercentileSource.parse(asheJson);
export const BPS = BpsData.parse(bpsJson);
export const FX: FxSnapshot = FxData.parse(fxJson);

export const FAMILY_IDS = FAMILIES.map(f => f.id);
export const findFamily = (id: string | null | undefined) => FAMILIES.find(f => f.id === id) ?? null;
