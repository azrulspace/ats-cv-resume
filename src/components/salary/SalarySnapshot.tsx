'use client';

import { useMemo, useState } from 'react';
import { InfoIcon } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useI18n } from '@/components/i18n/I18nProvider';
import { INTL_LOCALE } from '@/lib/i18n/config';
import { findFamily } from '@/lib/salary/benchmarks';
import { SNAPSHOT_COUNTRIES, salarySnapshot, type SnapshotCountry } from '@/lib/salary/snapshot';
import type { Seniority } from '@/lib/salary/estimate';
import type { CareerLevel } from '@/lib/analysis/schema';
import { cn } from '@/lib/utils';
import RolePicker from './RolePicker';

/**
 * Career Level & Salary Snapshot inside the analysis report (v1.4.1), replacing the standalone Salary page.
 * The level comes from the analysis; the role from the report's job family (the user picks one only when
 * the report has none). The user only switches countries. Numbers come from official statistics in code.
 */
export default function SalarySnapshot({ level, jobFamily, defaultCountry = 'ID', compact = false, now }: {
  level: CareerLevel | null | undefined;
  jobFamily: string | null;
  defaultCountry?: SnapshotCountry;
  /** Narrower layout for the builder panel. */
  compact?: boolean;
  /** Fixed clock for tests. */
  now?: Date;
}) {
  const { t, f, currency, date, locale } = useI18n();
  const u = t.improve.snapshot;
  const s = t.salary;
  const [country, setCountry] = useState<SnapshotCountry>(defaultCountry);
  const initialRole = findFamily(jobFamily) ? `family:${jobFamily}` : '';
  const [role, setRole] = useState<string>(initialRole);
  const familyId = role.startsWith('family:') ? role.slice(7) : null;
  const seniority = (level?.level ?? null) as Seniority | null;

  const regionName = useMemo(() => {
    const names = new Intl.DisplayNames([INTL_LOCALE[locale]], { type: 'region' });
    return (code: string) => names.of(code) ?? code;
  }, [locale]);
  const countryItems = SNAPSHOT_COUNTRIES.map(c => ({ value: c, label: regionName(c) }));

  const snap = salarySnapshot(familyId, country, seniority, now ?? new Date());
  const money = (n: number) => currency(Math.round(n), snap.status === 'available' ? snap.currency : 'IDR', { maximumFractionDigits: 0 });

  return (
    <div className={cn('space-y-3 rounded-xl border border-border bg-card', compact ? 'p-3' : 'p-4')} data-testid="salary-snapshot">
      <div className={cn('grid gap-3', !compact && 'sm:grid-cols-2')}>
        <div className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground">{u.role}</span>
          {initialRole ? (
            <p className="text-sm font-medium" data-testid="snapshot-role">{s.families[familyId as keyof typeof s.families] ?? familyId}</p>
          ) : (
            <RolePicker value={role} onChange={setRole} testId="snapshot-role-picker" />
          )}
          {seniority && <p className="text-xs text-muted-foreground" data-testid="snapshot-level">{s.seniorities[seniority]}</p>}
        </div>
        <div className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground" aria-hidden>{u.country}</span>
          <Select items={countryItems} value={country} onValueChange={v => setCountry(String(v) as SnapshotCountry)}>
            <SelectTrigger className="w-full" aria-label={u.country} data-testid="snapshot-country"><SelectValue /></SelectTrigger>
            <SelectContent>{countryItems.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      {!familyId ? (
        <p className="text-sm text-muted-foreground">{u.chooseRole}</p>
      ) : snap.status === 'unavailable' ? (
        <div role="status" className="rounded-lg border border-dashed border-border p-3 text-sm" data-testid="snapshot-unavailable">
          <p className="font-medium">{s.insufficientTitle}</p>
          <p className="mt-1 text-muted-foreground">{snap.reason === 'unsupported_country' || snap.reason === 'no_role' ? u.unavailable : s.insufficient[snap.reason]}</p>
        </div>
      ) : (
        <div className="space-y-3" data-testid="snapshot-estimate">
          {snap.kind === 'range' && snap.min != null && snap.max != null && snap.median != null ? (
            <RangeBar
              min={money(snap.min)} median={money(snap.median)} max={money(snap.max)}
              medianPosition={(snap.median - snap.min) / (snap.max - snap.min)}
              levelPosition={snap.levelPosition}
              levelLabel={seniority ? f(u.levelMarker, { level: s.seniorities[seniority] }) : null}
            />
          ) : (
            <div>
              <p className="text-xs text-muted-foreground">{snap.kind === 'average' ? s.average : u.median}</p>
              <p className="text-2xl font-semibold tabular-nums" data-testid="snapshot-single">
                {money((snap.kind === 'average' ? snap.average : snap.median) ?? 0)} <span className="text-sm font-normal text-muted-foreground">{u.perMonth}</span>
              </p>
              <p className="text-xs text-muted-foreground">{snap.kind === 'average' ? u.averageOnly : u.medianOnly}</p>
            </div>
          )}
          <ul className="space-y-1 text-xs text-muted-foreground">
            {snap.kind === 'range' && snap.minPercentile && snap.maxPercentile && <li>{f(u.percentiles, { min: snap.minPercentile, max: snap.maxPercentile })}</li>}
            {snap.kind !== 'average' && snap.average != null && <li>{f(u.average, { amount: money(snap.average) })}</li>}
            {snap.fromAnnual && <li>{u.fromAnnual}</li>}
            <li>{u.bases[snap.basis]}</li>
            {snap.occupation.system === 'BPS' && <li>{f(u.broad, { group: s.groups[snap.occupation.code as keyof typeof s.groups] ?? snap.occupation.title })}</li>}
            {snap.occupation.system === 'MASCO 2020' && <li>{f(u.broad, { group: s.mascoGroups[snap.occupation.code as keyof typeof s.mascoGroups] ?? snap.occupation.code })}</li>}
            {snap.idr && <li>{f(u.idr, { amount: currency(snap.idr.monthly, 'IDR', { notation: 'compact', maximumSignificantDigits: 3 }), date: date(snap.idr.date) })}</li>}
          </ul>
          <p className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="rounded-full border border-success/40 px-2 py-0.5 font-medium text-success">{u.official}</span>
            <a className="text-muted-foreground underline" href={snap.source.url} target="_blank" rel="noreferrer">{f(u.source, { source: snap.source.name, period: snap.source.period })}</a>
          </p>
        </div>
      )}
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground"><InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />{u.disclaimer}</p>
    </div>
  );
}

/** Min–median–max bar with an optional marker where the user's level usually sits. */
function RangeBar({ min, median, max, medianPosition, levelPosition, levelLabel }: {
  min: string; median: string; max: string; medianPosition: number; levelPosition: number | null; levelLabel: string | null;
}) {
  const { t } = useI18n();
  const u = t.improve.snapshot;
  const pct = (x: number) => `${Math.max(0, Math.min(100, x * 100))}%`;
  return (
    <div data-testid="snapshot-range">
      <div className="flex items-end justify-between gap-2 text-xs">
        <div><p className="text-muted-foreground">{u.min}</p><p className="font-medium tabular-nums">{min}</p></div>
        <div className="text-center"><p className="text-muted-foreground">{u.median}</p><p className="text-lg font-semibold tabular-nums">{median}</p></div>
        <div className="text-right"><p className="text-muted-foreground">{u.max}</p><p className="font-medium tabular-nums">{max}</p></div>
      </div>
      <div className="relative mt-2 h-2.5 rounded-full bg-gradient-to-r from-muted via-foreground/30 to-muted" role="img" aria-label={`${u.min} ${min}, ${u.median} ${median}, ${u.max} ${max} ${u.perMonth}`}>
        <span className="absolute top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded bg-foreground" style={{ left: pct(medianPosition) }} aria-hidden />
        {levelPosition !== null && (
          <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-primary shadow" style={{ left: pct(levelPosition) }} aria-hidden data-testid="snapshot-level-marker" />
        )}
      </div>
      <p className="mt-1 text-right text-xs text-muted-foreground">{u.perMonth}</p>
      {levelPosition !== null && levelLabel && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-2.5 rounded-full bg-primary" aria-hidden />{levelLabel}</p>
      )}
    </div>
  );
}
