import type {
  AwardContent, CertificationContent, CustomEntryContent, EducationContent, ExperienceContent, LanguageContent,
  LeadershipContent, PersonalInfoContent, ProjectContent, PublicationContent, ReferenceContent, SectionType,
  SkillsContent, SummaryContent, VolunteerContent,
} from '@/types/resume';
import { formatDateRange } from '@/lib/resumeHelpers';
import { degreeLine, valueLabel, type ResumeLanguage } from '@/lib/i18n/document';

/**
 * A resume as the plain text the analysis reads (v1.4.1: shared by server and browser).
 * The browser computes the same text and fingerprint as the server, so the builder can tell
 * whether a saved report still describes the current content ("Analysis outdated").
 * Pure code: no database, no server-only imports.
 */
const join = (parts: (string | undefined | null)[], sep = ' · ') => parts.map(p => (p ?? '').trim()).filter(Boolean).join(sep);
const bullets = (items: string[] | undefined) => (items ?? []).map(s => s.trim()).filter(Boolean).map(s => `- ${s}`);

/** One entry as readable lines, in the order the resume shows it. */
export function entryText(type: SectionType, content: unknown, lang: ResumeLanguage): string[] {
  const range = (c: { start_month?: string; start_year?: string; end_month?: string; end_year?: string; is_current?: boolean }) =>
    formatDateRange(c.start_month ?? '', c.start_year ?? '', c.end_month ?? '', c.end_year ?? '', !!c.is_current, lang);
  switch (type) {
    case 'personal_info': {
      const c = content as PersonalInfoContent;
      return [
        c.full_name, c.professional_title,
        join([c.email, c.phone, join([c.city, c.country], ', ')]),
        join([c.linkedin_url, c.portfolio_url, c.github_url, ...(c.other_links ?? []).map(l => join([l.label, l.url], ': '))]),
      ].filter(Boolean);
    }
    case 'summary': {
      const c = content as SummaryContent;
      return [c.summary, ...bullets(c.highlights)].filter(Boolean);
    }
    case 'experience': {
      const c = content as ExperienceContent;
      return [join([c.job_title, c.company, valueLabel(c.employment_type, lang), c.location, range(c)], ' | '), ...bullets(c.bullets)].filter(Boolean);
    }
    case 'education': {
      const c = content as EducationContent;
      return [
        join([c.institution, degreeLine(c.degree, c.field, lang), c.location, join([c.start_year, c.end_year], ' – ')], ' | '),
        c.gpa ? `GPA: ${c.gpa}` : '', ...bullets(c.achievements), c.details,
      ].filter(Boolean);
    }
    case 'projects': {
      const c = content as ProjectContent;
      return [join([c.name, c.role, c.client, range(c)], ' | '), c.description, ...bullets(c.contributions), (c.technologies ?? []).join(', '), c.url].filter(Boolean);
    }
    case 'skills': {
      const c = content as SkillsContent;
      return (c.categories ?? []).map(cat => join([cat.name, (cat.skills ?? []).join(', ')], ': ')).filter(Boolean);
    }
    case 'certifications': {
      const c = content as CertificationContent;
      return [join([c.name, c.issuer, join([c.issue_month, c.issue_year], ' '), c.credential_id], ' | ')].filter(Boolean);
    }
    case 'awards': {
      const c = content as AwardContent;
      return [join([c.name, c.issuer, c.date], ' | '), c.description].filter(Boolean);
    }
    case 'volunteer': {
      const c = content as VolunteerContent;
      return [join([c.role, c.organization, c.location, range(c)], ' | '), ...bullets(c.bullets)].filter(Boolean);
    }
    case 'leadership': {
      const c = content as LeadershipContent;
      return [join([c.position, c.organization, range({ ...c, is_current: false })], ' | '), c.description].filter(Boolean);
    }
    case 'publications': {
      const c = content as PublicationContent;
      return [join([c.title, c.publisher, c.date], ' | '), c.description].filter(Boolean);
    }
    case 'languages': {
      const c = content as LanguageContent;
      return [join([c.language, valueLabel(c.proficiency, lang)], ': ')].filter(Boolean);
    }
    case 'references': {
      const c = content as ReferenceContent;
      return [join([c.full_name, c.position, c.organization, c.relationship], ' | ')].filter(Boolean);
    }
    case 'custom': {
      const c = content as CustomEntryContent;
      return [join([c.heading, c.subheading, c.date_range], ' | '), c.description].filter(Boolean);
    }
    default:
      return [];
  }
}

/** Longest text the analysis reads (the rest is cut); the fingerprint covers exactly this text. */
export const ANALYSIS_TEXT_LIMIT = 30_000;

/** The minimum a section needs to become text (DB rows and the builder's store both fit). */
export interface TextSection {
  section_type: string;
  title: string;
  is_visible: boolean;
  position?: number;
  entries: { content: unknown; position?: number }[];
}

/** Visible sections in order, each with its heading, as the analysis reads them. */
export function resumeToText(sections: TextSection[], lang: ResumeLanguage): string {
  return [...sections]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .filter(s => s.is_visible)
    .map(s => {
      const entries = [...s.entries].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
      const lines = entries.flatMap(e => [...entryText(s.section_type as SectionType, e.content, lang), '']);
      return lines.some(Boolean) ? [s.section_type === 'personal_info' ? '' : s.title.toUpperCase(), ...lines].join('\n').trim() : '';
    })
    .filter(Boolean)
    .join('\n\n');
}

/**
 * SHA-256 (hex) of the analyzed text: identifies the exact version a report describes
 * without storing the resume text itself. Web Crypto works in browsers and in Node.
 */
export async function contentHash(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}
