export type { ResumeFont } from '@/lib/fonts';

export type SectionType =
  | 'personal_info'
  | 'summary'
  | 'experience'
  | 'education'
  | 'projects'
  | 'skills'
  | 'certifications'
  | 'awards'
  | 'volunteer'
  | 'leadership'
  | 'publications'
  | 'languages'
  | 'references'
  | 'custom';

export type PageSize = 'A4' | 'US_LETTER';
export type EmploymentType = 'Full-time' | 'Part-time' | 'Contract' | 'Freelance' | 'Internship' | 'Other';
export type LanguageProficiency =
  | 'Native / Bilingual'
  | 'Full Professional Proficiency'
  | 'Professional Working Proficiency'
  | 'Limited Working Proficiency'
  | 'Elementary Proficiency';

export interface PersonalInfoContent {
  full_name: string;
  professional_title: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  linkedin_url: string;
  portfolio_url: string;
  github_url: string;
  other_links: { label: string; url: string }[];
}

export interface SummaryContent {
  summary: string;
  highlights: string[];
}

export interface ExperienceContent {
  job_title: string;
  company: string;
  employment_type: string;
  location: string;
  start_month: string;
  start_year: string;
  end_month: string;
  end_year: string;
  is_current: boolean;
  bullets: string[];
}

export interface EducationContent {
  institution: string;
  degree: string;
  field: string;
  location: string;
  start_year: string;
  end_year: string;
  gpa: string;
  achievements: string[];
  details: string;
}

export interface ProjectContent {
  name: string;
  client: string;
  role: string;
  start_month: string;
  start_year: string;
  end_month: string;
  end_year: string;
  is_current: boolean;
  description: string;
  contributions: string[];
  technologies: string[];
  url: string;
}

export interface SkillCategory {
  id: string;
  name: string;
  skills: string[];
  position: number;
}

export interface SkillsContent {
  categories: SkillCategory[];
}

export interface CertificationContent {
  name: string;
  issuer: string;
  issue_month: string;
  issue_year: string;
  expiry_month: string;
  expiry_year: string;
  credential_id: string;
  url: string;
}

export interface AwardContent {
  name: string;
  issuer: string;
  date: string;
  description: string;
}

export interface VolunteerContent {
  organization: string;
  role: string;
  location: string;
  start_month: string;
  start_year: string;
  end_month: string;
  end_year: string;
  is_current: boolean;
  bullets: string[];
}

export interface LeadershipContent {
  organization: string;
  position: string;
  start_month: string;
  start_year: string;
  end_month: string;
  end_year: string;
  description: string;
}

export interface PublicationContent {
  title: string;
  publisher: string;
  date: string;
  description: string;
  url: string;
}

export interface LanguageContent {
  language: string;
  proficiency: string;
}

export interface ReferenceContent {
  full_name: string;
  position: string;
  organization: string;
  email: string;
  phone: string;
  relationship: string;
}

export interface CustomEntryContent {
  heading: string;
  subheading: string;
  date_range: string;
  description: string;
}

export type EntryContent =
  | PersonalInfoContent
  | SummaryContent
  | ExperienceContent
  | EducationContent
  | ProjectContent
  | SkillsContent
  | CertificationContent
  | AwardContent
  | VolunteerContent
  | LeadershipContent
  | PublicationContent
  | LanguageContent
  | ReferenceContent
  | CustomEntryContent;

export interface ResumeEntry {
  id: string;
  section_id: string;
  entry_type: SectionType;
  content: EntryContent;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface ResumeSection {
  id: string;
  resume_id: string;
  section_type: SectionType;
  title: string;
  position: number;
  is_visible: boolean;
  is_collapsed: boolean;
  entries: ResumeEntry[];
  created_at: string;
  updated_at: string;
}

export interface Resume {
  id: string;
  user_id: string;
  title: string;
  template_id: string;
  page_size: PageSize;
  font: import('@/lib/fonts').ResumeFont;
  sections: ResumeSection[];
  created_at: string;
  updated_at: string;
}

export interface ResumeListItem {
  id: string;
  title: string;
  page_size: PageSize;
  created_at: string;
  updated_at: string;
  completion_score: number;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export const SECTION_LABELS: Record<SectionType, string> = {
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
};

export const DEFAULT_SECTIONS: { type: SectionType; title: string; position: number; is_visible: boolean }[] = [
  { type: 'personal_info', title: 'Personal Information', position: 0, is_visible: true },
  { type: 'summary', title: 'Professional Summary', position: 1, is_visible: true },
  { type: 'experience', title: 'Work Experience', position: 2, is_visible: true },
  { type: 'education', title: 'Education', position: 3, is_visible: true },
  { type: 'projects', title: 'Projects', position: 4, is_visible: true },
  { type: 'skills', title: 'Skills', position: 5, is_visible: true },
];

export const OPTIONAL_SECTIONS: { type: SectionType; title: string }[] = [
  { type: 'certifications', title: 'Certifications' },
  { type: 'awards', title: 'Awards & Honors' },
  { type: 'volunteer', title: 'Volunteer Experience' },
  { type: 'leadership', title: 'Leadership & Activities' },
  { type: 'publications', title: 'Publications' },
  { type: 'languages', title: 'Languages' },
  { type: 'references', title: 'References' },
  { type: 'custom', title: 'Custom Section' },
];

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const YEARS = Array.from({ length: 50 }, (_, i) => String(new Date().getFullYear() - i));
