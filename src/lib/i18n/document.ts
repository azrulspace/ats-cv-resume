import type { SectionType } from '@/types/resume';

/**
 * Words that appear inside the resume document itself (preview, PDF, DOCX). They follow the
 * resume's own language (`resumes.language`), never the app language, so switching the app to
 * Indonesian doesn't change anyone's resume. Small on purpose: it ships to the browser.
 */
export type ResumeLanguage = 'en' | 'id';
export const RESUME_LANGUAGES: readonly ResumeLanguage[] = ['en', 'id'];

export function toResumeLanguage(value: unknown): ResumeLanguage {
  return value === 'id' ? 'id' : 'en';
}

/** Months are stored in English ("January"); this is how they are shown. */
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export const SECTION_TITLES: Record<ResumeLanguage, Record<SectionType, string>> = {
  en: {
    personal_info: 'Personal Information',
    summary: 'Professional Summary',
    experience: 'Work Experience',
    education: 'Education',
    projects: 'Projects',
    skills: 'Skills',
    certifications: 'Certifications',
    awards: 'Awards & Honors',
    volunteer: 'Volunteer Experience',
    leadership: 'Leadership & Activities',
    publications: 'Publications',
    languages: 'Languages',
    references: 'References',
    custom: 'Custom Section',
  },
  id: {
    personal_info: 'Informasi Pribadi',
    summary: 'Ringkasan Profesional',
    experience: 'Pengalaman Kerja',
    education: 'Pendidikan',
    projects: 'Proyek',
    skills: 'Keahlian',
    certifications: 'Sertifikasi',
    awards: 'Penghargaan',
    volunteer: 'Pengalaman Relawan',
    leadership: 'Kepemimpinan & Organisasi',
    publications: 'Publikasi',
    languages: 'Bahasa',
    references: 'Referensi',
    custom: 'Bagian Lainnya',
  },
};

const WORDS = {
  en: {
    present: 'Present', untitled: 'Untitled Resume', copy: 'Copy', degreeIn: 'in', technologies: 'Technologies',
    // Shown in place of an empty title in the live preview and exports.
    ph: { untitled: 'Untitled', degree: 'Degree', project: 'Project', certification: 'Certification', award: 'Award', volunteer: 'Volunteer', leadership: 'Leadership', publication: 'Publication', reference: 'Reference', entry: 'Entry' },
  },
  id: {
    present: 'Sekarang', untitled: 'Resume Tanpa Judul', copy: 'Salinan', degreeIn: 'di bidang', technologies: 'Teknologi',
    ph: { untitled: 'Tanpa judul', degree: 'Gelar', project: 'Proyek', certification: 'Sertifikasi', award: 'Penghargaan', volunteer: 'Relawan', leadership: 'Kepemimpinan', publication: 'Publikasi', reference: 'Referensi', entry: 'Entri' },
  },
} satisfies Record<ResumeLanguage, { ph: Record<string, string> } & Record<string, unknown>>;

export type DocWords = (typeof WORDS)['en'];

export function docWords(lang: ResumeLanguage = 'en'): DocWords {
  return WORDS[lang];
}

/** "Bachelor of Science in Biology" / "Sarjana Sains di bidang Biologi". */
export function degreeLine(degree: string, field: string, lang: ResumeLanguage = 'en'): string {
  return [degree, field].filter(Boolean).join(` ${WORDS[lang].degreeIn} `);
}

/** Default titles of a new resume in every language (a resume still called this was never renamed). */
export const UNTITLED_TITLES = RESUME_LANGUAGES.map(l => WORDS[l].untitled);

export function sectionTitle(type: SectionType, lang: ResumeLanguage = 'en'): string {
  return SECTION_TITLES[lang][type];
}

/** True when the title is still the default name of its section in some language. */
export function isDefaultSectionTitle(type: SectionType, title: string): boolean {
  return RESUME_LANGUAGES.some(l => SECTION_TITLES[l][type] === title.trim());
}

export function displayMonth(month: string, lang: ResumeLanguage = 'en'): string {
  if (lang === 'en' || !month) return month;
  const i = MONTHS_EN.findIndex(m => m.toLowerCase() === month.trim().toLowerCase());
  return i >= 0 ? MONTHS_ID[i] : month;
}

/** Month names for a language, in calendar order (values stay the English names). */
export function monthNames(lang: ResumeLanguage = 'en'): readonly string[] {
  return lang === 'id' ? MONTHS_ID : MONTHS_EN;
}

/** Employment types and language levels are stored in English; shown in the resume's (or app's) language. */
export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship', 'Other'] as const;
export const PROFICIENCY_LEVELS = [
  'Native / Bilingual',
  'Full Professional Proficiency',
  'Professional Working Proficiency',
  'Limited Working Proficiency',
  'Elementary Proficiency',
] as const;

const VALUE_LABELS_ID: Record<string, string> = {
  'Full-time': 'Penuh waktu',
  'Part-time': 'Paruh waktu',
  Contract: 'Kontrak',
  Freelance: 'Lepas (freelance)',
  Internship: 'Magang',
  Other: 'Lainnya',
  'Native / Bilingual': 'Penutur asli / Dwibahasa',
  'Full Professional Proficiency': 'Mahir sepenuhnya untuk profesional',
  'Professional Working Proficiency': 'Mahir untuk bekerja secara profesional',
  'Limited Working Proficiency': 'Cukup untuk bekerja secara terbatas',
  'Elementary Proficiency': 'Dasar',
};

/** Label of a stored choice (employment type, language level). Free text is returned unchanged. */
export function valueLabel(value: string, lang: ResumeLanguage = 'en'): string {
  return lang === 'id' ? VALUE_LABELS_ID[value] ?? value : value;
}
