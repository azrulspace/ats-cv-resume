'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { AlertTriangleIcon, InfoIcon, SlidersHorizontalIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useI18n } from '@/components/i18n/I18nProvider';
import { INTL_LOCALE } from '@/lib/i18n/config';
import { findFamily } from '@/lib/salary/benchmarks';
import RolePicker from './RolePicker';
import {
  ALL_INDONESIA, ARRANGEMENTS, EMPLOYMENT_TYPES, INDUSTRIES, LOCAL_COUNTRIES, PROVINCES, SENIORITIES, SUPPORTED_TARGETS, TARGET_COUNTRIES,
  internationalEstimate, localEstimate,
  type Arrangement, type EmploymentType, type Estimate, type LocalCountry, type Percentiles, type Seniority, type TargetCountry,
} from '@/lib/salary/estimate';

type Option = { value: string; label: string };

function Field({ label, value, items, onChange, testId, placeholder }: { label: string; value: string; items: Option[]; onChange: (v: string) => void; testId?: string; placeholder?: string }) {
  return (
    <div className="space-y-1">
      <span className="text-xs font-medium text-muted-foreground" aria-hidden>{label}</span>
      <Select items={items} value={value} onValueChange={v => onChange(String(v ?? ''))}>
        <SelectTrigger className="w-full" aria-label={label} data-testid={testId}>
          <SelectValue placeholder={placeholder ?? label} />
        </SelectTrigger>
        <SelectContent>
          {items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

/**
 * Local and international salary estimates from curated official benchmarks (v1.3.5).
 * Everything here is computed in the browser from committed data: no AI and no network call.
 * One component for the standalone Salary page and the analysis report (v1.4.1), so both use the
 * same benchmark code. In the report the role and level come from the analysis (`fromResume`):
 * they are shown as a summary and the user only picks countries, unless they choose to adjust them.
 */
export default function SalaryInsights({ initialFamily, initialSeniority, suggested = false, fromResume = false, now }: {
  initialFamily: string | null;
  /** Experience level to start with (the career level inferred by the analysis). */
  initialSeniority?: Seniority | null;
  /** The role was suggested from the resume (the user is asked to confirm it). */
  suggested?: boolean;
  /** Role and level were inferred from the resume: show them as a summary with an "Adjust" option. */
  fromResume?: boolean;
  /** Fixed clock for tests. */
  now?: Date;
}) {
  const { t, locale } = useI18n();
  const s = t.salary;

  // "family:<id>" (a listed role) or "group:<code>" (an occupation group, when the role isn't listed).
  const [role, setRole] = useState<string>(findFamily(initialFamily) ? `family:${findFamily(initialFamily)!.id}` : '');
  const familyId = role.startsWith('family:') ? role.slice(7) : '';
  const groupCode = role.startsWith('group:') ? role.slice(6) : null;
  const [seniority, setSeniority] = useState<Seniority>(initialSeniority ?? 'mid');
  // In the report, the pickers stay hidden until the user wants to change what the analysis inferred.
  const [adjusting, setAdjusting] = useState(!fromResume || !findFamily(initialFamily));
  const [employment, setEmployment] = useState<EmploymentType>('employee');
  const [localCountry, setLocalCountry] = useState<LocalCountry>('ID');
  const [province, setProvince] = useState<string>(ALL_INDONESIA);
  const [industry, setIndustry] = useState<string>('any');
  const [target, setTarget] = useState<TargetCountry>('US');
  const [arrangement, setArrangement] = useState<Arrangement>('relocate');

  const regionName = useMemo(() => {
    const names = new Intl.DisplayNames([INTL_LOCALE[locale]], { type: 'region' });
    return (code: string) => names.of(code) ?? code;
  }, [locale]);

  const clock = now ?? new Date();
  const local = localEstimate({ familyId: familyId || null, groupCode, country: localCountry, province, industry: industry === 'any' ? null : industry, employment }, clock);
  const intl = internationalEstimate({ familyId: familyId || null, groupCode, country: target, arrangement, employment }, clock);


  return (
    <div className="space-y-4" data-testid="salary-insights">
      {!adjusting ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4" data-testid="salary-profile">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">{s.role}</dt>
            <dd className="font-medium" data-testid="salary-profile-role">{s.families[familyId as keyof typeof s.families] ?? familyId}</dd>
            <dt className="text-muted-foreground">{s.seniority}</dt>
            <dd className="font-medium" data-testid="salary-profile-level">{s.seniorities[seniority]}</dd>
            <dt className="text-muted-foreground">{s.employment}</dt>
            <dd>{s.employmentTypes[employment]}</dd>
          </dl>
          <div className="space-y-1 text-right">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setAdjusting(true)} data-testid="salary-adjust">
              <SlidersHorizontalIcon className="size-3.5" aria-hidden /> {s.adjust}
            </Button>
            <p className="max-w-56 text-xs text-muted-foreground">{s.fromResume}</p>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-3">
          <div className="sm:col-span-3 space-y-1">
            <RolePicker value={role} onChange={setRole} testId="salary-role" />
            {suggested && familyId && familyId === initialFamily && <p className="text-xs text-muted-foreground">{s.roleSuggested}</p>}
            {groupCode && <p className="text-xs text-muted-foreground" data-testid="salary-group-note">{s.groupChosen}</p>}
          </div>
          <Field label={s.seniority} value={seniority} onChange={v => setSeniority(v as Seniority)} testId="salary-seniority" items={SENIORITIES.map(v => ({ value: v, label: s.seniorities[v] }))} />
          <Field label={s.employment} value={employment} onChange={v => setEmployment(v as EmploymentType)} items={EMPLOYMENT_TYPES.map(v => ({ value: v, label: s.employmentTypes[v] }))} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-4" aria-labelledby="salary-local" data-testid="salary-local">
          <h3 id="salary-local" className="font-semibold">{s.localTitle}</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label={s.country} value={localCountry} onChange={v => setLocalCountry(v as LocalCountry)} testId="salary-local-country"
              items={LOCAL_COUNTRIES.map(c => ({ value: c, label: c === 'OTHER' ? s.otherCountry : regionName(c) }))} />
            {localCountry === 'ID' && (
              <Field label={s.province} value={province} onChange={setProvince} testId="salary-province"
                items={PROVINCES.map(p => ({ value: p.code, label: p.code === ALL_INDONESIA ? s.allIndonesia : p.name }))} />
            )}
            {localCountry === 'ID' && (
              <div className="sm:col-span-2">
                <Field label={s.industry} value={industry} onChange={setIndustry}
                  items={[{ value: 'any', label: s.anyIndustry }, ...INDUSTRIES.map(k => ({ value: k, label: s.industries[k as keyof typeof s.industries] ?? k }))]} />
              </div>
            )}
          </div>
          <EstimateView estimate={local} seniority={seniority} regionName={regionName} />
        </section>

        <section className="rounded-xl border border-border bg-card p-4" aria-labelledby="salary-intl" data-testid="salary-international">
          <h3 id="salary-intl" className="font-semibold">{s.internationalTitle}</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label={s.targetCountry} value={target} onChange={v => setTarget(v as TargetCountry)} testId="salary-target"
              items={TARGET_COUNTRIES.map(c => ({ value: c, label: regionName(c) }))} />
            <Field label={s.arrangement} value={arrangement} onChange={v => setArrangement(v as Arrangement)}
              items={ARRANGEMENTS.map(v => ({ value: v, label: s.arrangements[v] }))} />
          </div>
          <EstimateView estimate={intl} seniority={seniority} regionName={regionName} />
        </section>
      </div>

      <div className="space-y-1 text-xs text-muted-foreground">
        <p>{s.disclaimer}</p>
        <p>{s.coverage}</p>
      </div>
    </div>
  );

}

function EstimateView({ estimate, seniority, regionName }: { estimate: Estimate; seniority: Seniority; regionName: (c: string) => string }) {
  const { t, f, currency, date } = useI18n();
  const s = t.salary;
  if (estimate.status === 'insufficient_data') {
    return (
      <div className="mt-4 rounded-lg border border-dashed border-border p-3 text-sm" data-testid="salary-insufficient" role="status">
        <p className="font-medium">{s.insufficientTitle}</p>
        <p className="mt-1 text-muted-foreground">{s.insufficient[estimate.reason]}</p>
        {estimate.reason === 'unsupported_country' && (
          <p className="mt-1 text-xs text-muted-foreground">{f(s.tryCovered, { countries: ['ID', ...SUPPORTED_TARGETS].map(regionName).join(', ') })}</p>
        )}
        {estimate.source && <p className="mt-2 text-xs text-muted-foreground">{s.source}: <a className="underline" href={estimate.source.url} target="_blank" rel="noreferrer">{estimate.source.name}</a> · {estimate.source.period}</p>}
      </div>
    );
  }

  const money = (n: number | null) => (n === null ? s.notPublished : currency(Math.round(n), estimate.currency, { maximumFractionDigits: 0 }));
  const idr = (n: number) => currency(n, 'IDR', { notation: 'compact', maximumSignificantDigits: 3 });
  const range = (lo: number | null, hi: number | null) => (lo === null || hi === null ? s.notPublished : `${money(lo)} – ${money(hi)}`);
  const v = estimate.values;
  const geography = estimate.geography.kind === 'province' ? `${estimate.geography.name}, ${regionName('ID')}` : regionName(estimate.country);

  return (
    <div className="mt-4 space-y-3 text-sm" data-testid="salary-estimate">
      {'mean' in v ? (
        <div>
          <p className="text-xs text-muted-foreground">{s.average}</p>
          <p className="text-2xl font-semibold tabular-nums">{f(s.perMonth, { amount: money(v.mean) })}</p>
        </div>
      ) : (
        <PercentileBlock v={v} money={money} range={range} monthly={estimate.monthly ?? null} annual={estimate.annual ?? null} perMonth={estimate.payPeriod === 'monthly'} />
      )}
      {estimate.mean !== undefined && <p className="text-xs text-muted-foreground">{f(s.averageAlso, { amount: money(estimate.mean) })}</p>}

      <p className="text-xs text-muted-foreground">{'mean' in v ? s.seniorityHintMean : s.seniorityHint[seniority]}</p>

      {estimate.conversion && !('mean' in estimate.conversion.idr) && (
        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-xs font-medium">{s.inRupiah}</p>
          {estimate.conversion.idr.median !== null && (
            <p className="tabular-nums">{f(s.inRupiahValue, { amount: idr(estimate.conversion.idr.median), monthly: idr(estimate.conversion.idr.median / 12) })}</p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            {f(s.fxNote, { currency: estimate.conversion.from, rate: currency(estimate.conversion.rate, 'IDR'), date: date(estimate.conversion.date) })}
          </p>
          {estimate.conversion.stale && <p className="mt-1 text-xs text-warning">{f(s.fxStale, { date: date(estimate.conversion.date) })}</p>}
        </div>
      )}

      {estimate.industry && (
        <p className="text-xs text-muted-foreground">
          {f(s.industryContext, { industry: s.industries[estimate.industry.key as keyof typeof s.industries] ?? estimate.industry.key, period: date(estimate.industry.source.referenceDate, { month: 'long', year: 'numeric' }), amount: money(estimate.industry.mean) })}
        </p>
      )}

      {estimate.source.stale && (
        <p className="flex items-start gap-1.5 text-xs text-warning" role="note"><AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />{s.stale}</p>
      )}

      <ul className="space-y-1 text-xs text-muted-foreground">
        {estimate.caveats.map(c => (
          <li key={c} className="flex gap-1.5"><InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />{s.caveats[c]}</li>
        ))}
      </ul>

      <details className="rounded-lg border border-border p-3 text-xs">
        <summary className="cursor-pointer font-medium">{s.details}</summary>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <Row label={s.occupation}>
            {estimate.occupation.system === 'BPS'
              ? s.groups[estimate.occupation.code as keyof typeof s.groups] ?? estimate.occupation.title
              : estimate.occupation.system === 'MASCO 2020'
                ? `${s.mascoGroups[estimate.occupation.code as keyof typeof s.mascoGroups] ?? estimate.occupation.code} (MASCO 2020)`
                : estimate.occupation.system === 'MOM'
                  ? `${estimate.occupation.title} (MOM)`
                  : `${estimate.occupation.title} (${estimate.occupation.system} ${estimate.occupation.code})`}
          </Row>
          <Row label={s.geography}>{geography}</Row>
          <Row label={s.payBasis}>{s.bases[`${estimate.basis}_${estimate.payPeriod}` as keyof typeof s.bases] ?? estimate.basis} · {estimate.currency}</Row>
          <Row label={s.period}>{date(estimate.source.referenceDate, { month: 'long', year: 'numeric' })} ({estimate.source.period})</Row>
          <Row label={s.source}>
            <a className="underline" href={estimate.source.url} target="_blank" rel="noreferrer">{estimate.source.name}</a>
            {' · '}{f(s.retrieved, { date: date(estimate.source.retrievedAt) })}
          </Row>
          <Row label={s.covers}>{estimate.source.population}</Row>
          <Row label={s.licence}>{estimate.source.licence}</Row>
        </dl>
        <p className="mt-2">{f(s.confidence, { level: s.confidenceLevels[estimate.confidence] })}</p>
      </details>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

function PercentileBlock({ v, money, range, monthly, annual, perMonth }: {
  v: Percentiles; money: (n: number | null) => string; range: (lo: number | null, hi: number | null) => string;
  monthly: Percentiles | null; annual: Percentiles | null; perMonth: boolean;
}) {
  const { t, f } = useI18n();
  const s = t.salary;
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{s.median}</p>
      <p className="text-2xl font-semibold tabular-nums">{f(perMonth ? s.perMonth : s.perYear, { amount: money(v.median) })}</p>
      {monthly?.median != null && <p className="text-xs text-muted-foreground">{f(s.monthlyEquivalent, { amount: money(monthly.median) })}</p>}
      {annual?.median != null && <p className="text-xs text-muted-foreground">{f(s.annualEquivalent, { amount: money(annual.median) })}</p>}
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">{s.middleRange}</dt><dd className="tabular-nums">{range(v.p25, v.p75)}</dd>
        <dt className="text-muted-foreground">{s.wideRange}</dt><dd className="tabular-nums">{range(v.p10, v.p90)}</dd>
      </dl>
    </div>
  );
}
