import { z } from 'zod';

/**
 * What an extractor (rule-based or AI) returns from a resume's text.
 * Every field is required and uses "" / [] for "not in the document", so the
 * structured-output JSON schema stays strict and nothing is ever guessed.
 * Months are full English names ("January"), years four digits ("2023").
 */
const s = z.string();
const list = z.array(z.string());
const dates = { start_month: s, start_year: s, end_month: s, end_year: s, is_current: z.boolean() };

export const ExtractedResumeSchema = z.object({
  personal: z.object({
    full_name: s, professional_title: s, email: s, phone: s, city: s, country: s,
    linkedin_url: s, portfolio_url: s, github_url: s,
  }),
  summary: s,
  experience: z.array(z.object({ job_title: s, company: s, employment_type: s, location: s, ...dates, bullets: list })),
  education: z.array(z.object({
    institution: s, degree: s, field: s, location: s, start_year: s, end_year: s, gpa: s, achievements: list, details: s,
  })),
  projects: z.array(z.object({
    name: s, role: s, ...dates, description: s, contributions: list, technologies: list, url: s,
  })),
  skills: z.array(z.object({ name: s, skills: list })),
  certifications: z.array(z.object({ name: s, issuer: s, issue_month: s, issue_year: s, credential_id: s, url: s })),
  awards: z.array(z.object({ name: s, issuer: s, date: s, description: s })),
  volunteer: z.array(z.object({ organization: s, role: s, location: s, ...dates, bullets: list })),
  leadership: z.array(z.object({ organization: s, position: s, ...dates, description: s })),
  publications: z.array(z.object({ title: s, publisher: s, date: s, description: s, url: s })),
  languages: z.array(z.object({ language: s, proficiency: s })),
  other_sections: z.array(z.object({
    title: s,
    items: z.array(z.object({ heading: s, subheading: s, date_range: s, description: s })),
  })),
});

export type ExtractedResume = z.infer<typeof ExtractedResumeSchema>;

export function emptyExtraction(): ExtractedResume {
  return {
    personal: { full_name: '', professional_title: '', email: '', phone: '', city: '', country: '', linkedin_url: '', portfolio_url: '', github_url: '' },
    summary: '',
    experience: [], education: [], projects: [], skills: [], certifications: [], awards: [],
    volunteer: [], leadership: [], publications: [], languages: [], other_sections: [],
  };
}
