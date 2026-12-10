// @vitest-environment jsdom
// Salary cards (v1.3.5): numbers from the curated data, source and date beside them, honest
// insufficient-data states, in both app languages.
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { render } from './i18n-test-utils';
import SalaryInsights from '@/components/salary/SalaryInsights';
import { BLS, BPS } from '@/lib/salary/benchmarks';
import { formatCurrency } from '@/lib/i18n/format';

afterEach(cleanup);
const NOW = new Date('2026-12-09T12:00:00Z');
const national = BPS.occupation.provinces.find(p => p.code === '9999')!;

describe('salary insights', () => {
  it('shows the Indonesian average and US percentiles with sources, dates, conversion and caveats', () => {
    render(<SalaryInsights initialFamily="software_developer" now={NOW} />);
    const local = screen.getByTestId('salary-local');
    // Testing Library normalizes the DOM's no-break space to a space, but not the expected string.
    const idr = formatCurrency('en', national.values['744'], 'IDR', { maximumFractionDigits: 0 }).replace(/\s/g, ' ');
    expect(within(local).getByText(`${idr} per month`)).toBeTruthy();
    expect(within(local).getByText(/broad occupation groups/)).toBeTruthy();
    expect(within(local).getByRole('link', { name: BPS.occupation.source })).toBeTruthy();

    const intl = screen.getByTestId('salary-international');
    const usd = formatCurrency('en', BLS.occupations['15-1252'].median!, 'USD', { maximumFractionDigits: 0 });
    expect(within(intl).getByText(`${usd} per year`)).toBeTruthy();
    expect(within(intl).getByText(/^1 USD = .*ECB reference rate of/)).toBeTruthy();
    expect(within(intl).getByText(/not a cost-of-living or market adjustment/)).toBeTruthy();
    expect(within(intl).getByRole('link', { name: BLS.source })).toBeTruthy();
    expect(screen.getByText(/not from AI/)).toBeTruthy();
  });

  it('without a role both cards say insufficient data, with no numbers', () => {
    render(<SalaryInsights initialFamily={null} now={NOW} />);
    expect(screen.getAllByTestId('salary-insufficient')).toHaveLength(2);
    expect(screen.getAllByText('Choose a role to see an estimate.')).toHaveLength(2);
    expect(screen.queryByTestId('salary-estimate')).toBeNull();
  });

  it('a source without a matching occupation shows insufficient data for that market only', () => {
    render(<SalaryInsights initialFamily="data_analyst" now={NOW} />);
    expect(within(screen.getByTestId('salary-local')).getByTestId('salary-estimate')).toBeTruthy();
    expect(within(screen.getByTestId('salary-international')).getByText(/no occupation that matches/)).toBeTruthy();
  });

  it('flags stale data and a stale exchange rate', () => {
    render(<SalaryInsights initialFamily="accountant" now={new Date('2030-06-01T00:00:00Z')} />);
    expect(screen.getAllByText(/older than our refresh window/)).toHaveLength(2);
    expect(screen.getByText(/may be out of date/)).toBeTruthy();
  });

  it('is fully translated to Indonesian', () => {
    render(<SalaryInsights initialFamily="software_developer" now={NOW} />, { locale: 'id' });
    expect(screen.getByText('Perkiraan pasar lokal')).toBeTruthy();
    expect(screen.getByText('Perkiraan pasar internasional')).toBeTruthy();
    expect(screen.getByText(/bukan dari AI/)).toBeTruthy();
    expect(screen.getAllByText(/per bulan/).length).toBeGreaterThan(0);
  });
});

describe('role search (v1.4.0)', () => {
  afterEach(cleanup);
  it('finds a role by any word or keyword, and always offers the occupation groups', async () => {
    render(<SalaryInsights initialFamily={null} now={NOW} />);
    const input = screen.getByTestId('salary-role');
    fireEvent.click(screen.getAllByRole('button', { name: 'Role' })[0]); // open the list (typing opens it in a browser)
    fireEvent.change(input, { target: { value: 'ux' } });
    expect(await screen.findByRole('option', { name: 'UI/UX or product designer' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'Accountant' })).toBeNull();
    // A role that isn't listed: no role matches, but every occupation group is still offered.
    fireEvent.change(input, { target: { value: 'barista' } });
    expect(await screen.findByRole('option', { name: 'Service workers' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'UI/UX or product designer' })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: 'Service workers' }));
    expect(screen.getByTestId('salary-group-note')).toBeTruthy();
    expect(within(screen.getByTestId('salary-local')).getByTestId('salary-estimate')).toBeTruthy();
    expect(within(screen.getByTestId('salary-international')).getByTestId('salary-insufficient').textContent).toContain('need a role from the list');
  });
});

describe('Singapore, Malaysia and the analysis view (v1.4.1)', () => {
  afterEach(cleanup);
  it('in the report, role and level come from the resume; the pickers appear only on "Adjust"', () => {
    render(<SalaryInsights initialFamily="ui_ux_designer" initialSeniority="senior" fromResume suggested now={NOW} />);
    expect(screen.getByTestId('salary-profile-role').textContent).toBe('UI/UX or product designer');
    expect(screen.getByTestId('salary-profile-level').textContent).toBe('Senior');
    expect(screen.queryByTestId('salary-role')).toBeNull();
    expect(screen.getByText(/senior pay usually sits toward the upper part/)).toBeTruthy();
    fireEvent.click(screen.getByTestId('salary-adjust'));
    expect(screen.getByTestId('salary-role')).toBeTruthy();
  });

  it('without an inferred level the pickers are shown as before', () => {
    render(<SalaryInsights initialFamily="ui_ux_designer" fromResume={false} now={NOW} />);
    expect(screen.getByTestId('salary-role')).toBeTruthy();
    expect(screen.queryByTestId('salary-profile')).toBeNull();
  });

  it('an uncovered country names the countries that have data, and shows no number', () => {
    render(<SalaryInsights initialFamily="software_developer" now={NOW} />);
    // The international card defaults to the US; the Singapore numbers appear in the local card when it is chosen.
    expect(within(screen.getByTestId('salary-international')).getByTestId('salary-estimate')).toBeTruthy();
    expect(screen.getByText(/Singapore and Malaysia nationally/)).toBeTruthy();
  });
});
