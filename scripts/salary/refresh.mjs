#!/usr/bin/env node
/**
 * Refreshes the curated salary and exchange-rate snapshots in src/lib/salary/data/ from their
 * official public sources. Run by the data owner (see docs/SALARY_DATA.md), review the diff, commit by PR.
 *
 *   node scripts/salary/refresh.mjs            # BLS OEWS + ECB rates + BPS Sakernas + MOM (SG) + DOSM (MY)
 *   node scripts/salary/refresh.mjs fx         # only the ECB rates (also: bls, bps, sg, my)
 *
 * UK ONS ASHE comes from a spreadsheet: see scripts/salary/ashe_extract.py.
 * No API keys are used. Nothing here runs in the app: the app only reads the committed JSON.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../src/lib/salary/data');
const today = new Date().toISOString().slice(0, 10);
const UA = { 'User-Agent': 'ordalincv-salary-refresh/1.0' };

/** GET as text. Falls back to curl when Node's CA bundle lacks a newer root (seen with the ECB's Sectigo E46 chain). */
async function getText(url, headers = UA) {
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    return await res.text();
  } catch (e) {
    if (!String(e?.cause?.code ?? '').includes('CERT')) throw e;
    const { stdout } = await promisify(execFile)('curl', ['-sSfL', '-A', headers['User-Agent'], url], { maxBuffer: 20 * 1024 * 1024 });
    return stdout;
  }
}

async function write(name, obj) {
  await writeFile(path.join(DATA, name), JSON.stringify(obj, null, 1) + '\n');
  console.log(`wrote ${name}`);
}

/* ---------- ECB euro foreign exchange reference rates ---------- */
// Currencies of the benchmarks (Indonesia, US, UK, Singapore, Malaysia). The ECB publishes all five.
const FX_CURRENCIES = ['IDR', 'USD', 'GBP', 'SGD', 'MYR'];
async function refreshFx() {
  const url = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
  const xml = await getText(url);
  const date = xml.match(/time=['"](\d{4}-\d{2}-\d{2})['"]/)?.[1];
  const rates = { EUR: 1 };
  for (const m of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) rates[m[1]] = Number(m[2]);
  for (const c of FX_CURRENCIES) if (!rates[c]) throw new Error(`ECB file has no ${c} rate`);
  if (!date) throw new Error('ECB file has no date');
  await write('fx.json', {
    source: 'European Central Bank, euro foreign exchange reference rates',
    url,
    licence: 'Free to reuse with attribution; ECB reference rates are published for information purposes only.',
    base: 'EUR',
    date,
    retrievedAt: today,
    rates: { EUR: 1, ...Object.fromEntries(FX_CURRENCIES.map(c => [c, rates[c]])) },
  });
}

/* ---------- US BLS Occupational Employment and Wage Statistics (national) ---------- */
// Official SOC 2018 titles (https://www.bls.gov/soc/2018/major_groups.htm), stored for transparency.
const US_TITLES = {
  '11-1021': 'General and Operations Managers', '11-2021': 'Marketing Managers', '11-3021': 'Computer and Information Systems Managers',
  '13-1071': 'Human Resources Specialists', '13-1082': 'Project Management Specialists', '13-1111': 'Management Analysts',
  '13-1161': 'Market Research Analysts and Marketing Specialists', '13-2011': 'Accountants and Auditors', '13-2051': 'Financial and Investment Analysts',
  '15-1211': 'Computer Systems Analysts', '15-1212': 'Information Security Analysts', '15-1232': 'Computer User Support Specialists',
  '15-1242': 'Database Administrators', '15-1244': 'Network and Computer Systems Administrators', '15-1252': 'Software Developers',
  '15-1254': 'Web Developers', '15-1255': 'Web and Digital Interface Designers', '15-2051': 'Data Scientists', '17-2051': 'Civil Engineers', '17-2071': 'Electrical Engineers',
  '17-2141': 'Mechanical Engineers', '25-2031': 'Secondary School Teachers, Except Special and Career/Technical Education',
  '27-1024': 'Graphic Designers', '29-1141': 'Registered Nurses',
  '41-4012': 'Sales Representatives, Wholesale and Manufacturing, Except Technical and Scientific Products',
  '43-4051': 'Customer Service Representatives', '43-6014': 'Secretaries and Administrative Assistants, Except Legal, Medical, and Executive',
};

async function refreshBls(families) {
  const codes = [...new Set(families.map(f => f.us).filter(Boolean))].sort();
  for (const c of codes) if (!US_TITLES[c]) throw new Error(`Add the SOC title for ${c} to US_TITLES`);
  const types = { 11: 'p10', 12: 'p25', 13: 'median', 14: 'p75', 15: 'p90' };
  const ids = codes.flatMap(c => Object.keys(types).map(t => `OEUN0000000000000${c.replace('-', '')}${t}`));
  const year = new Date().getUTCFullYear();
  const occupations = Object.fromEntries(codes.map(c => [c, { title: US_TITLES[c] }]));
  let dataYear = null;
  for (let i = 0; i < ids.length; i += 25) {
    const res = await fetch('https://api.bls.gov/publicAPI/v2/timeseries/data/', {
      method: 'POST',
      headers: { ...UA, 'Content-Type': 'application/json' },
      body: JSON.stringify({ seriesid: ids.slice(i, i + 25), startyear: String(year - 2), endyear: String(year) }),
    });
    const json = await res.json();
    if (json.status !== 'REQUEST_SUCCEEDED') throw new Error(`BLS: ${json.status} ${json.message?.join(' ')}`);
    for (const s of json.Results.series) {
      const latest = s.data.find(d => d.latest === 'true') ?? s.data[0];
      if (!latest) continue;
      const code = `${s.seriesID.slice(17, 19)}-${s.seriesID.slice(19, 23)}`;
      const key = types[s.seriesID.slice(23)];
      // BLS shows "-" or "#" when a wage is not available or above its top-code ($239,200/yr).
      const value = /^\d+$/.test(latest.value) ? Number(latest.value) : null;
      occupations[code][key] = value;
      dataYear = Math.max(dataYear ?? 0, Number(latest.year));
    }
  }
  await write('bls.json', {
    source: 'U.S. Bureau of Labor Statistics, Occupational Employment and Wage Statistics (OEWS)',
    url: 'https://www.bls.gov/oes/',
    apiUrl: 'https://api.bls.gov/publicAPI/v2/timeseries/data/',
    licence: 'Public domain (U.S. federal government work); cite BLS as the source.',
    geography: 'United States (national)',
    period: `May ${dataYear}`,
    referenceDate: `${dataYear}-05-12`,
    retrievedAt: today,
    currency: 'USD',
    payPeriod: 'annual',
    basis: 'gross',
    population: 'Wage and salary employees in all industries; excludes self-employed workers.',
    occupations,
  });
}

/* ---------- Indonesia BPS Sakernas average net monthly wage ---------- */
async function bpsTable(url) {
  const html = await getText(url, { 'User-Agent': 'Mozilla/5.0' });
  const s = html.replace(/\\"/g, '"');
  const grab = key => {
    const start = s.indexOf(`"${key}":[`);
    if (start < 0) throw new Error(`BPS page has no ${key}`);
    let depth = 0, i = s.indexOf('[', start);
    const from = i;
    for (; i < s.length; i++) {
      if (s[i] === '[') depth++;
      else if (s[i] === ']' && --depth === 0) break;
    }
    return JSON.parse(s.slice(from, i + 1));
  };
  const dc = s.indexOf('"datacontent":{');
  const body = s.slice(dc + 14, s.indexOf('}', dc) + 1);
  return {
    lastUpdate: s.match(/"last_update":"([^"]+)"/)?.[1] ?? null,
    variable: grab('var')[0],
    vervar: grab('vervar'),
    turvar: grab('turvar'),
    tahun: grab('tahun'),
    turtahun: grab('turtahun'),
    data: JSON.parse(body),
  };
}

const titleCase = s => s.toLowerCase().replace(/(^|[\s.(-])([a-z])/g, (_, p, c) => p + c.toUpperCase()).replace(/\bDki\b/, 'DKI').replace(/\bDi\b/, 'DI').replace(/\bKep\./, 'Kep.');

async function refreshBps() {
  const occUrl = 'https://www.bps.go.id/id/statistics-table/2/NTgzIzI=/rata-rata-upah-gaji-bersih-sebulan-buruh-karyawan-pegawai-menurut-provinsi-dan-jenis-pekerjaan-utama.html';
  const secUrl = 'https://www.bps.go.id/id/statistics-table/2/MTUyMSMy/rata-rata-upah-gaji-bersih-sebulan-buruh-karyawan-pegawai-menurut-kelompok-jabatan.html';
  const occ = await bpsTable(occUrl);
  const sec = await bpsTable(secUrl);

  // Latest year/period that has data (keys are vervar + var + turvar + tahun + turtahun).
  const latest = t => {
    for (const y of [...t.tahun].sort((a, b) => b.val - a.val))
      for (const p of [...t.turtahun].filter(p => p.label !== 'Tahunan').reverse())
        if (Object.keys(t.data).some(k => k.endsWith(`${y.val}${p.val}`))) return { y, p };
    throw new Error('BPS table has no data');
  };
  const MONTH = { Februari: '02', Agustus: '08' };

  const o = latest(occ);
  const provinces = occ.vervar.map(v => {
    const values = {};
    for (const g of occ.turvar) {
      const k = `${v.val}${occ.variable.val}${g.val}${o.y.val}${o.p.val}`;
      if (occ.data[k] != null) values[g.val] = occ.data[k];
    }
    return { code: String(v.val), name: v.val === 9999 ? 'Indonesia' : titleCase(v.label), values };
  });

  const s = latest(sec);
  const sectors = {};
  for (const v of sec.vervar) {
    const k = `${v.val}${sec.variable.val}${sec.turvar[0].val}${s.y.val}${s.p.val}`;
    if (sec.data[k] != null) sectors[v.label === 'Rata-Rata' ? 'all' : v.label] = sec.data[k];
  }

  const common = {
    licence: 'Published openly by Badan Pusat Statistik; reuse with BPS cited as the source.',
    currency: 'IDR',
    payPeriod: 'monthly',
    basis: 'net',
    statistic: 'mean',
    population: 'Employees (buruh/karyawan/pegawai), main job; net monthly wage including allowances. Excludes self-employed and casual workers.',
    retrievedAt: today,
  };
  await write('bps.json', {
    occupation: {
      ...common,
      source: 'BPS (Statistics Indonesia), Sakernas: Rata-rata Upah/Gaji Bersih Sebulan Buruh/Karyawan/Pegawai Menurut Provinsi dan Jenis Pekerjaan Utama',
      url: occUrl,
      tableUpdated: occ.lastUpdate,
      period: `${o.p.label} ${o.y.label}`,
      referenceDate: `${o.y.label}-${MONTH[o.p.label] ?? '01'}-01`,
      note: 'Some values have a relative standard error between 25% and 50%; empty cells (RSE of 50% or more) are not published.',
      groups: Object.fromEntries(occ.turvar.map(g => [String(g.val), g.label])),
      provinces,
    },
    sector: {
      ...common,
      source: 'BPS (Statistics Indonesia), Sakernas: Rata-Rata Upah/Gaji menurut lapangan pekerjaan utama (17 sektor)',
      url: secUrl,
      tableUpdated: sec.lastUpdate,
      period: `${s.p.label} ${s.y.label}`,
      referenceDate: `${s.y.label}-${MONTH[s.p.label] ?? '01'}-01`,
      geography: 'Indonesia (national)',
      values: sectors,
    },
  });
}

/* ---------- Singapore MOM Occupational Wage Survey (via data.gov.sg) ---------- */
// "Resident Occupational Wages, June <year>": monthly gross and basic wage percentiles by occupation, all industries.
const SG_DATASET = 'd_9917e751f7498502f70052a940a3f312';

async function refreshSg(families) {
  const names = [...new Set(families.map(f => f.sg).filter(Boolean))];
  const meta = JSON.parse(await getText(`https://api-production.data.gov.sg/v2/public/api/datasets/${SG_DATASET}/metadata`)).data;
  const json = JSON.parse(await getText(`https://data.gov.sg/api/action/datastore_search?resource_id=${SG_DATASET}&limit=2000`));
  if (!json.success) throw new Error('data.gov.sg: request failed');
  const rows = json.result.records;
  const year = Math.max(...rows.map(r => Number(r.year)));
  const num = v => (/^\d+$/.test(String(v ?? '')) ? Number(v) : null);
  const occupations = {};
  for (const name of names) {
    const r = rows.find(x => Number(x.year) === year && x.occ_desc === name);
    if (!r) throw new Error(`MOM table has no occupation "${name}" for ${year}: fix families.json`);
    occupations[name] = {
      title: name.replace(/(^|[\s/(])([a-z])/g, (_, p, c) => p + c.toUpperCase()),
      p25: num(r.mthly_gross_wage_25_pctile), median: num(r.mthly_gross_wage_50_pctile), p75: num(r.mthly_gross_wage_75_pctile),
    };
  }
  await write('mom.json', {
    source: 'Ministry of Manpower Singapore, Occupational Wage Survey: Resident Occupational Wages (all industries)',
    url: `https://data.gov.sg/datasets/${SG_DATASET}/view`,
    licence: 'Singapore Open Data Licence v1.0; source: Manpower Research & Statistics Department, MOM.',
    geography: 'Singapore (national)',
    period: `June ${year}`,
    referenceDate: `${year}-06-30`,
    retrievedAt: today,
    tableUpdated: meta?.lastUpdatedAt?.slice(0, 10) ?? null,
    currency: 'SGD',
    payPeriod: 'monthly',
    basis: 'gross',
    population: 'Full-time resident employees in private sector establishments with at least 25 employees. Monthly gross wage: basic wage plus overtime, commissions, allowances and other regular cash payments, before employee CPF and income tax; excludes employer CPF and bonuses.',
    note: 'Published as 25th, 50th and 75th percentiles; no 10th or 90th. MOM appears to top-code high values (e.g. 20,000).',
    occupations,
  });
}

/* ---------- Malaysia DOSM Salaries & Wages Survey (via data.gov.my) ---------- */
async function refreshMy(families) {
  const groups = [...new Set(families.map(f => f.my).filter(Boolean))];
  const rows = JSON.parse(await getText('https://api.data.gov.my/data-catalogue?id=wages_occupation&limit=5000'));
  if (!Array.isArray(rows)) throw new Error('data.gov.my: unexpected response');
  const latest = rows.filter(r => r.sex === 'both').map(r => r.date).sort().at(-1);
  const year = latest.slice(0, 4);
  const values = {};
  for (const g of [...groups, 'overall']) {
    const r = rows.find(x => x.date === latest && x.sex === 'both' && x.occupation === g);
    if (!r) throw new Error(`DOSM table has no group "${g}" for ${year}`);
    values[g] = { median: r.wages_median, mean: r.wages_mean, recipientsThousands: r.recipients };
  }
  await write('dosm.json', {
    source: 'Department of Statistics Malaysia (DOSM), Salaries & Wages Survey: monthly salaries & wages by occupation (MASCO major group)',
    url: 'https://open.dosm.gov.my/data-catalogue/wages_occupation',
    licence: 'Creative Commons Attribution 4.0 International (CC BY 4.0); cite DOSM as the source.',
    geography: 'Malaysia (national)',
    period: `${year} (annual survey)`,
    referenceDate: `${year}-12-31`,
    retrievedAt: today,
    currency: 'MYR',
    payPeriod: 'monthly',
    basis: 'unspecified',
    population: 'Paid employees who are Malaysian citizens, principal occupation; household survey run with the Labour Force Survey.',
    note: 'Published for the nine MASCO major groups only (median and mean); this table does not state whether figures are gross or net.',
    values,
  });
}

const only = process.argv[2];
const { families } = JSON.parse(await readFile(path.join(DATA, 'families.json'), 'utf8'));
if (!only || only === 'fx') await refreshFx();
if (!only || only === 'bls') await refreshBls(families);
if (!only || only === 'bps') await refreshBps();
if (!only || only === 'sg') await refreshSg(families);
if (!only || only === 'my') await refreshMy(families);
