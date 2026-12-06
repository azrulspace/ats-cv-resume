import type { Resume, ResumeSection, PersonalInfoContent, SummaryContent } from '@/types/resume';

export function getPersonalInfo(resume: Resume): PersonalInfoContent | null {
  const section = resume.sections.find(s => s.section_type === 'personal_info');
  if (!section || section.entries.length === 0) return null;
  return section.entries[0].content as PersonalInfoContent;
}

export function getSummary(resume: Resume): SummaryContent | null {
  const section = resume.sections.find(s => s.section_type === 'summary');
  if (!section || section.entries.length === 0) return null;
  return section.entries[0].content as SummaryContent;
}

export function getVisibleSections(resume: Resume): ResumeSection[] {
  return resume.sections
    .filter(s => s.is_visible)
    .sort((a, b) => a.position - b.position);
}

export function calculateCompletion(resume: Resume): number {
  let total = 0;
  let filled = 0;

  const personalInfo = getPersonalInfo(resume);
  if (personalInfo) {
    total += 3;
    if (personalInfo.full_name) filled++;
    if (personalInfo.email) filled++;
    if (personalInfo.phone) filled++;
  } else {
    total += 3;
  }

  const summary = getSummary(resume);
  total += 1;
  if (summary?.summary) filled++;

  const experienceSection = resume.sections.find(s => s.section_type === 'experience');
  total += 2;
  if (experienceSection && experienceSection.entries.length > 0) filled += 2;

  const educationSection = resume.sections.find(s => s.section_type === 'education');
  total += 1;
  if (educationSection && educationSection.entries.length > 0) filled++;

  const skillsSection = resume.sections.find(s => s.section_type === 'skills');
  total += 1;
  if (skillsSection && skillsSection.entries.length > 0) {
    const content = skillsSection.entries[0]?.content as { categories?: unknown[] };
    if (content?.categories && content.categories.length > 0) filled++;
  }

  return Math.round((filled / total) * 100);
}

/** Position for a new entry: after the highest existing one, so deletes can't cause duplicates. */
export function nextEntryPosition(entries: { position: number }[]): number {
  return entries.reduce((max, e) => Math.max(max, e.position), -1) + 1;
}

export function formatDateRange(
  startMonth: string,
  startYear: string,
  endMonth: string,
  endYear: string,
  isCurrent: boolean
): string {
  const start = [startMonth, startYear].filter(Boolean).join(' ');
  const end = isCurrent ? 'Present' : [endMonth, endYear].filter(Boolean).join(' ');
  if (!start && !end) return '';
  if (!start) return end;
  if (!end) return start;
  return `${start} – ${end}`;
}

/** Whether a section has the content it exists for (sidebar status dot). */
export function isSectionFilled(section: ResumeSection): boolean {
  const first = section.entries[0]?.content as unknown as Record<string, unknown> | undefined;
  switch (section.section_type) {
    case 'personal_info':
      return !!(first?.full_name && first?.email);
    case 'summary':
      return typeof first?.summary === 'string' && first.summary.trim().length > 0;
    case 'skills': {
      const categories = (first?.categories ?? []) as { skills?: string[] }[];
      return categories.some(c => (c.skills ?? []).length > 0);
    }
    default:
      return section.entries.length > 0;
  }
}

/** Number of items shown beside list sections in the sidebar (null for single-entry sections). */
export function sectionItemCount(section: ResumeSection): number | null {
  if (section.section_type === 'personal_info' || section.section_type === 'summary') return null;
  if (section.section_type === 'skills') {
    const categories = ((section.entries[0]?.content as { categories?: unknown[] } | undefined)?.categories ?? []);
    return categories.length;
  }
  return section.entries.length;
}

/** One-line description under each section heading in the editor. */
export const SECTION_DESCRIPTIONS: Record<string, string> = {
  personal_info: 'How recruiters reach you. Name and email are required.',
  summary: 'Two to four sentences on who you are and the value you bring.',
  experience: 'Show achievements, not only duties: problem, action, result.',
  education: 'Degrees, bootcamps and relevant courses, most recent first.',
  projects: 'Work you can show, with a link and the outcome.',
  skills: 'Group related tools so recruiters can scan them in seconds.',
  certifications: 'Credentials that prove a skill, with issuer and date.',
  awards: 'Recognition that backs up your impact.',
  volunteer: 'Unpaid work that shows initiative or leadership.',
  leadership: 'Roles where you led people, projects or organisations.',
  publications: 'Articles, papers or talks, with where they appeared.',
  languages: 'Languages you can work in, with your level.',
  references: 'People who can vouch for your work, with their consent.',
  custom: 'Anything else that strengthens your application.',
};

function hasText(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(hasText);
  if (value && typeof value === 'object') return Object.values(value).some(hasText);
  return false;
}

/** True while nothing has been typed anywhere: no text in any entry and the title is still the default. */
export function isResumeEmpty(resume: Resume): boolean {
  if (resume.title.trim() !== 'Untitled Resume') return false;
  return !resume.sections.some(s => s.entries.some(e => hasText(e.content)));
}
