import type { NewSection } from '@/lib/resumes/create';
import { DEFAULT_SECTIONS } from '@/types/resume';
import { sectionTitle, type ResumeLanguage } from '@/lib/i18n/document';
import type { EntryContent, SectionType } from '@/types/resume';
import { emptyContent } from '@/lib/sections/registry';
import type { ExtractedResume } from './schema';

const c = (v: object) => v as unknown as EntryContent;

/**
 * Maps extracted data onto the existing section types. Default sections are always
 * created (empty ones stay ready to fill in), optional sections only when the file had them.
 * Personal Information is always first.
 */
export function mapToSections(d: ExtractedResume, lang: ResumeLanguage = 'en'): NewSection[] {
  const entries: Partial<Record<SectionType, EntryContent[]>> = {
    personal_info: [c({ ...d.personal, other_links: [] })],
    summary: [c({ summary: d.summary, highlights: [] })],
    experience: d.experience.map(e => c({ ...e, bullets: e.bullets.length ? e.bullets : [''] })),
    education: d.education.map(e => c(e)),
    projects: d.projects.map(p => c({ ...p, client: '', contributions: p.contributions.length ? p.contributions : [''] })),
    skills: [c({
      categories: d.skills.map((cat, i) => ({ id: `imported-${i + 1}`, name: cat.name, skills: cat.skills, position: i })),
    })],
    certifications: d.certifications.map(x => c({ ...x, expiry_month: '', expiry_year: '' })),
    awards: d.awards.map(x => c(x)),
    volunteer: d.volunteer.map(v => c({ ...v, bullets: v.bullets.length ? v.bullets : [''] })),
    leadership: d.leadership.map(l => c(l)),
    publications: d.publications.map(x => c(x)),
    languages: d.languages.map(x => c(x)),
  };

  const sections: NewSection[] = DEFAULT_SECTIONS.map(def => ({
    section_type: def.type,
    title: sectionTitle(def.type, lang),
    position: def.position,
    is_visible: def.is_visible,
    entries: entries[def.type] ?? [],
  }));
  if (!sections.find(s => s.section_type === 'skills')!.entries.length) {
    sections.find(s => s.section_type === 'skills')!.entries = [emptyContent('skills')];
  }

  const optional: SectionType[] = ['certifications', 'awards', 'volunteer', 'leadership', 'publications', 'languages'];
  for (const type of optional) {
    const list = entries[type] ?? [];
    if (list.length) sections.push({ section_type: type, title: sectionTitle(type, lang), position: sections.length, is_visible: true, entries: list });
  }
  for (const other of d.other_sections) {
    sections.push({
      section_type: 'custom',
      title: other.title,
      position: sections.length,
      is_visible: true,
      entries: other.items.map(i => c(i)),
    });
  }
  return sections.map((s, i) => ({ ...s, position: i }));
}

/** A resume title from the person's name, e.g. "Jane Doe – Resume". */
export function importedTitle(d: ExtractedResume, fileName: string): string {
  if (d.personal.full_name) return `${d.personal.full_name} – Resume`;
  const base = fileName.replace(/\.(pdf|docx)$/i, '').trim();
  return base ? `${base} (Imported)` : 'Imported Resume';
}
