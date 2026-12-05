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

function headingOf(line: string): SectionKey | null {
  if (line.length > 45 || BULLET_RE.test(line)) return null;
  const key = line.toLowerCase().replace(/[:：|]+$/, '').replace(/\s+/g, ' ').trim();
  return HEADING_LOOKUP.get(key) ?? null;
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

/** Groups a section's lines into entries: header lines, then bullet lines. */
function blocks(lines: string[]): Block[] {
  const out: Block[] = [];
  let cur: Block | null = null;
  for (const raw of lines) {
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
    const startsNew = !cur || cur.bullets.length > 0 || (range && cur.range && cur.header.length > 0);
    if (startsNew) {
      // A lowercase continuation of the last bullet is not a new entry.
      if (cur && cur.bullets.length > 0 && /^[a-z]/.test(line) && !range) {
        cur.bullets[cur.bullets.length - 1] += ` ${line}`;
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

/** "Title at Company", "Title | Company", "Title — Company", "Title, Company". */
function splitTitleCompany(line: string): [string, string] | null {
  const m = line.match(/^(.+?)\s+(?:at|@|di)\s+(.+)$/i) ?? line.match(/^(.+?)\s*[|–—]\s*(.+)$/) ?? line.match(/^(.+?)\s+-\s+(.+)$/);
  return m ? [m[1].trim(), m[2].trim()] : null;
}

const LOCATION_HINT = /\b(remote|hybrid|indonesia|jakarta|bandung|surabaya|yogyakarta|jogja|medan|semarang|bali|denpasar|makassar|malang|bogor|depok|tangerang|bekasi|singapore|malaysia|kuala lumpur|usa|united states|uk|london|australia)\b/i;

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
    const split = splitTitleCompany(title);
    if (split && !org) [title, org] = split;
    if (org) [org, location] = splitCompanyLocation(org);
    const extra = b.header.slice(2);
    if (!location && extra[0] && LOCATION_HINT.test(extra[0])) location = extra.shift()!;
    return { title, org, location, bullets: [...extra, ...b.bullets], range: b.range };
  });
}

const INSTITUTION_HINT = /(universit|institut|college|school|academy|polytechnic|politeknik|sekolah|sma\b|smk\b|smp\b|madrasah|stie|stmik|akademi)/i;
const DEGREE_HINT = /(bachelor|master|doctor|ph\.?d|diploma|associate|b\.?sc|m\.?sc|b\.?a\b|m\.?a\b|mba|s\.?kom|s\.?t\b|s\.?e\b|s1\b|s2\b|s3\b|d3\b|d4\b|sarjana|magister|high school|vocational)/i;
const GPA_RE = /(?:gpa|ipk|grade)\s*[:：]?\s*([0-4](?:[.,]\d{1,2})?)(?:\s*\/\s*4(?:[.,]0{1,2})?)?/i;

function parseEducation(lines: string[]) {
  return blocks(lines).map(b => {
    const all = [...b.header];
    let gpa = '';
    const achievements: string[] = [];
    for (const bl of b.bullets) {
      const g = bl.match(GPA_RE);
      if (g && !gpa) gpa = g[1].replace(',', '.');
      else achievements.push(bl);
    }
    for (let i = 0; i < all.length; i++) {
      const g = all[i].match(GPA_RE);
      if (g) { gpa = gpa || g[1].replace(',', '.'); all[i] = all[i].replace(g[0], '').replace(/[|,–-]\s*$/, '').trim(); }
    }
    const header = all.filter(Boolean);
    const institutionIdx = header.findIndex(h => INSTITUTION_HINT.test(h));
    const degreeIdx = header.findIndex((h, i) => i !== institutionIdx && DEGREE_HINT.test(h));
    const institutionLine = header[institutionIdx >= 0 ? institutionIdx : 0] ?? '';
    const degreeLine = degreeIdx >= 0 ? header[degreeIdx] : header.find((_, i) => i !== (institutionIdx >= 0 ? institutionIdx : 0)) ?? '';
    const [institution, location] = splitCompanyLocation(institutionLine);
    // "Bachelor of Computer Science" / "S1 Teknik Informatika" / "B.Sc. in Physics"
    let degree = degreeLine;
    let field = '';
    const df = degreeLine.match(/^(.+?)\s+(?:in|of|-|–|,|jurusan|program studi)\s+(.+)$/i);
    if (df && DEGREE_HINT.test(df[1])) { degree = df[1].trim(); field = df[2].trim(); }
    return {
      institution, degree, field, location,
      start_year: b.range?.startYear ?? '', end_year: b.range?.current ? '' : (b.range?.endYear ?? ''),
      gpa, achievements, details: '',
    };
  });
}

function parseSkills(lines: string[]) {
  const categories: { name: string; skills: string[] }[] = [];
  const loose: string[] = [];
  for (const raw of lines) {
    const line = raw.replace(BULLET_RE, '').trim();
    const cat = line.match(/^([^:：]{2,40})[:：]\s*(.+)$/);
    const items = (cat ? cat[2] : line).split(/\s*[,;|•·]\s*/).map(s => s.trim()).filter(Boolean);
    if (cat) categories.push({ name: cat[1].trim(), skills: items });
    else loose.push(...items);
  }
  if (loose.length) categories.push({ name: categories.length ? 'Other' : 'Skills', skills: loose });
  return categories;
}

/** "Name – Issuer, 2023" / "Name (Mar 2023)": a date at the end of a one-line item. */
function takeTrailingDate(line: string): { rest: string; month: string; year: string } {
  const m = line.match(new RegExp(`[\\s,(–-]+(${MONTH_WORD}\\s+)?((?:19|20)\\d{2})\\)?$`, 'i'));
  if (!m) return { rest: line, month: '', year: '' };
  return { rest: line.slice(0, m.index).trim(), month: m[1] ? normalizeMonth(m[1].trim()) : '', year: m[2] };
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
  const plain = headerLines.filter(l => !isContact(l));
  if (plain[0] && plain[0].split(/\s+/).length <= 6) out.personal.full_name = plain[0];
  if (plain[1] && plain[1].length <= 80 && plain[1].split(/\s+/).length <= 10) out.personal.professional_title = plain[1];
  // City/country from a contact line like "Jakarta, Indonesia | +62 ..."
  for (const l of headerLines) {
    for (const part of l.split(/\s*[|•·]\s*/)) {
      const m = part.match(/^([A-Z][\p{L} .'-]{1,40}),\s*([A-Z][\p{L} .'-]{1,40})$/u);
      if (m && !EMAIL_RE.test(part) && !out.personal.city) { out.personal.city = m[1].trim(); out.personal.country = m[2].trim(); }
    }
  }
  // Unlabelled text right after the name is usually the summary.
  const leftover = plain.slice(2).filter(l => l.split(/\s+/).length > 8);
  out.summary = (sections.get('summary') ?? leftover).join(' ');

  out.experience = parseRoleBlocks(sections.get('experience') ?? []).map(r => ({
    job_title: r.title, company: r.org, employment_type: /intern|magang/i.test(r.title) ? 'Internship' : '',
    location: r.location, ...dateOf(r.range), bullets: r.bullets,
  }));
  out.volunteer = parseRoleBlocks(sections.get('volunteer') ?? []).map(r => ({
    organization: r.org || r.title, role: r.org ? r.title : '', location: r.location, ...dateOf(r.range), bullets: r.bullets,
  }));
  out.leadership = parseRoleBlocks(sections.get('leadership') ?? []).map(r => ({
    organization: r.org || r.title, position: r.org ? r.title : '', ...dateOf(r.range), description: r.bullets.join('\n'),
  }));
  out.education = parseEducation(sections.get('education') ?? []);
  out.skills = parseSkills(sections.get('skills') ?? []);
  out.projects = blocks(sections.get('projects') ?? []).map(b => {
    const [name, role] = splitTitleCompany(b.header[0] ?? '') ?? [b.header[0] ?? '', ''];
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
    const [name, issuer] = splitTitleCompany(rest) ?? [rest, ''];
    return { name, issuer, issue_month: month, issue_year: year, credential_id: '', url: '' };
  });
  out.awards = simpleItems(sections.get('awards') ?? []).map(line => {
    const { rest, month, year } = takeTrailingDate(line);
    const [name, issuer] = splitTitleCompany(rest) ?? [rest, ''];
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
