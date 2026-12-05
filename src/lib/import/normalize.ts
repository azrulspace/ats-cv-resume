import { MONTHS } from '@/types/resume';
import type { ExtractedResume } from './schema';
import { ExtractedResumeSchema } from './schema';

const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship', 'Other'];
const PROFICIENCY = [
  'Native / Bilingual', 'Full Professional Proficiency', 'Professional Working Proficiency',
  'Limited Working Proficiency', 'Elementary Proficiency',
];

const MONTH_ALIASES: Record<string, number> = {
  jan: 0, januari: 0, feb: 1, februari: 1, mar: 2, maret: 2, apr: 3, april: 3, may: 4, mei: 4,
  jun: 5, juni: 5, jul: 6, juli: 6, aug: 7, agu: 7, agt: 7, agustus: 7, sep: 8, sept: 8, september: 8,
  oct: 9, okt: 9, oktober: 9, nov: 10, nopember: 10, november: 10, dec: 11, des: 11, desember: 11,
};

/** "Jan", "januari", "01", "January" → "January"; anything else → "". */
export function normalizeMonth(value: string): string {
  const v = value.trim().toLowerCase().replace(/\.$/, '');
  if (!v) return '';
  if (/^\d{1,2}$/.test(v)) {
    const n = Number(v);
    return n >= 1 && n <= 12 ? MONTHS[n - 1] : '';
  }
  const full = MONTHS.findIndex(m => m.toLowerCase() === v);
  if (full >= 0) return MONTHS[full];
  const alias = MONTH_ALIASES[v] ?? MONTH_ALIASES[v.slice(0, 3)];
  return alias === undefined ? '' : MONTHS[alias];
}

/** Four-digit year between 1950 and next year; anything else → "". */
export function normalizeYear(value: string): string {
  const m = value.match(/(19|20)\d{2}/);
  if (!m) return '';
  const year = Number(m[0]);
  return year >= 1950 && year <= new Date().getFullYear() + 1 ? m[0] : '';
}

const clean = (v: string, max = 300) => v.replace(/\s+/g, ' ').trim().slice(0, max);
const cleanLong = (v: string, max = 3000) => v.replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const bulletText = (v: string) => clean(v.replace(/^[\s•●▪◦‣∙·\-–—*]+/, ''), 1000);
const cleanList = (items: string[], max = 30, fn = bulletText) => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const v = fn(raw);
    const key = v.toLowerCase();
    if (!v || seen.has(key)) continue;
    seen.add(key);
    out.push(v);
    if (out.length >= max) break;
  }
  return out;
};

function cleanUrl(v: string): string {
  const t = clean(v, 500).replace(/[),.;]+$/, '');
  if (!t) return '';
  if (!/^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(t)) return '';
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}
function cleanEmail(v: string): string {
  const t = clean(v, 254).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(t) ? t : '';
}
function cleanPhone(v: string): string {
  const t = clean(v, 40);
  return (t.match(/\d/g)?.length ?? 0) >= 7 ? t : '';
}
const pick = (v: string, allowed: string[]) =>
  allowed.find(a => a.toLowerCase() === v.trim().toLowerCase()) ?? '';

function proficiency(v: string): string {
  const exact = pick(v, PROFICIENCY);
  if (exact) return exact;
  const t = v.toLowerCase();
  if (/native|bilingual|mother|ibu|asli/.test(t)) return 'Native / Bilingual';
  if (/fluent|full professional|advanced|c2|c1|lancar|mahir/.test(t)) return 'Full Professional Proficiency';
  if (/professional|working|upper|b2/.test(t)) return 'Professional Working Proficiency';
  if (/limited|conversational|intermediate|menengah|b1|a2|dasar|basic/.test(t)) return 'Limited Working Proficiency';
  if (/elementary|beginner|a1|pemula/.test(t)) return 'Elementary Proficiency';
  return '';
}

function dateFields<T extends { start_month: string; start_year: string; end_month: string; end_year: string; is_current: boolean }>(e: T): T {
  return {
    ...e,
    start_month: normalizeMonth(e.start_month),
    start_year: normalizeYear(e.start_year),
    end_month: e.is_current ? '' : normalizeMonth(e.end_month),
    end_year: e.is_current ? '' : normalizeYear(e.end_year),
  };
}

/** Cleans and bounds every field. Validates the shape first (throws on a wrong shape). */
export function normalizeExtraction(input: unknown): ExtractedResume {
  const d = ExtractedResumeSchema.parse(input);
  const p = d.personal;
  return {
    personal: {
      full_name: clean(p.full_name, 120),
      professional_title: clean(p.professional_title, 150),
      email: cleanEmail(p.email),
      phone: cleanPhone(p.phone),
      city: clean(p.city, 100),
      country: clean(p.country, 100),
      linkedin_url: cleanUrl(p.linkedin_url),
      portfolio_url: cleanUrl(p.portfolio_url),
      github_url: cleanUrl(p.github_url),
    },
    summary: cleanLong(d.summary),
    experience: d.experience.slice(0, 30).map(e => dateFields({
      ...e,
      job_title: clean(e.job_title, 150), company: clean(e.company, 150), location: clean(e.location, 150),
      employment_type: pick(e.employment_type, EMPLOYMENT_TYPES), bullets: cleanList(e.bullets),
    })).filter(e => e.job_title || e.company || e.bullets.length),
    education: d.education.slice(0, 15).map(e => ({
      ...e,
      institution: clean(e.institution, 200), degree: clean(e.degree, 150), field: clean(e.field, 150),
      location: clean(e.location, 150), start_year: normalizeYear(e.start_year), end_year: normalizeYear(e.end_year),
      gpa: clean(e.gpa, 20), achievements: cleanList(e.achievements), details: cleanLong(e.details, 1000),
    })).filter(e => e.institution || e.degree),
    projects: d.projects.slice(0, 20).map(e => dateFields({
      ...e,
      name: clean(e.name, 150), role: clean(e.role, 150), description: cleanLong(e.description, 1500),
      contributions: cleanList(e.contributions), technologies: cleanList(e.technologies, 30, v => clean(v, 60)), url: cleanUrl(e.url),
    })).filter(e => e.name || e.description || e.contributions.length),
    skills: d.skills.slice(0, 20).map(c => ({ name: clean(c.name, 80), skills: cleanList(c.skills, 60, v => clean(v, 80)) }))
      .filter(c => c.skills.length),
    certifications: d.certifications.slice(0, 30).map(c => ({
      name: clean(c.name, 200), issuer: clean(c.issuer, 150), issue_month: normalizeMonth(c.issue_month),
      issue_year: normalizeYear(c.issue_year), credential_id: clean(c.credential_id, 100), url: cleanUrl(c.url),
    })).filter(c => c.name),
    awards: d.awards.slice(0, 30).map(a => ({
      name: clean(a.name, 200), issuer: clean(a.issuer, 150), date: clean(a.date, 40), description: cleanLong(a.description, 1000),
    })).filter(a => a.name),
    volunteer: d.volunteer.slice(0, 20).map(v => dateFields({
      ...v, organization: clean(v.organization, 150), role: clean(v.role, 150), location: clean(v.location, 150), bullets: cleanList(v.bullets),
    })).filter(v => v.organization || v.role),
    leadership: d.leadership.slice(0, 20).map(l => dateFields({
      ...l, organization: clean(l.organization, 150), position: clean(l.position, 150), description: cleanLong(l.description, 1500),
    })).filter(l => l.organization || l.position),
    publications: d.publications.slice(0, 30).map(x => ({
      title: clean(x.title, 300), publisher: clean(x.publisher, 200), date: clean(x.date, 40),
      description: cleanLong(x.description, 1000), url: cleanUrl(x.url),
    })).filter(x => x.title),
    languages: d.languages.slice(0, 20).map(l => ({ language: clean(l.language, 60), proficiency: proficiency(l.proficiency) }))
      .filter(l => l.language),
    other_sections: d.other_sections.slice(0, 5).map(o => ({
      title: clean(o.title, 100),
      items: o.items.slice(0, 30).map(i => ({
        heading: clean(i.heading, 200), subheading: clean(i.subheading, 200), date_range: clean(i.date_range, 60),
        description: cleanLong(i.description, 1000),
      })).filter(i => i.heading || i.description),
    })).filter(o => o.title && o.items.length),
  };
}

// ---------------------------------------------------------------------------
// Grounding: every value must come from the document. AI output that isn't in
// the source text is removed (never fabricate), and the user is told.
// ---------------------------------------------------------------------------

const fold = (v: string) => v.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
const tokens = (v: string) => fold(v).match(/[\p{L}\p{N}]+/gu) ?? [];

const GENERIC_LABELS = new Set(['skills', 'other']);

export function makeGroundingCheck(source: string) {
  const flat = tokens(source).join(' ');
  const vocabulary = new Set(tokens(source));
  return (value: string): boolean => {
    const t = tokens(value);
    if (t.length === 0) return true;
    if (flat.includes(t.join(' '))) return true;
    const significant = t.filter(w => w.length >= 3 || /\d/.test(w));
    if (significant.length === 0) return t.every(w => vocabulary.has(w));
    const found = significant.filter(w => vocabulary.has(w)).length;
    // Short values must match closely; longer text may differ slightly (line breaks, hyphenation).
    return found / significant.length >= (significant.length <= 4 ? 1 : 0.8);
  };
}

/** Removes values that aren't in the source. Returns how many were removed. */
export function groundExtraction(d: ExtractedResume, source: string): { data: ExtractedResume; removed: number } {
  const ok = makeGroundingCheck(source);
  let removed = 0;
  const keep = (v: string) => {
    if (!v || ok(v)) return v;
    removed++;
    return '';
  };
  const keepUrl = (v: string) => {
    if (!v) return v;
    const bare = v.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
    if (ok(bare)) return v;
    removed++;
    return '';
  };
  const keepList = (items: string[]) => items.filter(v => (ok(v) ? true : (removed++, false)));
  const keepYear = (v: string) => (!v || source.includes(v) ? v : (removed++, ''));
  // Free-form dates ("December 2023" from "Dec 2023"): the year must be in the source;
  // month names are normalized like the month fields, so they're compared by year only.
  const keepDate = (v: string) => {
    const years = v.match(/\b(?:19|20)\d{2}\b/g);
    if (!v || !years) return keep(v);
    return years.every(y => source.includes(y)) ? v : (removed++, '');
  };

  const data: ExtractedResume = {
    personal: {
      full_name: keep(d.personal.full_name),
      professional_title: keep(d.personal.professional_title),
      email: d.personal.email && fold(source).includes(d.personal.email) ? d.personal.email : (d.personal.email ? (removed++, '') : ''),
      phone: d.personal.phone && source.replace(/\D/g, '').includes(d.personal.phone.replace(/\D/g, '')) ? d.personal.phone : (d.personal.phone ? (removed++, '') : ''),
      city: keep(d.personal.city),
      country: keep(d.personal.country),
      linkedin_url: keepUrl(d.personal.linkedin_url),
      portfolio_url: keepUrl(d.personal.portfolio_url),
      github_url: keepUrl(d.personal.github_url),
    },
    summary: keep(d.summary),
    experience: d.experience.map(e => ({
      ...e, job_title: keep(e.job_title), company: keep(e.company), location: keep(e.location),
      start_year: keepYear(e.start_year), end_year: keepYear(e.end_year), bullets: keepList(e.bullets),
    })),
    education: d.education.map(e => ({
      ...e, institution: keep(e.institution), degree: keep(e.degree), field: keep(e.field), location: keep(e.location),
      start_year: keepYear(e.start_year), end_year: keepYear(e.end_year), gpa: keep(e.gpa),
      achievements: keepList(e.achievements), details: keep(e.details),
    })),
    projects: d.projects.map(e => ({
      ...e, name: keep(e.name), role: keep(e.role), description: keep(e.description),
      start_year: keepYear(e.start_year), end_year: keepYear(e.end_year),
      contributions: keepList(e.contributions), technologies: keepList(e.technologies), url: keepUrl(e.url),
    })),
    // Generic category labels ("Skills", "Other") are layout, not facts about the person.
    skills: d.skills.map(c => ({ name: GENERIC_LABELS.has(c.name.toLowerCase()) ? c.name : keep(c.name), skills: keepList(c.skills) })),
    certifications: d.certifications.map(c => ({
      ...c, name: keep(c.name), issuer: keep(c.issuer), issue_year: keepYear(c.issue_year), credential_id: keep(c.credential_id), url: keepUrl(c.url),
    })),
    awards: d.awards.map(a => ({ name: keep(a.name), issuer: keep(a.issuer), date: keepDate(a.date), description: keep(a.description) })),
    volunteer: d.volunteer.map(v => ({
      ...v, organization: keep(v.organization), role: keep(v.role), location: keep(v.location),
      start_year: keepYear(v.start_year), end_year: keepYear(v.end_year), bullets: keepList(v.bullets),
    })),
    leadership: d.leadership.map(l => ({
      ...l, organization: keep(l.organization), position: keep(l.position), description: keep(l.description),
      start_year: keepYear(l.start_year), end_year: keepYear(l.end_year),
    })),
    publications: d.publications.map(x => ({
      title: keep(x.title), publisher: keep(x.publisher), date: keepDate(x.date), description: keep(x.description), url: keepUrl(x.url),
    })),
    languages: d.languages.map(l => ({ language: keep(l.language), proficiency: l.proficiency })),
    other_sections: d.other_sections.map(o => ({
      title: keep(o.title),
      items: o.items.map(i => ({ heading: keep(i.heading), subheading: keep(i.subheading), date_range: keep(i.date_range), description: keep(i.description) })),
    })),
  };
  // Re-run normalization so entries emptied by grounding are dropped.
  return { data: normalizeExtraction(data), removed };
}

/** True when nothing useful was found. */
export function isEmptyExtraction(d: ExtractedResume): boolean {
  const p = d.personal;
  return !p.full_name && !p.email && !p.phone && !d.summary && !d.experience.length && !d.education.length
    && !d.projects.length && !d.skills.length && !d.certifications.length && !d.awards.length
    && !d.volunteer.length && !d.leadership.length && !d.publications.length && !d.languages.length
    && !d.other_sections.length;
}
