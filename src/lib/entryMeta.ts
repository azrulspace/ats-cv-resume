import { formatDateRange } from '@/lib/resumeHelpers';
import type {
  AwardContent, CertificationContent, CustomEntryContent, EducationContent, ExperienceContent, LanguageContent,
  LeadershipContent, ProjectContent, PublicationContent, ReferenceContent, ResumeEntry, SectionType, VolunteerContent,
} from '@/types/resume';

const join = (parts: (string | undefined | false)[]) => parts.filter(Boolean).join(' · ');
const count = (items: string[] | undefined, noun: string) => {
  const n = (items ?? []).filter(s => s.trim()).length;
  return n ? `${n} ${noun}${n === 1 ? '' : 's'}` : '';
};

/** Second line of a collapsed entry card: who, where, when, how many bullets. */
export function entryMeta(type: SectionType, entry: ResumeEntry): string {
  const c = entry.content as unknown;
  switch (type) {
    case 'experience': {
      const e = c as ExperienceContent;
      return join([e.company, e.location, formatDateRange(e.start_month, e.start_year, e.end_month, e.end_year, e.is_current), count(e.bullets, 'bullet')]);
    }
    case 'education': {
      const e = c as EducationContent;
      return join([[e.degree, e.field].filter(Boolean).join(' in '), formatDateRange('', e.start_year, '', e.end_year, false)]);
    }
    case 'projects': {
      const e = c as ProjectContent;
      return join([e.role, e.client, formatDateRange(e.start_month, e.start_year, e.end_month, e.end_year, e.is_current), count(e.contributions, 'bullet')]);
    }
    case 'certifications': {
      const e = c as CertificationContent;
      return join([e.issuer, [e.issue_month, e.issue_year].filter(Boolean).join(' ')]);
    }
    case 'awards': {
      const e = c as AwardContent;
      return join([e.issuer, e.date]);
    }
    case 'volunteer': {
      const e = c as VolunteerContent;
      return join([e.role, e.location, formatDateRange(e.start_month, e.start_year, e.end_month, e.end_year, e.is_current), count(e.bullets, 'bullet')]);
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
