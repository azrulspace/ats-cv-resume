import { z } from 'zod';
import type { EntryContent, SectionType } from '@/types/resume';

/**
 * One place that defines every section type: its Zod content schema, its empty content
 * and whether a new section starts with one entry. Entry `content` (JSONB) must match
 * the schema of its section; see DATA_MODEL.md "Adding a section type".
 *
 * Schemas fill missing fields with defaults, so older rows (and imported data) load safely.
 */
const str = z.string().catch('').default('');
const bool = z.boolean().catch(false).default(false);
const strList = z.array(z.string()).catch([]).default([]);

export const contentSchemas = {
  personal_info: z.object({
    full_name: str, professional_title: str, email: str, phone: str, city: str, country: str,
    linkedin_url: str, portfolio_url: str, github_url: str,
    other_links: z.array(z.object({ label: str, url: str })).catch([]).default([]),
  }),
  summary: z.object({ summary: str, highlights: strList }),
  experience: z.object({
    job_title: str, company: str, employment_type: str, location: str,
    start_month: str, start_year: str, end_month: str, end_year: str, is_current: bool, bullets: strList,
  }),
  education: z.object({
    institution: str, degree: str, field: str, location: str, start_year: str, end_year: str,
    gpa: str, achievements: strList, details: str,
  }),
  projects: z.object({
    name: str, client: str, role: str, start_month: str, start_year: str, end_month: str, end_year: str,
    is_current: bool, description: str, contributions: strList, technologies: strList, url: str,
  }),
  skills: z.object({
    categories: z.array(z.object({ id: str, name: str, skills: strList, position: z.number().catch(0).default(0) })).catch([]).default([]),
  }),
  certifications: z.object({
    name: str, issuer: str, issue_month: str, issue_year: str, expiry_month: str, expiry_year: str, credential_id: str, url: str,
  }),
  awards: z.object({ name: str, issuer: str, date: str, description: str }),
  volunteer: z.object({
    organization: str, role: str, location: str, start_month: str, start_year: str, end_month: str, end_year: str,
    is_current: bool, bullets: strList,
  }),
  leadership: z.object({
    organization: str, position: str, start_month: str, start_year: str, end_month: str, end_year: str, description: str,
  }),
  publications: z.object({ title: str, publisher: str, date: str, description: str, url: str }),
  languages: z.object({ language: str, proficiency: str }),
  references: z.object({ full_name: str, position: str, organization: str, email: str, phone: str, relationship: str }),
  custom: z.object({ heading: str, subheading: str, date_range: str, description: str }),
} satisfies Record<SectionType, z.ZodType>;

/** Content of a brand-new entry. Lists that the editor shows as inputs start with one empty line. */
export function emptyContent(type: SectionType): EntryContent {
  const base = contentSchemas[type].parse({}) as Record<string, unknown>;
  if (type === 'experience' || type === 'volunteer') base.bullets = [''];
  if (type === 'projects') base.contributions = [''];
  return base as unknown as EntryContent;
}

/** Validates and fills defaults; throws if the value isn't an object. */
export function parseContent(type: SectionType, value: unknown): EntryContent {
  return contentSchemas[type].parse(value ?? {}) as unknown as EntryContent;
}

/** Sections whose single entry is created together with the section. */
export const SINGLE_ENTRY_SECTIONS: readonly SectionType[] = ['personal_info', 'summary', 'skills'];

export const SECTION_TYPES = Object.keys(contentSchemas) as SectionType[];
