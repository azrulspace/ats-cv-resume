'use client';

import { useMemo } from 'react';
import type { Resume, ExperienceContent, PersonalInfoContent } from '@/types/resume';

export interface AtsWarning {
  id: string;
  section: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export function useAtsValidation(resume: Resume | null): AtsWarning[] {
  return useMemo(() => {
    if (!resume) return [];
    const warnings: AtsWarning[] = [];

    const piSection = resume.sections.find(s => s.section_type === 'personal_info');
    const pi = piSection?.entries[0]?.content as PersonalInfoContent | undefined;

    if (!pi?.full_name) {
      warnings.push({ id: 'no-name', section: 'Personal Information', severity: 'error', message: 'Full name is missing.' });
    }
    if (!pi?.email) {
      warnings.push({ id: 'no-email', section: 'Personal Information', severity: 'error', message: 'Email address is missing.' });
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pi.email)) {
      warnings.push({ id: 'invalid-email', section: 'Personal Information', severity: 'error', message: 'Email address format is invalid.' });
    }
    if (!pi?.phone) {
      warnings.push({ id: 'no-phone', section: 'Personal Information', severity: 'warning', message: 'Phone number is missing.' });
    }

    const urlFields = [
      { key: 'linkedin_url', label: 'LinkedIn URL' },
      { key: 'portfolio_url', label: 'Portfolio URL' },
      { key: 'github_url', label: 'GitHub URL' },
    ] as const;

    for (const { key, label } of urlFields) {
      const val = pi?.[key] as string | undefined;
      if (val && !/^https?:\/\/.+/.test(val)) {
        warnings.push({ id: `invalid-url-${key}`, section: 'Personal Information', severity: 'warning', message: `${label} appears to be an invalid URL.` });
      }
    }

    const expSection = resume.sections.find(s => s.section_type === 'experience' && s.is_visible);
    if (expSection) {
      for (const entry of expSection.entries) {
        const exp = entry.content as ExperienceContent;
        if (!exp.job_title) {
          warnings.push({ id: `exp-no-title-${entry.id}`, section: 'Work Experience', severity: 'warning', message: 'An experience entry is missing a job title.' });
        }
        if (!exp.company) {
          warnings.push({ id: `exp-no-company-${entry.id}`, section: 'Work Experience', severity: 'warning', message: 'An experience entry is missing a company name.' });
        }
        if (!exp.start_year) {
          warnings.push({ id: `exp-no-dates-${entry.id}`, section: 'Work Experience', severity: 'warning', message: 'An experience entry is missing start dates.' });
        }
        if (exp.bullets?.length === 0 || exp.bullets?.every(b => !b.trim())) {
          warnings.push({ id: `exp-no-bullets-${entry.id}`, section: 'Work Experience', severity: 'info', message: 'Consider adding achievements or responsibilities to your experience entry.' });
        }
        for (const bullet of exp.bullets || []) {
          if (bullet.length > 200) {
            warnings.push({ id: `exp-long-bullet-${entry.id}`, section: 'Work Experience', severity: 'info', message: 'A bullet point is unusually long. Consider splitting it.' });
            break;
          }
        }
      }
    }

    for (const section of resume.sections) {
      if (!section.is_visible) continue;
      if (['personal_info', 'summary', 'skills'].includes(section.section_type)) continue;
      if (section.entries.length === 0) {
        warnings.push({ id: `empty-section-${section.id}`, section: section.title, severity: 'warning', message: `Section "${section.title}" is visible but has no entries.` });
      }
    }

    return warnings;
  }, [resume]);
}
