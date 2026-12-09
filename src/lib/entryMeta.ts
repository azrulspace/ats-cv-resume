import { formatDateRange as dateRange } from '@/lib/resumeHelpers';
import { displayMonth, type ResumeLanguage } from '@/lib/i18n/document';
import type {
  AwardContent, CertificationContent, CustomEntryContent, EducationContent, ExperienceContent, LanguageContent,
  LeadershipContent, ProjectContent, PublicationContent, ReferenceContent, ResumeEntry, SectionType, VolunteerContent,
} from '@/types/resume';

const join = (parts: (string | undefined | false)[]) => parts.filter(Boolean).join(' · ');

export interface MetaWords {
  /** Language for month names and "Present". */
  lang: ResumeLanguage;
  bullets: (n: number) => string;
  degreeIn: (degree: string, field: string) => string;
}
const ENGLISH: MetaWords = {
  lang: 'en',
  bullets: n => `${n} bullet${n === 1 ? '' : 's'}`,
  degreeIn: (degree, field) => `${degree} in ${field}`,
};

/** Second line of a collapsed entry card: who, where, when, how many bullets (in the app language). */
export function entryMeta(type: SectionType, entry: ResumeEntry, words: MetaWords = ENGLISH): string {
  const c = entry.content as unknown;
  const count = (items: string[] | undefined) => {
    const n = (items ?? []).filter(s => s.trim()).length;
    return n ? words.bullets(n) : '';
  };
  const formatDateRange = (sm: string, sy: string, em: string, ey: string, cur: boolean) => dateRange(sm, sy, em, ey, cur, words.lang);
  const month = (m: string) => displayMonth(m, words.lang);
  switch (type) {
    case 'experience': {
      const e = c as ExperienceContent;
      return join([e.company, e.location, formatDateRange(e.start_month, e.start_year, e.end_month, e.end_year, e.is_current), count(e.bullets)]);
    }
    case 'education': {
      const e = c as EducationContent;
      return join([e.degree && e.field ? words.degreeIn(e.degree, e.field) : e.degree || e.field, formatDateRange('', e.start_year, '', e.end_year, false)]);
    }
    case 'projects': {
      const e = c as ProjectContent;
      return join([e.role, e.client, formatDateRange(e.start_month, e.start_year, e.end_month, e.end_year, e.is_current), count(e.contributions)]);
    }
    case 'certifications': {
      const e = c as CertificationContent;
      return join([e.issuer, [month(e.issue_month), e.issue_year].filter(Boolean).join(' ')]);
    }
    case 'awards': {
      const e = c as AwardContent;
      return join([e.issuer, e.date]);
    }
    case 'volunteer': {
      const e = c as VolunteerContent;
      return join([e.role, e.location, formatDateRange(e.start_month, e.start_year, e.end_month, e.end_year, e.is_current), count(e.bullets)]);
    }
    case 'leadership': {
      const e = c as LeadershipContent;
      return join([e.position, formatDateRange(e.start_month, e.start_year, e.end_month, e.end_year, false)]);
    }
    case 'publications': {
      const e = c as PublicationContent;
      return join([e.publisher, e.date]);
    }
    case 'languages':
      return (c as LanguageContent).proficiency || '';
    case 'references': {
      const e = c as ReferenceContent;
      return join([e.position, e.organization]);
    }
    case 'custom': {
      const e = c as CustomEntryContent;
      return join([e.subheading, e.date_range]);
    }
    default:
      return '';
  }
}
