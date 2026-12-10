import { normalizeMonth, normalizeYear } from '@/lib/import/normalize';
import { MONTHS } from '@/types/resume';
import { BULLET_LIMITS, bulletCountStatus, bulletTooLong } from '@/lib/writing/standards';

/**
 * Deterministic resume facts (v1.4.1), computed in code and never by the model:
 * role durations, total experience, bullet counts and lengths, and the page-length guideline.
 * The model judges quality; these numbers are what the report states as facts.
 */

export interface ExperienceInput {
  job_title?: string;
  company?: string;
  employment_type?: string;
  start_month?: string;
  start_year?: string;
  end_month?: string;
  end_year?: string;
  is_current?: boolean;
  bullets?: string[];
}

export interface ExperienceFact {
  title: string;
  organization: string;
  employmentType: string;
  /** "2022-06" style; null when the resume gives no start year. */
  start: string | null;
  /** null when no end is given; "present" for ongoing roles. */
  end: string | 'present' | null;
  /** Whole months, counting the start and end months; null without a start year. */
  months: number | null;
  bulletCount: number;
  /** Bullets over the Builder's 200-character limit. */
  longBullets: number;
  bulletStatus: ReturnType<typeof bulletCountStatus>;
  bullets: string[];
}

type YearMonth = { y: number; m: number };

function ym(year: string | undefined, month: string | undefined, fallbackMonth: number): YearMonth | null {
  const y = normalizeYear(year ?? '');
  if (!y) return null;
  const name = normalizeMonth(month ?? '');
  const m = name ? MONTHS.indexOf(name as (typeof MONTHS)[number]) : fallbackMonth;
  return { y: Number(y), m };
}

const fmt = (d: YearMonth) => `${d.y}-${String(d.m + 1).padStart(2, '0')}`;
const index = (d: YearMonth) => d.y * 12 + d.m;

/** Facts of each experience entry. `today` decides how long an ongoing role has lasted. */
export function experienceFacts(entries: ExperienceInput[], today: Date = new Date()): ExperienceFact[] {
  const now: YearMonth = { y: today.getUTCFullYear(), m: today.getUTCMonth() };
  return entries.map(e => {
    const bullets = (e.bullets ?? []).map(b => b.trim()).filter(Boolean);
    // A missing month counts as January for a start and December for an end (the widest reading of the year).
    const start = ym(e.start_year, e.start_month, 0);
    const endDate = e.is_current ? now : ym(e.end_year, e.end_month, 11);
    const months = start && endDate && index(endDate) >= index(start) ? index(endDate) - index(start) + 1 : null;
    return {
      title: (e.job_title ?? '').trim(),
      organization: (e.company ?? '').trim(),
      employmentType: (e.employment_type ?? '').trim(),
      start: start ? fmt(start) : null,
      end: e.is_current ? 'present' : endDate ? fmt(endDate) : null,
      months,
      bulletCount: bullets.length,
      longBullets: bullets.filter(bulletTooLong).length,
      bulletStatus: bulletCountStatus(bullets.length),
      bullets,
    };
  });
}

/**
 * Total experience in months with overlapping roles counted once (a side job during a full-time
 * job doesn't double the years). null when no entry has usable dates.
 */
export function totalExperienceMonths(facts: ExperienceFact[], today: Date = new Date()): number | null {
  const now = today.getUTCFullYear() * 12 + today.getUTCMonth();
  const ranges = facts
    .filter(f => f.start && f.months !== null)
    .map(f => {
      const [y, m] = (f.start as string).split('-').map(Number);
      const from = y * 12 + (m - 1);
      return [from, Math.min(from + (f.months as number) - 1, now)] as const;
    })
    .sort((a, b) => a[0] - b[0]);
  if (!ranges.length) return null;
  let total = 0;
  let [curFrom, curTo] = ranges[0];
  for (const [from, to] of ranges.slice(1)) {
    if (from <= curTo + 1) curTo = Math.max(curTo, to);
    else { total += curTo - curFrom + 1; [curFrom, curTo] = [from, to]; }
  }
  return total + (curTo - curFrom + 1);
}

/* ---------------- Resume length ---------------- */

export const DOCUMENT_TYPES = ['standard', 'academic', 'executive'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/** Where the page count came from. Never estimated from extracted text. */
export type PageSource = 'pdf' | 'docx_metadata' | 'builder_preview';

export type LengthStatus = 'recommended' | 'review' | 'optimize' | 'context' | 'unknown';

/**
 * The length guideline (guidance, not a rule):
 * - 1–2 pages: generally recommended;
 * - 3 pages: check that the extra content earns its place (fine for long senior careers);
 * - 4–5 pages: usually needs shortening for an ordinary industry resume;
 * - more: judged by context.
 * Academic CVs and senior executive profiles may be longer: they are judged by context.
 */
export function lengthStatus(pageCount: number | null | undefined, documentType: DocumentType = 'standard'): LengthStatus {
  if (!pageCount || pageCount < 1) return 'unknown';
  if (pageCount <= 2) return 'recommended';
  if (documentType !== 'standard') return 'context';
  if (pageCount === 3) return 'review';
  if (pageCount <= 5) return 'optimize';
  return 'context';
}

export { BULLET_LIMITS };

/* ---------------- Dates after today ---------------- */

const MONTH_WORDS: Record<string, number> = {
  jan: 0, january: 0, januari: 0, feb: 1, february: 1, februari: 1, mar: 2, march: 2, maret: 2, apr: 3, april: 3,
  may: 4, mei: 4, jun: 5, june: 5, juni: 5, jul: 6, july: 6, juli: 6, aug: 7, august: 7, agu: 7, agt: 7, agustus: 7,
  sep: 8, sept: 8, september: 8, oct: 9, october: 9, okt: 9, oktober: 9, nov: 10, november: 10, nopember: 10,
  dec: 11, december: 11, des: 11, desember: 11,
};
const MONTH_YEAR = new RegExp(`\\b(${Object.keys(MONTH_WORDS).sort((a, b) => b.length - a.length).join('|')})\\.?\\s+((?:19|20)\\d{2})\\b`, 'gi');
const NUMERIC = /\b(0?[1-9]|1[0-2])[/.-]((?:19|20)\d{2})\b/g;
const YEAR = /\b((?:19|20)\d{2})\b/g;

/**
 * Dates in the resume that are after today, decided in code (the model doesn't know today's date
 * reliably and called recent dates "future"). A month counts from its first day; a bare year only when
 * the whole year is after this one. Returns the dates as written, at most 10.
 */
export function futureDates(text: string, today: Date = new Date()): string[] {
  const now = today.getUTCFullYear() * 12 + today.getUTCMonth();
  const found = new Set<string>();
  const covered: [number, number][] = [];
  for (const m of text.matchAll(MONTH_YEAR)) {
    covered.push([m.index!, m.index! + m[0].length]);
    if (Number(m[2]) * 12 + MONTH_WORDS[m[1].toLowerCase()] > now) found.add(m[0]);
  }
  for (const m of text.matchAll(NUMERIC)) {
    covered.push([m.index!, m.index! + m[0].length]);
    if (Number(m[2]) * 12 + Number(m[1]) - 1 > now) found.add(m[0]);
  }
  for (const m of text.matchAll(YEAR)) {
    if (covered.some(([a, b]) => m.index! >= a && m.index! < b)) continue;
    if (Number(m[1]) > today.getUTCFullYear()) found.add(m[0]);
  }
  return [...found].slice(0, 10);
}

/** Text that claims a date is in the future or a typo (English or Indonesian), or asks for a "[year]" placeholder. */
const FUTURE_CLAIM = /(future|upcoming|not yet happened|masa depan|mendatang|belum terjadi)[^.!?\n]{0,60}(date|dated|year|timeline|timeframe|tanggal|tahun|periode|\b(?:19|20)\d{2}\b)|(date|dated|year|timeline|timeframe|tanggal|tahun|periode|\b(?:19|20)\d{2}\b)[^.!?\n]{0,60}(future|upcoming|masa depan|mendatang|belum terjadi)|\[(?:year|tahun)\]|(typos?|salah ketik)[^.!?\n]{0,40}(dates?|years?|tanggal|tahun|\b(?:19|20)\d{2}\b)|(dates?|years?|tanggal|tahun|\b(?:19|20)\d{2}\b)[^.!?\n]{0,40}(typos?|salah ketik)/i;
export const claimsFutureDate = (s: string) => FUTURE_CLAIM.test(s);

/** Removes sentences that claim a future date from a paragraph. */
export function withoutFutureClaims(paragraph: string): string {
  return paragraph.split(/(?<=[.!?])\s+/).filter(s => !claimsFutureDate(s)).join(' ').trim();
}
