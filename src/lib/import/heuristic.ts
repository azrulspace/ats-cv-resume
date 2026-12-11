import { emptyExtraction, type ExtractedResume } from './schema';
import { normalizeMonth, normalizeYear } from './normalize';

/**
 * Rule-based extractor: the "document parsing" half of the hybrid pipeline.
 * Runs without any external service, so it is also the fallback when AI reading
 * is off (no consent), not configured, or fails. It only copies text it finds;
 * anything it can't place stays empty for the user to fill in.
 * Recognises English and Indonesian section headings.
 */

type SectionKey =
  | 'summary' | 'experience' | 'education' | 'skills' | 'projects' | 'certifications' | 'awards'
  | 'volunteer' | 'leadership' | 'publications' | 'languages' | 'references' | 'other';

const HEADINGS: Record<SectionKey, string[]> = {
  summary: ['summary', 'professional summary', 'profile', 'professional profile', 'about me', 'about', 'objective',
    'career objective', 'career summary', 'personal statement', 'ringkasan', 'profil', 'tentang saya', 'ringkasan profesional', 'profil singkat'],
  experience: ['experience', 'work experience', 'professional experience', 'employment', 'employment history', 'work history',
    'career history', 'relevant experience', 'internship experience', 'internships', 'pengalaman', 'pengalaman kerja',
    'pengalaman kerja profesional', 'riwayat pekerjaan', 'pengalaman profesional', 'pengalaman magang'],
  education: ['education', 'academic background', 'education background', 'educational background', 'academic history',
    'qualifications', 'pendidikan', 'riwayat pendidikan', 'latar belakang pendidikan', 'pendidikan formal'],
  skills: ['skills', 'technical skills', 'core competencies', 'competencies', 'key skills', 'skills & tools', 'skills and tools',
    'hard skills', 'soft skills', 'tools', 'expertise', 'areas of expertise', 'keahlian', 'keterampilan', 'kemampuan', 'kompetensi', 'skill'],
  projects: ['projects', 'personal projects', 'academic projects', 'selected projects', 'portfolio', 'proyek', 'projek', 'project'],
  certifications: ['certifications', 'certification', 'certificates', 'licenses & certifications', 'licenses and certifications',
    'courses', 'training', 'courses & certifications', 'sertifikasi', 'sertifikat', 'pelatihan', 'kursus', 'pelatihan dan sertifikasi'],
  awards: ['awards', 'honors', 'honours', 'awards & honors', 'awards and honors', 'achievements', 'accomplishments',
    'penghargaan', 'prestasi', 'pencapaian'],
  volunteer: ['volunteer', 'volunteering', 'volunteer experience', 'community service', 'relawan', 'pengalaman relawan', 'kegiatan sosial', 'volunteer work'],
  leadership: ['leadership', 'leadership experience', 'activities', 'extracurricular activities', 'organizations',
    'organizational experience', 'organisasi', 'pengalaman organisasi', 'kepemimpinan', 'kegiatan', 'leadership & activities', 'organization experience'],
  publications: ['publications', 'publication', 'research', 'publikasi', 'karya ilmiah'],
  languages: ['languages', 'language', 'language skills', 'bahasa', 'kemampuan bahasa'],
  references: ['references', 'referees', 'referensi', 'referee'],
  other: ['interests', 'hobbies', 'minat', 'hobi', 'additional information', 'informasi tambahan'],
};

const HEADING_LOOKUP = new Map<string, SectionKey>();
for (const [key, names] of Object.entries(HEADINGS) as [SectionKey, string[]][]) {
  for (const n of names) HEADING_LOOKUP.set(n, key);
}

const BULLET_RE = /^[•●▪◦‣∙·\-–—*]\s*/;
const MONTH_WORD = '(?:jan(?:uary|uari)?|feb(?:ruary|ruari)?|mar(?:ch|et)?|apr(?:il)?|may|mei|jun[ei]?|jul[yi]?|aug(?:ust)?|agu(?:stus)?|agt|sep(?:t(?:ember)?)?|oct(?:ober)?|okt(?:ober)?|nov(?:ember)?|nop(?:ember)?|dec(?:ember)?|des(?:ember)?)\\.?';
const DATE_POINT = `(?:${MONTH_WORD}\\s+\\d{4}|\\d{1,2}[/.-]\\d{4}|\\d{4})`;
const PRESENT = '(?:present|current|now|today|sekarang|saat ini|kini|ongoing)';
const RANGE_RE = new RegExp(`(${DATE_POINT})\\s*(?:-|–|—|to|until|s/d|sd|sampai|hingga)\\s*(${DATE_POINT}|${PRESENT})`, 'i');
const SINGLE_DATE_RE = new RegExp(`\\b(${MONTH_WORD}\\s+\\d{4}|\\d{4})\\b`, 'i');

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(\+?\d[\d\s().-]{7,}\d)/;
const LINKEDIN_RE = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/[^\s|,;]+/i;
const GITHUB_RE = /(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s|,;]+/i;
const URL_RE = /(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|dev|me|id|co|app|site|xyz|tech|page)(?:\/[^\s|,;]*)?/i;

/** Words a heading ends with, e.g. "ORGANIZATIONAL & VOLUNTEER EXPERIENCE". */
const HEADING_NOUN = /(experiences?|education|skills|projects|certifications?|certificates|licenses|awards|honou?rs|achievements|languages|publications|summary|profile|activities|involvement|pengalaman|pendidikan|keahlian|keterampilan|proyek|sertifikasi|penghargaan|prestasi|bahasa|organisasi|relawan|kegiatan)$/i;
/** For headings not in the list: the first keyword found decides (volunteer before experience). */
const HEADING_KEYWORDS: [RegExp, SectionKey][] = [
  [/volunteer|relawan/i, 'volunteer'],
  [/organi[sz]ation|organisasi|leadership|kepemimpinan|extracurricular|activities/i, 'leadership'],
  [/certific|sertifi|licen[cs]e|course|training|pelatihan/i, 'certifications'],
  [/award|honou?r|achievement|penghargaan|prestasi/i, 'awards'],
  [/project|proyek/i, 'projects'],
  [/education|pendidikan|academic/i, 'education'],
  [/skill|keahlian|keterampilan|competenc/i, 'skills'],
  [/language|bahasa/i, 'languages'],
  [/publication|publikasi/i, 'publications'],
  [/summary|profile|ringkasan|profil/i, 'summary'],
  [/experience|pengalaman|employment|work history/i, 'experience'],
];

function headingOf(line: string): SectionKey | null {
  if (line.length > 45 || BULLET_RE.test(line)) return null;
  const key = line.toLowerCase().replace(/[:：|]+$/, '').replace(/\s+/g, ' ').trim();
  const exact = HEADING_LOOKUP.get(key) ?? HEADING_LOOKUP.get(key.replace(/\s+(?:&|and|dan)\s+/g, ' & '));
  if (exact) return exact;
  // An all-caps line of a few words that ends like a heading ("ORGANIZATIONAL & VOLUNTEER EXPERIENCE").
  const allCaps = /\p{Lu}/u.test(line) && line === line.toUpperCase();
  if (!allCaps || key.split(' ').length > 6 || RANGE_RE.test(line) || !HEADING_NOUN.test(key)) return null;
  return HEADING_KEYWORDS.find(([re]) => re.test(key))?.[1] ?? null;
}

interface DateRange { startMonth: string; startYear: string; endMonth: string; endYear: string; current: boolean }

function splitPoint(point: string): { month: string; year: string } {
  const numeric = point.match(/^(\d{1,2})[/.-](\d{4})$/);
  if (numeric) return { month: normalizeMonth(numeric[1]), year: normalizeYear(numeric[2]) };
  const words = point.trim().split(/\s+/);
  return words.length > 1
    ? { month: normalizeMonth(words[0]), year: normalizeYear(words[words.length - 1]) }
    : { month: '', year: normalizeYear(point) };
}

/** Finds a date range in a line and returns the line without it. */
export function takeDateRange(line: string): { rest: string; range: DateRange | null } {
  const m = line.match(RANGE_RE);
  if (m) {
    const start = splitPoint(m[1]);
    const current = new RegExp(`^${PRESENT}$`, 'i').test(m[2].trim());
    const end = current ? { month: '', year: '' } : splitPoint(m[2]);
    return {
      rest: line.replace(m[0], ' ').replace(/[|,•·()\s–-]+$/, '').replace(/^[|,•·()\s–-]+/, '').trim(),
      range: { startMonth: start.month, startYear: start.year, endMonth: end.month, endYear: end.year, current },
    };
  }
  const single = line.match(SINGLE_DATE_RE);
  if (single && line.replace(single[0], '').replace(/[|,•·()\s–-]/g, '').length < line.length * 0.5) {
    const p = splitPoint(single[1]);
    return { rest: line.replace(single[0], ' ').replace(/\s+/g, ' ').replace(/^[|,•·()\s–-]+|[|,•·()\s–-]+$/g, '').trim(), range: { startMonth: '', startYear: '', endMonth: p.month, endYear: p.year, current: false } };
  }
  return { rest: line, range: null };
}

interface Block { header: string[]; bullets: string[]; range: DateRange | null }

/**
 * Groups a section's lines into entries: header lines, then bullet lines.
 * When most entries carry a date range (the usual layout), an undated line after bullets is a
 * sub-heading of the current entry (e.g. a client or product inside one job), not a new entry,
 * unless a dated header line follows right after it (no bullet in between).
 */
function blocks(lines: string[]): Block[] {
  const out: Block[] = [];
  let cur: Block | null = null;
  const dated = (l: string | undefined) => !!l && !BULLET_RE.test(l) && takeDateRange(l.trim()).range !== null && RANGE_RE.test(l);
  const dateAnchored = lines.filter(dated).length >= 2;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const isBullet = BULLET_RE.test(raw);
    const line = raw.replace(BULLET_RE, '').trim();
    if (!line) continue;
    const { rest, range } = isBullet ? { rest: line, range: null } : takeDateRange(line);
    if (isBullet) {
      if (!cur) {
        cur = { header: [], bullets: [], range: null };
        out.push(cur);
      }
      cur.bullets.push(line);
      continue;
    }
    // A non-bullet line after bullets, or a new date range when one exists, starts a new entry.
    // Also new: the current entry already has its dates and the next lines look like another
    // entry's header ("Institution" / "Degree" / "2017 – 2020"), with no bullet in between.
    const nextIsHeaderHere = dated(lines[i + 1]) || (!!lines[i + 1] && !BULLET_RE.test(lines[i + 1]) && dated(lines[i + 2]));
    const startsNew = !cur || cur.bullets.length > 0 || (range && cur.range && cur.header.length > 0)
      || (!range && !!cur.range && cur.header.length > 0 && nextIsHeaderHere);
    if (startsNew) {
      // A lowercase continuation of the last bullet is not a new entry.
      if (cur && cur.bullets.length > 0 && /^[a-z]/.test(line) && !range) {
        cur.bullets[cur.bullets.length - 1] += ` ${line}`;
        continue;
      }
      // Header lines of a new entry follow each other ("Title" / "Company | dates"), with no bullet between.
      const nextIsHeader = dated(lines[i + 1]) || (!!lines[i + 1] && !BULLET_RE.test(lines[i + 1]) && dated(lines[i + 2]));
      if (cur && cur.bullets.length > 0 && !range && dateAnchored && !nextIsHeader) {
        cur.bullets.push(line);
        continue;
      }
      cur = { header: [], bullets: [], range: null };
      out.push(cur);
    }
    if (range && !cur!.range) cur!.range = range;
    if (rest) cur!.header.push(rest);
  }
  return out;
}

/** "Name by Issuer" (certificates, awards): splits at the last " by ". */
function splitBy(line: string): [string, string] | null {
  const i = line.toLowerCase().lastIndexOf(' by ');
  return i > 0 ? [line.slice(0, i).trim(), line.slice(i + 4).trim()] : null;
}

/** "Title at Company", "Title | Company", "Title — Company", "Title, Company". */
function splitTitleCompany(line: string): [string, string] | null {
  const m = line.match(/^(.+?)\s+(?:at|@|di)\s+(.+)$/i) ?? line.match(/^(.+?)\s*[|–—]\s*(.+)$/) ?? line.match(/^(.+?)\s+-\s+(.+)$/);
  return m ? [m[1].trim(), m[2].trim()] : null;
}

const LOCATION_HINT = /\b(remote|hybrid|indonesia|jakarta|bandung|surabaya|yogyakarta|jogja|medan|semarang|bali|denpasar|makassar|malang|bogor|depok|tangerang|bekasi|singapore|malaysia|kuala lumpur|usa|united states|uk|london|australia)\b/i;

/** "Austin, TX", "Jakarta", "Kuala Lumpur, Malaysia", "Remote": a short place name. */
function looksLikeLocation(line: string): boolean {
  if (line.length > 60 || /\d{3,}/.test(line)) return false;
  if (LOCATION_HINT.test(line)) return true;
  return /^\p{Lu}[\p{L} .'-]{1,30},\s*\p{Lu}[\p{L} .'-]{1,30}$/u.test(line);
}

function splitCompanyLocation(line: string): [string, string] {
  const parts = line.split(/\s*[|,]\s*/);
  if (parts.length > 1 && LOCATION_HINT.test(parts.slice(1).join(' '))) return [parts[0], parts.slice(1).join(', ')];
  return [line, ''];
}

function dateOf(r: DateRange | null) {
  return {
    start_month: r?.startMonth ?? '', start_year: r?.startYear ?? '',
    end_month: r?.endMonth ?? '', end_year: r?.endYear ?? '', is_current: r?.current ?? false,
  };
}

function parseRoleBlocks(lines: string[]) {
  return blocks(lines).map(b => {
    let title = b.header[0] ?? '';
    let org = b.header[1] ?? '';
    let location = '';
    let extra = b.header.slice(2);
    const split = splitTitleCompany(title);
    if (split && !org) [title, org] = split;
    else if (split && org && looksLikeLocation(org)) {
      // "Senior Analyst | Northwind" + "Austin, TX" (its dates were taken out of that line).
      location = org;
      [title, org] = split;
    }
    if (org && !location) [org, location] = splitCompanyLocation(org);
    if (!location && extra[0] && LOCATION_HINT.test(extra[0])) [location, ...extra] = extra;
    return { title, org, location, bullets: [...extra, ...b.bullets], range: b.range };
  });
}

const INSTITUTION_HINT = /(universit|institut|college|school|academy|polytechnic|politeknik|sekolah|sma\b|smk\b|smp\b|madrasah|stie|stmik|stikom|stt\b|akademi)/i;
const DEGREE_HINT = /(bachelor|master|doctor|ph\.?d|diploma|associate|b\.?sc|m\.?sc|b\.?a\b|m\.?a\b|mba|s\.?kom|s\.?t\b|s\.?e\b|s1\b|s2\b|s3\b|d3\b|d4\b|sarjana|magister|high school|vocational|bootcamp|training|course|certificat|program\b|programme|pelatihan|kursus)/i;
const FIELD_RE = /^(?:major(?:ing)?|jurusan|program studi|prodi|field of study)\s*(?:in|:|：)?\s*(.+)$/i;
const GPA_RE = /(?:gpa|ipk|grade)\s*[:：]?\s*([0-4](?:[.,]\d{1,2})?)(?:\s*\/\s*4(?:[.,]0{1,2})?)?/i;

function parseEducation(lines: string[]) {
  return blocks(lines).map(b => {
    const all = [...b.header];
    let gpa = '';
    const achievements: string[] = [];
    let majorField = '';
    let majorLine = '';
    for (const bl of b.bullets) {
      const g = bl.match(GPA_RE);
      const f = bl.match(FIELD_RE);
      if (g && !gpa) gpa = g[1].replace(',', '.');
      else if (f && !majorField) { majorField = f[1].trim(); majorLine = bl; }
      else achievements.push(bl);
    }
    for (let i = 0; i < all.length; i++) {
      const g = all[i].match(GPA_RE);
      if (g) {
        gpa = gpa || g[1].replace(',', '.');
        all[i] = all[i].replace(g[0], '').replace(/(?:\b(?:gpa|ipk)\s*[:：]?\s*)+$/i, '').replace(/[|,–-]\s*$/, '').trim();
      }
    }
    const header = all.filter(Boolean);
    let institutionIdx = header.findIndex(h => INSTITUTION_HINT.test(h));
    const degreeIdx = header.findIndex((h, i) => i !== institutionIdx && DEGREE_HINT.test(h));
    // Only a degree/program line was recognised: the institution is the other header line.
    if (institutionIdx < 0 && degreeIdx >= 0) institutionIdx = header.findIndex((_, i) => i !== degreeIdx);
    const institutionLine = header[institutionIdx >= 0 ? institutionIdx : 0] ?? '';
    const degreeLine = degreeIdx >= 0 ? header[degreeIdx] : header.find((_, i) => i !== (institutionIdx >= 0 ? institutionIdx : 0)) ?? '';
    const [institution, location] = splitCompanyLocation(institutionLine);
    // "Bachelor of Computer Science" / "S1 Teknik Informatika" / "B.Sc. in Physics"
    let degree = degreeLine;
    let field = '';
    const inSplit = degreeLine.match(/^(.+?)\s+in\s+(.+)$/i);
    const df = inSplit && DEGREE_HINT.test(inSplit[1])
      ? inSplit
      : degreeLine.match(/^(.+?)\s+(?:in|of|-|–|,|jurusan|program studi)\s+(.+)$/i);
    if (df && DEGREE_HINT.test(df[1])) { degree = df[1].trim(); field = df[2].trim(); }
    // The "Major in …" line fills an empty field; otherwise it stays as written, so nothing is lost.
    if (!field && majorField) field = majorField;
    else if (majorLine) achievements.unshift(majorLine);
    return {
      institution, degree, field, location,
      start_year: b.range?.startYear ?? '', end_year: b.range?.current ? '' : (b.range?.endYear ?? ''),
      gpa, achievements, details: '',
    };
  });
}

/** "Figma (Variables, Auto-layout), Framer" → ["Figma (Variables, Auto-layout)", "Framer"]. */
function splitOutsideParens(text: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(' || ch === '[') depth++;
    if ((ch === ')' || ch === ']') && depth > 0) depth--;
    if (depth === 0 && /[,;|•·]/.test(ch)) { items.push(cur); cur = ''; } else cur += ch;
  }
  items.push(cur);
  return items.map(s => s.trim()).filter(Boolean);
}

function parseSkills(lines: string[]) {
  const categories: { name: string; skills: string[] }[] = [];
  const loose: string[] = [];
  for (const raw of lines) {
    const line = raw.replace(BULLET_RE, '').trim();
    const cat = line.match(/^([^:：]{2,40})[:：]\s*(.+)$/);
    const items = splitOutsideParens(cat ? cat[2] : line);
    if (cat) categories.push({ name: cat[1].trim(), skills: items });
    else loose.push(...items);
  }
  if (loose.length) categories.push({ name: categories.length ? 'Other' : 'Skills', skills: loose });
  return categories;
}

/** "Name – Issuer, 2023" / "Name (Mar 2023)": a date at the end of a one-line item. */
function takeTrailingDate(line: string): { rest: string; month: string; year: string } {
  const m = line.match(new RegExp(`[\\s,(|–-]+(${MONTH_WORD}\\s+)?((?:19|20)\\d{2})\\)?$`, 'i'));
  if (!m) return { rest: line, month: '', year: '' };
  return { rest: line.slice(0, m.index).replace(/[\s|,–-]+$/, '').trim(), month: m[1] ? normalizeMonth(m[1].trim()) : '', year: m[2] };
}

/** "Google Data Analytics Certificate, Google": a short last comma part is the issuer. */
function splitTrailingIssuer(line: string): [string, string] | null {
  const i = line.lastIndexOf(', ');
  if (i <= 0) return null;
  const issuer = line.slice(i + 2).trim();
  return issuer.split(/\s+/).length <= 4 ? [line.slice(0, i).trim(), issuer] : null;
}

function simpleItems(lines: string[]) {
  return lines.map(l => l.replace(BULLET_RE, '').trim()).filter(Boolean);
}

export function heuristicExtract(text: string): ExtractedResume {
  const out = emptyExtraction();
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

  const sections = new Map<SectionKey, string[]>();
  const headerLines: string[] = [];
  let current: SectionKey | null = null;
  for (const line of lines) {
    const h = headingOf(line);
    if (h) { current = h; if (!sections.has(h)) sections.set(h, []); continue; }
    if (current) sections.get(current)!.push(line);
    else headerLines.push(line);
  }

  // Contact details: anywhere in the header, else anywhere in the document.
  const headerText = headerLines.join('\n');
  const find = (re: RegExp) => headerText.match(re)?.[0] ?? text.match(re)?.[0] ?? '';
  out.personal.email = find(EMAIL_RE);
  out.personal.linkedin_url = find(LINKEDIN_RE);
  out.personal.github_url = find(GITHUB_RE);
  const phone = headerText.match(PHONE_RE)?.[1] ?? text.match(PHONE_RE)?.[1] ?? '';
  out.personal.phone = /(19|20)\d{2}\s*[-–]\s*(19|20)\d{2}/.test(phone) ? '' : phone.trim();
  const otherUrl = headerLines.map(l => l.replace(EMAIL_RE, '').replace(LINKEDIN_RE, '').replace(GITHUB_RE, '')).join(' ').match(URL_RE)?.[0] ?? '';
  out.personal.portfolio_url = otherUrl;

  const isContact = (l: string) => EMAIL_RE.test(l) || PHONE_RE.test(l) || LINKEDIN_RE.test(l) || GITHUB_RE.test(l) || URL_RE.test(l);
  // A dated "Cashier at Fourth Coffee, 2022 – 2024" line before any heading is a job, not the title.
  const headerJobs = headerLines.filter((l, i) => i > 0 && !isContact(l) && RANGE_RE.test(l) && /\s(?:at|@|di)\s/i.test(l));
  const plain = headerLines.filter(l => !isContact(l) && !headerJobs.includes(l));
  if (plain[0] && plain[0].split(/\s+/).length <= 6) out.personal.full_name = plain[0];
  const hasTitle = !!plain[1] && plain[1].length <= 80 && plain[1].split(/\s+/).length <= 10;
  if (hasTitle) out.personal.professional_title = plain[1];
  // City/country from a contact line like "Jakarta, Indonesia | +62 ..."
  for (const l of headerLines) {
    for (const part of l.split(/\s*[|•·]\s*/)) {
      const m = part.match(/^([A-Z][\p{L} .'-]{1,40}),\s*([A-Z][\p{L} .'-]{1,40})$/u);
      if (m && !EMAIL_RE.test(part) && !out.personal.city) { out.personal.city = m[1].trim(); out.personal.country = m[2].trim(); }
    }
  }
  // Unlabelled text right after the name is usually the summary.
  const leftover = plain.slice(hasTitle ? 2 : 1).filter(l => l.split(/\s+/).length > 8 || /^[a-z]/.test(l));
  out.summary = (sections.get('summary') ?? leftover).join(' ');

  out.experience = parseRoleBlocks(sections.get('experience') ?? []).map(r => ({
    job_title: r.title, company: r.org, employment_type: /intern|magang/i.test(r.title) ? 'Internship' : '',
    location: r.location, ...dateOf(r.range), bullets: r.bullets,
  }));
  if (!out.experience.length && headerJobs.length) {
    out.experience = parseRoleBlocks(headerJobs).map(r => ({
      job_title: r.title, company: r.org.replace(/,\s*$/, ''), employment_type: '', location: r.location, ...dateOf(r.range), bullets: r.bullets,
    }));
  }
  out.volunteer = parseRoleBlocks(sections.get('volunteer') ?? []).map(r => ({
    organization: r.org || r.title, role: r.org ? r.title : '', location: r.location, ...dateOf(r.range), bullets: r.bullets,
  }));
  out.leadership = parseRoleBlocks(sections.get('leadership') ?? []).map(r => ({
    organization: r.org || r.title, position: r.org ? r.title : '', ...dateOf(r.range), description: r.bullets.join('\n'),
  }));
  out.education = parseEducation(sections.get('education') ?? []);
  out.skills = parseSkills(sections.get('skills') ?? []);
  out.projects = blocks(sections.get('projects') ?? []).map(b => {
    const [name, role = ''] = (b.header[0] ?? '').split(/\s+\|\s+/);
    const techLine = [...b.header.slice(1), ...b.bullets].find(l => /^(tech(nologies|nology)?|tools|stack|teknologi)\s*[:：]/i.test(l));
    return {
      name, role, ...dateOf(b.range),
      description: b.header.slice(1).filter(l => l !== techLine).join(' '),
      contributions: b.bullets.filter(l => l !== techLine),
      technologies: techLine ? techLine.replace(/^[^:：]+[:：]\s*/, '').split(/\s*[,;|]\s*/) : [],
      url: (b.header.join(' ').match(URL_RE)?.[0]) ?? '',
    };
  });
  out.certifications = simpleItems(sections.get('certifications') ?? []).map(line => {
    const { rest, month, year } = takeTrailingDate(line);
    const cred = rest.match(/\s*\((?:credential\s*id|id\s*kredensial|license(?:\s*no\.?)?)\s*[:：]\s*([^)]+)\)/i);
    const withoutCred = cred ? rest.replace(cred[0], '').trim() : rest;
    const [name, issuer] = splitBy(withoutCred) ?? splitTitleCompany(withoutCred) ?? splitTrailingIssuer(withoutCred) ?? [withoutCred, ''];
    return { name, issuer, issue_month: month, issue_year: year, credential_id: cred ? cred[1].trim() : '', url: '' };
  });
  out.awards = simpleItems(sections.get('awards') ?? []).map(line => {
    const { rest, month, year } = takeTrailingDate(line);
    const [name, issuer] = splitBy(rest) ?? splitTitleCompany(rest) ?? [rest, ''];
    return { name, issuer, date: [month, year].filter(Boolean).join(' '), description: '' };
  });
  out.publications = simpleItems(sections.get('publications') ?? []).map(title => ({ title, publisher: '', date: '', description: '', url: '' }));
  out.languages = simpleItems(sections.get('languages') ?? []).flatMap(line =>
    line.split(/\s*[,;|•·]\s*/).map(part => {
      const m = part.match(/^(.+?)\s*(?:\((.+)\)|[-–:]\s*(.+))$/);
      return m ? { language: m[1].trim(), proficiency: (m[2] ?? m[3] ?? '').trim() } : { language: part.trim(), proficiency: '' };
    }),
  );
  const other = sections.get('other');
  if (other?.length) {
    out.other_sections = [{ title: 'Additional Information', items: simpleItems(other).map(d => ({ heading: '', subheading: '', date_range: '', description: d })) }];
  }
  return out;
}
