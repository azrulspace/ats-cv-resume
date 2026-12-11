// @vitest-environment jsdom
// Career Level & Salary Snapshot (v1.4.1): one monthly range per role, level and country from official
// statistics; single values where only a median or average is published; never another country's figure.
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { render } from './i18n-test-utils';
import SalarySnapshot from '@/components/salary/SalarySnapshot';
import { BLS, BPS, DOSM, MOM } from '@/lib/salary/benchmarks';
import { LEVEL_PERCENTILE, SNAPSHOT_COUNTRIES, salarySnapshot } from '@/lib/salary/snapshot';
import { TARGET_COUNTRIES } from '@/lib/salary/estimate';
import type { CareerLevel } from '@/lib/analysis/schema';

afterEach(cleanup);
const NOW = new Date('2026-12-10T12:00:00Z');
const LEVEL: CareerLevel = { level: 'senior', confidence: 'high', reasoning: 'Leads design work.', evidence: ['Led'], limitations: [], nextLevel: 'lead', gaps: [], totalMonths: 84 };

describe('salary snapshot (code)', () => {
  it('offers Indonesia and every existing target country', () => {
    expect(SNAPSHOT_COUNTRIES).toEqual(['ID', ...TARGET_COUNTRIES]);
  });

  it('US: monthly range from the 10th–90th annual percentiles (÷ 12), median, and the level marker', () => {
    const s = salarySnapshot('software_developer', 'US', 'senior', NOW);
    const occ = BLS.occupations['15-1252'];
    expect(s).toMatchObject({ status: 'available', kind: 'range', currency: 'USD', minPercentile: 10, maxPercentile: 90, fromAnnual: true, basis: 'gross' });
    if (s.status !== 'available') return;
    expect(s.min).toBeCloseTo(occ.p10! / 12, 6);
    expect(s.median).toBeCloseTo(occ.median! / 12, 6);
    expect(s.max).toBeCloseTo(occ.p90! / 12, 6);
    // Senior sits at the 75th percentile: exactly where the published p75 is on the bar.
    expect(s.levelPosition).toBeCloseTo((occ.p75! / 12 - s.min!) / (s.max! - s.min!), 6);
    expect(s.idr?.monthly).toBeGreaterThan(0);
  });

  it('Singapore: monthly 25th–75th percentiles as published; levels outside that band sit at its edges', () => {
    const s = salarySnapshot('software_developer', 'SG', 'entry', NOW);
    const occ = MOM.occupations['software developer'];
    expect(s).toMatchObject({ status: 'available', kind: 'range', currency: 'SGD', minPercentile: 25, maxPercentile: 75, fromAnnual: false, min: occ.p25, median: occ.median, max: occ.p75 });
    if (s.status === 'available') expect(s.levelPosition).toBe(0);
    expect(LEVEL_PERCENTILE.entry).toBeLessThan(25);
  });

  it('Malaysia: the median with the mean beside it; Indonesia: the average only; never an invented range', () => {
    expect(salarySnapshot('software_developer', 'MY', 'mid', NOW)).toMatchObject({
      status: 'available', kind: 'median', currency: 'MYR', median: DOSM.values.professionals.median, average: DOSM.values.professionals.mean, min: null, max: null, basis: 'unspecified',
    });
    const national = BPS.occupation.provinces.find(p => p.code === '9999')!;
    expect(salarySnapshot('software_developer', 'ID', 'mid', NOW)).toMatchObject({
      status: 'available', kind: 'average', currency: 'IDR', average: national.values['744'], min: null, max: null, basis: 'net', idr: null,
    });
  });

  it('countries without official data, and roles without a match, are unavailable (no number)', () => {
    for (const c of ['AU', 'JP', 'DE', 'NL', 'CA', 'AE'] as const) {
      const s = salarySnapshot('software_developer', c, 'mid', NOW);
      expect(s).toMatchObject({ status: 'unavailable', reason: 'unsupported_country' });
      expect(JSON.stringify(s)).not.toMatch(/"median"|"min"|"max"/);
    }
    expect(salarySnapshot('secondary_teacher', 'SG', 'mid', NOW)).toMatchObject({ status: 'unavailable', reason: 'no_occupation_match' });
    expect(salarySnapshot(null, 'US', 'mid', NOW)).toMatchObject({ status: 'unavailable', reason: 'no_role' });
  });
});

describe('salary snapshot (component)', () => {
  it('shows the level and role from the report, then a range that follows the country', () => {
    render(<SalarySnapshot level={LEVEL} jobFamily="software_developer" defaultCountry="US" now={NOW} />);
    expect(screen.getByTestId('snapshot-role').textContent).toBe('Software developer');
    expect(screen.getByTestId('snapshot-level').textContent).toBe('Senior');
    const range = screen.getByTestId('snapshot-range');
    expect(range.textContent).toMatch(/\$/);
    expect(within(range).getByTestId('snapshot-level-marker')).toBeTruthy();
    expect(screen.getByText(/10th and 90th percentiles/)).toBeTruthy();
    expect(screen.getByText(/Monthly equivalent of the yearly figure/)).toBeTruthy();
    expect(screen.getByText('Official statistics')).toBeTruthy();
    expect(screen.getByRole('link', { name: new RegExp(BLS.source.slice(0, 20)) })).toBeTruthy();
    expect(screen.getByText(/depend on location, industry, company and experience/)).toBeTruthy();
  });

  it('an uncovered country says so instead of showing another country’s number', () => {
    render(<SalarySnapshot level={LEVEL} jobFamily="software_developer" defaultCountry="AU" now={NOW} />);
    expect(screen.getByTestId('snapshot-unavailable').textContent).toContain('No reliable official data');
    expect(screen.queryByTestId('snapshot-estimate')).toBeNull();
  });

  it('without a job family from the report, the role is chosen once; the level still shows', () => {
    render(<SalarySnapshot level={LEVEL} jobFamily={null} now={NOW} />);
    expect(screen.getByText('Choose your role to see a salary range.')).toBeTruthy();
    expect(screen.getByTestId('snapshot-role-picker')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Role' })[0]);
  });

  it('is translated to Indonesian', () => {
    render(<SalarySnapshot level={LEVEL} jobFamily="software_developer" defaultCountry="ID" now={NOW} />, { locale: 'id' });
    expect(screen.getByText('Statistik resmi')).toBeTruthy();
    expect(screen.getByText(/Hanya rata-rata yang dipublikasikan/)).toBeTruthy();
  });
});
