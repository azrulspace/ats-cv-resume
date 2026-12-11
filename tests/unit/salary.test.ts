// Salary and career insights (v1.3.5): curated benchmark data contract, deterministic estimates and
// currency conversion, insufficient-data handling, freshness flags, and career guidance from the analysis.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { ASHE, BLS, BPS, DOSM, FAMILIES, FX, MOM } from '@/lib/salary/benchmarks';
import {
  ALL_INDONESIA, FX_STALE_AFTER_DAYS, INDUSTRIES, LOCAL_COUNTRIES, PROVINCES, SENIORITIES, TARGET_COUNTRIES, SUPPORTED_TARGETS, convert, fxStale, internationalEstimate, localEstimate, sourceRef, suggestFamily, OCCUPATION_GROUPS,
} from '@/lib/salary/estimate';
import { AiAnalysisSchema, StoredReportSchema, mentionsMoney, normalizeAnalysis, type AiAnalysis } from '@/lib/analysis/schema';
import { CATEGORY_IDS } from '@/lib/analysis/rubric';
import { en as salaryEn, id as salaryId } from '@/lib/i18n/messages/salary';
import { LEVEL_PERCENTILE } from '@/lib/salary/snapshot';

const NOW = new Date('2026-12-09T12:00:00Z');
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s).getTime());

describe('benchmark data contract', () => {
  it('every source records name, URL, licence, period, reference and retrieval dates, currency, pay period and basis', () => {
    for (const s of [BLS, ASHE, BPS.occupation, BPS.sector]) {
      expect(s.source.length).toBeGreaterThan(5);
      expect(s.url).toMatch(/^https:\/\//);
      expect(s.licence.length).toBeGreaterThan(5);
      expect(isDate(s.referenceDate)).toBe(true);
      expect(isDate(s.retrievedAt)).toBe(true);
      expect(s.retrievedAt >= s.referenceDate).toBe(true);
      expect(['USD', 'GBP', 'IDR']).toContain(s.currency);
      expect(['monthly', 'annual']).toContain(s.payPeriod);
      expect(['net', 'gross']).toContain(s.basis);
      expect(s.population.length).toBeGreaterThan(5);
    }
    expect(BLS.url).toContain('bls.gov');
    expect(ASHE.url).toContain('ons.gov.uk');
    expect(BPS.occupation.url).toContain('bps.go.id');
  });

  it('every occupation code a family uses exists in its source (or is null on purpose)', () => {
    for (const f of FAMILIES) {
      if (f.us) expect(BLS.occupations[f.us], `${f.id} → BLS ${f.us}`).toBeDefined();
      if (f.uk) expect(ASHE.occupations[f.uk], `${f.id} → ASHE ${f.uk}`).toBeDefined();
      if (f.idn) expect(BPS.occupation.groups[f.idn], `${f.id} → BPS ${f.idn}`).toBeDefined();
    }
  });

  it('percentiles are ordered where published', () => {
    for (const [code, o] of [...Object.entries(BLS.occupations), ...Object.entries(ASHE.occupations)]) {
      const vals = [o.p10, o.p25, o.median, o.p75, o.p90].filter((v): v is number => typeof v === 'number');
      expect(vals, code).toEqual([...vals].sort((a, b) => a - b));
    }
  });

  it('Indonesia covers all 38 provinces plus the national average', () => {
    expect(BPS.occupation.provinces).toHaveLength(39);
    expect(PROVINCES[0].code).toBe(ALL_INDONESIA);
    expect(INDUSTRIES).toHaveLength(17);
  });

  it('exchange rates are an ECB snapshot with a date and the currencies we convert', () => {
    expect(FX.base).toBe('EUR');
    expect(isDate(FX.date)).toBe(true);
    expect(FX.url).toContain('ecb.europa.eu');
    for (const c of ['IDR', 'USD', 'GBP'] as const) expect(FX.rates[c]).toBeGreaterThan(0);
  });

  it('every family, BPS group and industry has an English and Indonesian label', () => {
    for (const f of FAMILIES) {
      expect(salaryEn.families[f.id as keyof typeof salaryEn.families], f.id).toBeTruthy();
      expect(salaryId.families[f.id as keyof typeof salaryId.families], f.id).toBeTruthy();
    }
    for (const k of INDUSTRIES) expect(salaryEn.industries[k as keyof typeof salaryEn.industries], k).toBeTruthy();
    for (const f of FAMILIES) if (f.idn) expect(salaryEn.groups[f.idn as keyof typeof salaryEn.groups]).toBeTruthy();
  });

  it('salary code never calls AI or the network', () => {
    const dir = join(process.cwd(), 'src', 'lib', 'salary');
    const walk = (d: string): string[] => readdirSync(d).flatMap(n => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
    for (const file of walk(dir).filter(f => f.endsWith('.ts'))) {
      const src = readFileSync(file, 'utf8');
      expect(src, file).not.toMatch(/@\/lib\/ai|@google\/genai|fetch\(/);
    }
  });
});

describe('currency conversion', () => {
  it('is deterministic cross-conversion through the EUR reference rates', () => {
    const fx = { ...FX, rates: { EUR: 1 as const, IDR: 20000, USD: 1.25, GBP: 0.8, SGD: 1.5, MYR: 5 } };
    expect(convert(100, 'USD', 'IDR', fx)).toBe(1_600_000);
    expect(convert(100, 'GBP', 'IDR', fx)).toBe(2_500_000);
    expect(convert(1_600_000, 'IDR', 'USD', fx)).toBeCloseTo(100, 10);
    expect(convert(100, 'USD', 'IDR')).toBe(convert(100, 'USD', 'IDR'));
  });

  it('flags the rate as stale after the refresh window', () => {
    const fx = { ...FX, date: '2026-12-01' };
    expect(fxStale(new Date('2026-12-10T00:00:00Z'), fx)).toBe(false);
    expect(fxStale(new Date(Date.UTC(2026, 11, 1 + FX_STALE_AFTER_DAYS + 1)), fx)).toBe(true);
  });
});

describe('local market estimate (Indonesia, BPS)', () => {
  const base = { familyId: 'software_developer', country: 'ID' as const, province: ALL_INDONESIA, industry: null, employment: 'employee' as const };

  it('returns the published average for the occupation group and province, with source and date', () => {
    const jakarta = BPS.occupation.provinces.find(p => p.name === 'DKI Jakarta')!;
    const e = localEstimate({ ...base, province: jakarta.code }, NOW);
    expect(e.status).toBe('available');
    if (e.status !== 'available') return;
    expect(e.values).toEqual({ mean: jakarta.values['744'] });
    expect(e).toMatchObject({ currency: 'IDR', payPeriod: 'monthly', basis: 'net', statistic: 'mean', geography: { kind: 'province', name: 'DKI Jakarta' } });
    expect(e.source).toMatchObject({ id: 'bps', url: BPS.occupation.url, referenceDate: BPS.occupation.referenceDate });
    expect(e.caveats).toEqual(expect.arrayContaining(['broad_group', 'mean_only', 'net_pay', 'rse']));
    expect(e.conversion).toBeNull();
  });

  it('adds the industry average as context when an industry is chosen', () => {
    const e = localEstimate({ ...base, industry: 'J' }, NOW);
    expect(e.status === 'available' && e.industry?.mean).toBe(BPS.sector.values.J);
  });

  it('is insufficient_data when BPS left the cell empty (RSE ≥ 50%)', () => {
    const empty = BPS.occupation.provinces.find(p => !p.values['745'])!;
    expect(localEstimate({ ...base, familyId: 'it_manager', province: empty.code }, NOW)).toMatchObject({ status: 'insufficient_data', reason: 'not_published' });
  });

  it('is insufficient_data for another country, contractors and a missing role', () => {
    expect(localEstimate({ ...base, country: 'OTHER' }, NOW)).toMatchObject({ status: 'insufficient_data', reason: 'unsupported_country' });
    expect(localEstimate({ ...base, employment: 'contractor' }, NOW)).toMatchObject({ status: 'insufficient_data', reason: 'contractor_not_covered' });
    expect(localEstimate({ ...base, familyId: null }, NOW)).toMatchObject({ status: 'insufficient_data', reason: 'no_role' });
    expect(localEstimate({ ...base, familyId: 'not_a_family' }, NOW)).toMatchObject({ status: 'insufficient_data', reason: 'no_role' });
  });
});

describe('international market estimate (BLS, ONS)', () => {
  const base = { familyId: 'software_developer', country: 'US' as const, arrangement: 'relocate' as const, employment: 'employee' as const };

  it('US: the published annual percentiles, a monthly equivalent and a dated IDR conversion', () => {
    const e = internationalEstimate(base, NOW);
    expect(e.status).toBe('available');
    if (e.status !== 'available' || 'mean' in e.values) return;
    const o = BLS.occupations['15-1252'];
    expect(e.values).toEqual({ p10: o.p10, p25: o.p25, median: o.median, p75: o.p75, p90: o.p90 });
    expect(e).toMatchObject({ country: 'US', currency: 'USD', payPeriod: 'annual', basis: 'gross', occupation: { code: '15-1252', system: 'SOC 2018' } });
    expect(e.monthly?.median).toBe(o.median! / 12);
    expect(e.conversion).toMatchObject({ from: 'USD', date: FX.date, url: FX.url });
    expect(e.conversion!.rate).toBe(FX.rates.IDR / FX.rates.USD);
    expect('mean' in e.conversion!.idr ? null : e.conversion!.idr.median).toBe(convert(o.median!, 'USD', 'IDR'));
    expect(e.geography.name).toContain('United States');
  });

  it('UK: ONS percentiles; suppressed percentiles stay null and are flagged', () => {
    const e = internationalEstimate({ ...base, country: 'GB', familyId: 'web_developer' }, NOW);
    expect(e.status).toBe('available');
    if (e.status !== 'available' || 'mean' in e.values) return;
    expect(e.values.median).toBe(ASHE.occupations['2141'].median);
    expect(e.values.p90).toBeNull();
    expect(e.caveats).toContain('percentiles_suppressed');
    expect(e.confidence).toBe('low');
  });

  it('remote work is labelled: the numbers are pay in that country, not a remote-hire rate', () => {
    const e = internationalEstimate({ ...base, arrangement: 'remote' }, NOW);
    expect(e.status === 'available' && e.caveats[0]).toBe('remote_not_covered');
  });

  it('countries without a verified benchmark are insufficient_data, never US numbers', () => {
    for (const c of TARGET_COUNTRIES.filter(c => !SUPPORTED_TARGETS.includes(c))) {
      expect(internationalEstimate({ ...base, country: c }, NOW)).toMatchObject({ status: 'insufficient_data', reason: 'unsupported_country' });
    }
  });

  it('no matching occupation in a source is insufficient_data', () => {
    expect(internationalEstimate({ ...base, country: 'GB', familyId: 'data_scientist' }, NOW)).toMatchObject({ status: 'insufficient_data', reason: 'no_occupation_match' });
    expect(internationalEstimate({ ...base, familyId: 'data_analyst' }, NOW)).toMatchObject({ status: 'insufficient_data', reason: 'no_occupation_match' });
  });

  it('every available estimate, for every family and country, carries a traceable source and date', () => {
    for (const f of FAMILIES) {
      for (const country of SUPPORTED_TARGETS) {
        const e = internationalEstimate({ ...base, familyId: f.id, country }, NOW);
        if (e.status === 'available') {
          expect(e.source.url).toMatch(/^https:\/\//);
          expect(isDate(e.source.referenceDate)).toBe(true);
          expect(e.conversion?.date).toBe(FX.date);
        }
      }
      for (const p of PROVINCES) {
        const e = localEstimate({ familyId: f.id, country: 'ID', province: p.code, industry: null, employment: 'employee' }, NOW);
        if (e.status === 'available') expect(e.source.url).toBe(BPS.occupation.url);
      }
    }
  });
});

describe('freshness', () => {
  it('data within the window is current; later it is flagged stale', () => {
    expect(sourceRef('bls', NOW).stale).toBe(false);
    expect(sourceRef('bps', NOW).stale).toBe(false);
    expect(sourceRef('bls', new Date('2030-01-01T00:00:00Z')).stale).toBe(true);
    expect(sourceRef('bps', new Date('2030-01-01T00:00:00Z')).stale).toBe(true);
    const e = internationalEstimate({ familyId: 'accountant', country: 'GB', arrangement: 'relocate', employment: 'employee' }, new Date('2030-01-01T00:00:00Z'));
    expect(e.status === 'available' && e.source.stale && e.conversion?.stale).toBe(true);
  });
});

describe('role suggestion', () => {
  it('matches English and Indonesian titles, preferring the most specific keyword', () => {
    expect(suggestFamily('Senior Software Engineer')).toBe('software_developer');
    expect(suggestFamily('Pengembang Web')).toBe('web_developer');
    expect(suggestFamily('Data Analyst | SQL, Power BI')).toBe('data_analyst');
    expect(suggestFamily('Digital Marketing Specialist')).toBe('marketing_specialist');
    expect(suggestFamily('Marketing Manager')).toBe('marketing_manager');
    expect(suggestFamily('Perawat')).toBe('registered_nurse');
    expect(suggestFamily('Astronaut')).toBeNull();
    expect(suggestFamily('')).toBeNull();
  });
});

describe('career positioning in the analysis (v2 schema)', () => {
  const SOURCE = 'Product designer. Ran weekly usability tests with the support team for 12 merchants.';
  function answer(over: Partial<AiAnalysis> = {}): AiAnalysis {
    return {
      overview: 'Clear.',
      categories: CATEGORY_IDS.map(id => ({ id, assessable: true, score: 70, confidence: 'medium' as const, rationale: 'R.', evidence: ['Ran weekly usability tests'], strengths: [], issues: [], recommendations: [], limitations: '' })),
      strengths: [], weaknesses: [], rewrites: [], actionPlan: [], limitations: [],
      careerPositioning: {
        currentScope: 'Mid-level product designer running research.',
        evidence: ['“Ran weekly usability tests with the support team”', 'Led a team of 40 designers'],
        nextRoles: [
          { title: 'Senior product designer', rationale: 'Runs research weekly.', gaps: ['Own a product area'] },
          { title: 'Design lead', rationale: 'Could earn Rp 25 juta per month.', gaps: [] },
        ],
        missingContext: ['Team size'],
        jobFamily: 'graphic_designer',
      },
      marketPositioning: [
        { action: 'Add a portfolio link.', reason: 'Design roles expect samples.' },
        { action: 'Ask for a salary of $90,000.', reason: 'Market rate.' },
        { action: 'Show impact on 10k users.', reason: 'Numbers make scope concrete.' },
      ],
      ...over,
    } as AiAnalysis;
  }

  it('keeps only evidence quoted from the CV, and drops AI pay figures', () => {
    const { report } = normalizeAnalysis(AiAnalysisSchema.parse(answer()), SOURCE);
    expect(report.careerPositioning?.evidence).toEqual(['“Ran weekly usability tests with the support team”']);
    expect(report.careerPositioning?.nextRoles.map(r => r.title)).toEqual(['Senior product designer']);
    expect(report.careerPositioning?.jobFamily).toBe('graphic_designer');
    expect(report.marketPositioning?.map(m => m.action)).toEqual(['Add a portfolio link.', 'Show impact on 10k users.']);
    expect(report.checks).toContain('salary_removed');
  });

  it('without CV evidence there is no career guidance (and the report says why)', () => {
    const a = answer();
    a.careerPositioning!.evidence = ['Managed a 5 million dollar budget'];
    const { report } = normalizeAnalysis(AiAnalysisSchema.parse(a), SOURCE);
    expect(report.careerPositioning).toBeNull();
    expect(report.checks).toContain('career_no_evidence');
  });

  it('the model may only pick a listed job family', () => {
    const a = answer();
    (a.careerPositioning as { jobFamily: string }).jobFamily = 'astronaut';
    expect(AiAnalysisSchema.safeParse(a).success).toBe(false);
  });

  it('reports saved before v1.3.5 (no career fields) still load', () => {
    const { report } = normalizeAnalysis(AiAnalysisSchema.parse(answer()), SOURCE);
    const old = { ...report, schemaVersion: 1 } as Record<string, unknown>;
    delete old.careerPositioning;
    delete old.marketPositioning;
    old.checks = [];
    expect(StoredReportSchema.safeParse(old).success).toBe(true);
  });

  it('pay detection catches currency amounts but not ordinary numbers', () => {
    for (const s of ['Rp 10.000.000', 'IDR 5jt', '$120k', '£45,000', '5000 USD', 'salary of 12 million', 'gaji 8 juta']) expect(mentionsMoney(s), s).toBe(true);
    for (const s of ['Served 10k users', 'Grew revenue 20%', 'Led 12 people', 'Negotiate a fair salary', '3 million downloads']) expect(mentionsMoney(s), s).toBe(false);
  });
});

describe('roles that are not in the list (v1.4.0)', () => {
  const NOW = new Date('2026-12-09T00:00:00Z');
  it('suggests the UI/UX family for designer titles and file names', () => {
    expect(suggestFamily('Hazrul Aswad_UI:UX_CV 2026.pdf')).toBe('ui_ux_designer');
    expect(suggestFamily('Mid-to-Senior Product Designer specializing in design systems')).toBe('ui_ux_designer');
    expect(suggestFamily('Senior Graphic Designer')).toBe('graphic_designer');
  });
  it('has official US data for UI/UX designers (BLS 15-1255) and uses the UK web design code', () => {
    const us = internationalEstimate({ familyId: 'ui_ux_designer', country: 'US', arrangement: 'relocate', employment: 'employee' }, NOW);
    expect(us.status).toBe('available');
    const uk = internationalEstimate({ familyId: 'ui_ux_designer', country: 'GB', arrangement: 'relocate', employment: 'employee' }, NOW);
    expect(uk.status).toBe('available');
  });
  it('an occupation group gives the Indonesian estimate; abroad it explains that a listed role is needed', () => {
    const local = localEstimate({ familyId: null, groupCode: '748', country: 'ID', province: '9999', industry: null, employment: 'employee' }, NOW);
    expect(local).toMatchObject({ status: 'available', occupation: { code: '748', system: 'BPS' } });
    const all = localEstimate({ familyId: null, groupCode: '752', country: 'ID', province: '9999', industry: null, employment: 'employee' }, NOW);
    expect(all.status).toBe('available');
    const intl = internationalEstimate({ familyId: null, groupCode: '748', country: 'US', arrangement: 'relocate', employment: 'employee' }, NOW);
    expect(intl).toMatchObject({ status: 'insufficient_data', reason: 'group_only' });
    // An unknown group code is ignored.
    expect(localEstimate({ familyId: null, groupCode: '999', country: 'ID', province: '9999', industry: null, employment: 'employee' }, NOW))
      .toMatchObject({ status: 'insufficient_data', reason: 'no_role' });
    expect(OCCUPATION_GROUPS).toContain('752');
  });
});

describe('Singapore and Malaysia benchmarks (v1.4.1)', () => {
  const base = { familyId: 'software_developer', country: 'SG' as const, arrangement: 'relocate' as const, employment: 'employee' as const };

  it('both sources carry their metadata, and every mapped occupation exists in the committed data', () => {
    for (const s of [MOM, DOSM]) {
      expect(s.url).toMatch(/^https:\/\//);
      expect(s.licence.length).toBeGreaterThan(5);
      expect(isDate(s.referenceDate) && isDate(s.retrievedAt)).toBe(true);
      expect(s.payPeriod).toBe('monthly');
    }
    expect(MOM).toMatchObject({ currency: 'SGD', basis: 'gross' });
    expect(DOSM).toMatchObject({ currency: 'MYR', basis: 'unspecified' });
    for (const f of FAMILIES) {
      if (f.sg) expect(MOM.occupations[f.sg], `${f.id} → ${f.sg}`).toBeTruthy();
      if (f.my) expect(DOSM.values[f.my], `${f.id} → ${f.my}`).toBeTruthy();
      if (f.my) expect(salaryEn.mascoGroups[f.my as keyof typeof salaryEn.mascoGroups]).toBeTruthy();
    }
    for (const o of Object.values(MOM.occupations)) expect(o.p25! <= o.median! && o.median! <= o.p75!).toBe(true);
    for (const c of ['SGD', 'MYR'] as const) expect(FX.rates[c]).toBeGreaterThan(0);
  });

  it('Singapore: MOM monthly gross percentiles, a yearly equivalent without bonuses, and a dated IDR conversion', () => {
    const e = internationalEstimate(base, NOW);
    const occ = MOM.occupations['software developer'];
    expect(e).toMatchObject({ status: 'available', country: 'SG', currency: 'SGD', payPeriod: 'monthly', basis: 'gross', occupation: { system: 'MOM' } });
    if (e.status !== 'available') return;
    expect(e.values).toEqual({ p10: null, p25: occ.p25, median: occ.median, p75: occ.p75, p90: null });
    expect(e.annual?.median).toBe(occ.median! * 12);
    expect(e.conversion?.idr && 'median' in e.conversion.idr ? e.conversion.idr.median : 0).toBeCloseTo(convert(occ.median! * 12, 'SGD', 'IDR'), 6);
    expect(e.caveats).toEqual(expect.arrayContaining(['gross_pay', 'excludes_bonus', 'annual_estimate', 'sg_coverage']));
    expect(e.source.id).toBe('mom');
  });

  it('Malaysia: DOSM median and mean for the broad group, basis not stated, citizens only', () => {
    const e = internationalEstimate({ ...base, country: 'MY' }, NOW);
    expect(e).toMatchObject({ status: 'available', country: 'MY', currency: 'MYR', basis: 'unspecified', occupation: { code: 'professionals', system: 'MASCO 2020' } });
    if (e.status !== 'available') return;
    expect('median' in e.values && e.values.median).toBe(DOSM.values.professionals.median);
    expect(e.mean).toBe(DOSM.values.professionals.mean);
    expect(e.caveats).toEqual(expect.arrayContaining(['major_group', 'basis_unspecified', 'citizens_only']));
    expect(e.confidence).toBe('low');
  });

  it('the local card also covers people living in Singapore or Malaysia, with the same numbers', () => {
    const local = localEstimate({ familyId: 'software_developer', country: 'SG', province: ALL_INDONESIA, industry: null, employment: 'employee' }, NOW);
    const intl = internationalEstimate(base, NOW);
    expect(local.status === 'available' && intl.status === 'available' && local.values).toEqual(intl.status === 'available' && intl.values);
    expect(localEstimate({ familyId: null, groupCode: '744', country: 'MY', province: ALL_INDONESIA, industry: null, employment: 'employee' }, NOW))
      .toMatchObject({ status: 'insufficient_data', reason: 'group_only' });
  });

  it('never shows another country’s figure: a missing match or an uncovered country is insufficient data', () => {
    expect(internationalEstimate({ ...base, familyId: 'secondary_teacher' }, NOW)).toMatchObject({ status: 'insufficient_data', reason: 'no_occupation_match' });
    expect(internationalEstimate({ ...base, employment: 'contractor' }, NOW)).toMatchObject({ status: 'insufficient_data', reason: 'contractor_not_covered' });
    for (const c of ['AU', 'JP', 'DE', 'NL', 'CA', 'AE'] as const) {
      const e = internationalEstimate({ ...base, country: c }, NOW);
      expect(e).toMatchObject({ status: 'insufficient_data', reason: 'unsupported_country' });
      expect(JSON.stringify(e)).not.toMatch(/"median"/);
    }
    // Each covered country uses its own currency and source.
    const bySource = Object.fromEntries((['US', 'GB', 'SG', 'MY'] as const).map(c => {
      const e = internationalEstimate({ ...base, country: c }, NOW);
      return [c, e.status === 'available' ? `${e.currency}/${e.source.id}` : null];
    }));
    expect(bySource).toEqual({ US: 'USD/bls', GB: 'GBP/ashe', SG: 'SGD/mom', MY: 'MYR/dosm' });
  });

  it('offers the six career levels, each with a label in both languages and a place on the snapshot range', () => {
    expect([...SENIORITIES]).toEqual(['entry', 'junior', 'mid', 'senior', 'lead', 'manager']);
    for (const s of SENIORITIES) {
      expect(salaryEn.seniorities[s] && salaryId.seniorities[s]).toBeTruthy();
      expect(LEVEL_PERCENTILE[s]).toBeGreaterThan(0); // where the snapshot marks the level on the range
    }
    expect(LOCAL_COUNTRIES).toEqual(['ID', 'MY', 'SG', 'OTHER']);
    expect(TARGET_COUNTRIES).toEqual(['US', 'GB', 'SG', 'AU', 'MY', 'JP', 'DE', 'NL', 'CA', 'AE']); // nothing removed
  });
});
