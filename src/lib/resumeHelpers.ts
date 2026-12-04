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
